'use client'

import { InformationSquareIcon } from '@navikt/aksel-icons'
import {
  BodyLong,
  InfoCard,
  InlineMessage,
  Link,
  List,
  ProgressBar,
  Tooltip,
} from '@navikt/ds-react'
import { isEqual, isNil, sortBy, sum, uniqBy } from 'lodash'
import { Fragment, useContext, useEffect, useMemo, useState } from 'react'
import { getPvkDokumentForBehandling } from '@/api/EtterlevelseApi'
import { EListName } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { UserContext } from '@/provider/userProvider'
import { avvikCheck, checkForAvvikKeys, organiseringAvvikCheck } from '@/util/behandlingUtils'
import { getPvkDokumentStatus, pvkVurderingToText } from '@/util/pvkDokument'
import { getDatabehandlereByIds } from '../../../api/DatabehandlerApi'
import { getResourceById } from '../../../api/GetAllApi'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  EObjectType,
  EPvkVurdering,
  IBehandling,
  IDatabehandler,
  ILegalBasis,
  INomData,
  INomSeksjon,
  IPvk,
  IPvkDokumentShort,
  IUtlevering,
} from '../../../constants'
import { env } from '../../../util/env'
import {
  checkForAaregDispatcher,
  getIngenPvkArsakLabel,
  shortenLinksInText,
} from '../../../util/helper-functions'
import DataText from '../../common/DataText'
import { ActiveIndicator } from '../../common/Durations'
import { LegalBasisView } from '../../common/LegalBasis'
import { boolToText } from '../../common/Radio'
import RouteLink, { ObjectLink } from '../../common/RouteLink'
import { TeamList } from '../../common/Team'
import StartEndDateView from '../KiBruk/StartEndDateView'
import { LagringsbehovView } from '../Lagringsbehov'
import AvvikTag from '../common/AvvikTag'

const showDpiaRequiredField = (dpia?: IPvk) => {
  if (dpia) {
    if (typeof dpia.behovForPvk !== 'boolean') {
      return null
    } else {
      return (
        <InfoCard data-color='info' className='my-5'>
          <InfoCard.Header icon={<InformationSquareIcon aria-hidden />}>
            <InfoCard.Title>
              En tidligere, manuell registrering av behov for PVK finnes, men er ikke lenger
              redigerbar:
            </InfoCard.Title>
          </InfoCard.Header>
          <InfoCard.Content>
            <List>
              <List.Item>
                Er det behov for PVK? {dpia.behovForPvk === true ? 'Ja' : 'Nei'}
              </List.Item>
              {dpia.behovForPvk && dpia.referanseTilPvk && (
                <List.Item>Referanse: {shortenLinksInText(dpia.referanseTilPvk)}</List.Item>
              )}
              {dpia.behovForPvk === false && (
                <List.Item>
                  Begrunnelse:
                  <List>
                    {dpia.begrunnelseForIngenPvk.map((r) => {
                      const label =
                        r === 'ANNET' && dpia?.annenBegrunnelse
                          ? `${getIngenPvkArsakLabel(r)} (${dpia.annenBegrunnelse})`
                          : getIngenPvkArsakLabel(r)

                      return <List.Item key={r}>{label}</List.Item>
                    })}
                  </List>
                </List.Item>
              )}
            </List>
          </InfoCard.Content>
        </InfoCard>
      )
    }
  }
}

export const behandlingStatusText = (status: EBehandlingsStatus | undefined) => {
  switch (status) {
    case EBehandlingsStatus.FERDIG:
      return 'Ferdig dokumentert'
    case EBehandlingsStatus.TRENGER_REVISJON:
      return 'Trenger revidering'
    case EBehandlingsStatus.UNDER_ARBEID:
    default:
      return 'Under arbeid'
  }
}

interface IBehandlingDataProps {
  behandling: IBehandling
  disclosures: IUtlevering[] // TODO: utleveringer
  codelistUtils: ICodelistProps
  forUnderordnetBehandlinger: boolean
  overordnetBehandling?: IBehandling
  overordnetBehandlingUtleveringer?: IUtlevering[]
}

const BehandlingData = (props: IBehandlingDataProps) => {
  const user = useContext(UserContext)
  const {
    behandling,
    disclosures,
    codelistUtils,
    forUnderordnetBehandlinger,
    overordnetBehandling,
    overordnetBehandlingUtleveringer,
  } = props

  const [riskOwnerFullName, setRiskOwnerFullName] = useState<string>()
  const [processors, setProcessors] = useState<IDatabehandler[]>([]) // TODO: databehandler
  const [pvkDokumenter, setPvkDokumenter] = useState<IPvkDokumentShort[]>([])
  const avvikKeys = useMemo(() => {
    if (forUnderordnetBehandlinger && overordnetBehandling) {
      return checkForAvvikKeys(overordnetBehandling, behandling)
    }
    return []
  }, [forUnderordnetBehandlinger, overordnetBehandling, behandling])

  useEffect(() => {
    ;(async () => {
      if (!env.disableRiskOwner && behandling.pvk?.risikoeier) {
        setRiskOwnerFullName((await getResourceById(behandling.pvk.risikoeier)).fullName)
      } else {
        setRiskOwnerFullName('')
      }

      await getPvkDokumentForBehandling(behandling.id).then(setPvkDokumenter)
    })()
  }, [behandling])

  useEffect(() => {
    ;(async () => {
      if (behandling.databehandling.databehandlere?.length) {
        const result = await getDatabehandlereByIds(behandling.databehandling.databehandlere)
        setProcessors([...result])
      }
    })()
  }, [])

  const subjectCategoriesSummarised = uniqBy(
    behandling.policies.flatMap((policy) => policy.subjectCategories),
    'code'
  )

  const checkForUtleveringAvvik = () => {
    if (!overordnetBehandlingUtleveringer) return false

    return !isEqual(
      sortBy(overordnetBehandlingUtleveringer.map((utlevering) => utlevering.id)),
      sortBy(disclosures.map((utlevering) => utlevering.id))
    )
  }

  return (
    <div>
      {avvikKeys.length > 0 && (
        <InlineMessage status='info' className='mb-5'>
          <strong>
            Felt som er endret i forhold til den overordnede behandlingen markeres med &nbsp;
            <AvvikTag />
          </strong>
        </InlineMessage>
      )}

      <DataText
        label='Behandlingsnummer'
        text={'B' + behandling.behandlingsnummer}
        labelMarginLeft={
          forUnderordnetBehandlinger && !!overordnetBehandling && avvikKeys.length > 0
        }
      />

      <DataText
        label='Formål med behandlingen'
        text=''
        labelMarginLeft={avvikCheck('formal', avvikKeys)}
        badge={avvikKeys.includes('formal') && <AvvikTag marginRight marginTop />}
      >
        <div className='max-w-[100ch]'>
          {shortenLinksInText(behandling.formal?.length ? behandling.formal : 'Ikke utfylt')}
        </div>
      </DataText>

      {behandling.ytterligereBeskrivelse && (
        <DataText
          label='Ytterligere beskrivelse'
          text=''
          labelMarginLeft={avvikCheck('ytterligereBeskrivelse', avvikKeys)}
          badge={avvikKeys.includes('ytterligereBeskrivelse') && <AvvikTag marginRight marginTop />}
        >
          <div className='max-w-[100ch]'>
            {shortenLinksInText(behandling.ytterligereBeskrivelse)}
          </div>
        </DataText>
      )}

      {behandling.behandlingsgrunnlag.length ? (
        <DataText
          label='Behandlingsgrunnlag for hele behandlingen'
          text={''}
          labelMarginLeft={avvikCheck('behandlingsgrunnlag', avvikKeys)}
          badge={avvikKeys.includes('behandlingsgrunnlag') && <AvvikTag marginRight marginTop />}
        >
          {behandling.behandlingsgrunnlag
            .sort((a, b) =>
              codelistUtils
                .getShortname(EListName.GDPR_ARTICLE, a.gdpr.code)
                .localeCompare(codelistUtils.getShortname(EListName.GDPR_ARTICLE, b.gdpr.code))
            )
            .map((legalBasis: ILegalBasis, index: number) => (
              <div key={index}>
                <LegalBasisView legalBasis={legalBasis} codelistUtils={codelistUtils} />
              </div>
            ))}
        </DataText>
      ) : (
        <>
          <DataText
            label='Behandlingsgrunnlag for hele behandlingen'
            labelMarginLeft={avvikCheck('behandlingsgrunnlag', avvikKeys)}
            badge={avvikKeys.includes('behandlingsgrunnlag') && <AvvikTag marginRight marginTop />}
          />
        </>
      )}

      <DataText
        label='Er behandlingen innført i NAV?'
        text={''}
        labelMarginLeft={avvikCheck('pvk.innfortINav', avvikKeys)}
        badge={avvikKeys.includes('pvk.innfortINav') && <AvvikTag marginRight marginTop />}
      >
        {behandling.pvk?.innfortINav ? 'Ja' : 'Nei'}
      </DataText>

      {!env.disableRiskOwner && (
        <DataText
          label='Risikoeier'
          labelMarginLeft={avvikCheck('pvk.risikoeier', avvikKeys)}
          badge={avvikKeys.includes('pvk.risikoeier') && <AvvikTag marginRight marginTop />}
        >
          <>
            <span>{behandling.pvk?.risikoeier ? riskOwnerFullName : 'Ikke utfylt'}</span>
            {!!behandling.pvk?.risikoeierAnsvar && (
              <span> i funksjon {behandling.pvk.risikoeierAnsvar}</span>
            )}
          </>
        </DataText>
      )}

      <DataText
        label='Gyldighetsperiode for behandlingen'
        text={''}
        labelMarginLeft={avvikCheck('gyldigFra', avvikKeys) && avvikCheck('gyldigTil', avvikKeys)}
        badge={
          (avvikKeys.includes('gyldigFra') || avvikKeys.includes('gyldigTil')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <ActiveIndicator alwaysShow={true} showDates={true} {...behandling} />
      </DataText>

      <DataText
        label='Personkategorier oppsummert'
        text={
          !subjectCategoriesSummarised.length && !behandling.brukerAlleOpplysningstyper
            ? 'Ikke utfylt'
            : ''
        }
        labelMarginLeft={avvikCheck('brukerAlleOpplysningstyper', avvikKeys)}
        badge={
          avvikKeys.includes('brukerAlleOpplysningstyper') && <AvvikTag marginRight marginTop />
        }
      >
        {behandling.brukerAlleOpplysningstyper
          ? 'Bruker potensielt alle personkategorier'
          : !!subjectCategoriesSummarised.length && (
              <ul className='mt-0 list-disc list-inside'>
                {subjectCategoriesSummarised.map((subjectCategory, index: number) => (
                  <li key={`${subjectCategory.code}-${index}`}>
                    {codelistUtils.getShortname(EListName.SUBJECT_CATEGORY, subjectCategory.code)}
                  </li>
                ))}
              </ul>
            )}
      </DataText>

      <DataText
        label='Organisering'
        text={''}
        labelMarginLeft={avvikKeys.length !== 0 && !organiseringAvvikCheck(avvikKeys)}
        badge={organiseringAvvikCheck(avvikKeys) && <AvvikTag marginRight marginTop />}
      >
        {behandling.organisering.nomAvdelingId ? (
          <div className='flex gap-1 items-center'>
            <span className='whitespace-nowrap'>Avdeling: </span>
            <ObjectLink id={behandling.organisering.nomAvdelingId} type={EListName.DEPARTMENT}>
              {behandling.organisering.nomAvdelingNavn || behandling.organisering.nomAvdelingId}
            </ObjectLink>
          </div>
        ) : (
          <div className='flex gap-1 items-center'>
            <span className='whitespace-nowrap'>Avdeling: </span>
            <span>Ikke utfylt</span>
          </div>
        )}

        {!!behandling.organisering.seksjoner.length && (
          <div className='mt-2'>
            <span>Seksjon: </span>
            <ul className='list-disc list-inside'>
              {behandling.organisering.seksjoner.map((seksjon: INomSeksjon) => (
                <li key={seksjon.nomSeksjonId}>{seksjon.nomSeksjonName}</li>
              ))}
            </ul>
          </div>
        )}

        {!!behandling.organisering.linja.length && (
          <div className='mt-2'>
            <div>
              <span>Linja: </span>
              <ul className='list-disc list-inside'>
                {behandling.organisering.linja.map((subDepartment) => (
                  <li key={subDepartment.code}>
                    <ObjectLink id={subDepartment.code} type={EListName.SUB_DEPARTMENT}>
                      {codelistUtils.getShortname(EListName.SUB_DEPARTMENT, subDepartment.code)}
                    </ObjectLink>
                  </li>
                ))}
              </ul>
            </div>

            {behandling.organisering.linja.filter((subdep) => subdep.code === 'NAVFYLKE').length !==
              0 &&
              behandling.organisering.fylker.length !== 0 && (
                <div className='flex gap-1'>
                  <span>Fylke: </span>
                  <span>
                    <div className='inline'>
                      {behandling.organisering.fylker.map((fylke: INomData, index) => (
                        <Fragment key={fylke.nomId}>
                          <>{fylke.nomName}</>
                          <span>
                            {index < behandling.organisering.fylker.length - 1 ? ', ' : ''}
                          </span>
                        </Fragment>
                      ))}
                    </div>
                  </span>
                </div>
              )}

            {behandling.organisering.linja.filter((subdep) => subdep.code === 'NAVKONTORSTAT')
              .length !== 0 &&
              behandling.organisering.navKontorer.length !== 0 && (
                <div className='flex gap-1'>
                  <span>Nav-kontor: </span>
                  <span>
                    <div className='inline'>
                      {behandling.organisering.navKontorer.map((kontor: INomData, index) => (
                        <Fragment key={kontor.nomId}>
                          <>{kontor.nomName}</>
                          <span>
                            {index < behandling.organisering.navKontorer.length - 1 ? ', ' : ''}
                          </span>
                        </Fragment>
                      ))}
                    </div>
                  </span>
                </div>
              )}
          </div>
        )}

        <div className='mt-2'>
          <span>Team:</span>
          {behandling.organisering.team?.length ? (
            <TeamList teamIds={behandling.organisering.team} variant='list' />
          ) : (
            'Ikke utfylt'
          )}
        </div>

        <div className='mt-2'>
          <span>Felles behandlingsansvarlig: </span>
          <span>
            {behandling.fellesBehandlingsansvarlig ? (
              <RouteLink href={`/thirdparty/${behandling.fellesBehandlingsansvarlig.code}`}>
                {codelistUtils.getShortnameForCode(behandling.fellesBehandlingsansvarlig)}
              </RouteLink>
            ) : (
              'Nei'
            )}
          </span>
        </div>
      </DataText>

      <DataText
        label='System'
        text={''}
        labelMarginLeft={avvikCheck('organisering.system', avvikKeys)}
        badge={avvikKeys.includes('organisering.system') && <AvvikTag marginRight marginTop />}
      >
        {behandling.organisering.system?.length ? (
          <ul className='mt-0 list-disc list-inside'>
            {behandling.organisering.system.map((system, index: number) => (
              <li key={`${system.code}-${index}`}>
                <ObjectLink id={system.code} type={EListName.SYSTEM}>
                  {codelistUtils.getShortname(EListName.SYSTEM, system.code)}
                </ObjectLink>
              </li>
            ))}
          </ul>
        ) : (
          'Ikke utfylt'
        )}
      </DataText>

      <DataText
        label='Automatisering og profilering'
        text={''}
        labelMarginLeft={
          avvikCheck('helautomatiskBehandling', avvikKeys) &&
          avvikCheck('benyttesProfilering', avvikKeys)
        }
        badge={
          (avvikKeys.includes('helautomatiskBehandling') ||
            avvikKeys.includes('benyttesProfilering')) && <AvvikTag marginRight marginTop />
        }
      >
        <div>
          <span>Helautomatisk behandling: </span>
          <span>{boolToText(behandling.helautomatiskBehandling)}</span>
        </div>
        <div>
          <span>Profilering: </span>
          <span>{boolToText(behandling.benyttesProfilering)}</span>
        </div>
      </DataText>

      <DataText
        label='Kunstig intelligens'
        text={''}
        labelMarginLeft={
          avvikKeys.length !== 0 && !avvikKeys.some((key: string) => key.includes('kiBruk'))
        }
        badge={
          avvikKeys.some((key: string) => key.includes('kiBruk')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <div>
          <span>KI-systemer benyttes: </span>
          <span>{boolToText(behandling.kiBruk.benyttesKi)}</span>
        </div>
        {behandling.kiBruk.benyttesKi && (
          <div className='mt-4'>
            <BodyLong>Hvilken rolle har KI-systemet? </BodyLong>
            <BodyLong>{behandling.kiBruk.rolleBeskrivelse}</BodyLong>
          </div>
        )}
        <div>
          <span>Personopplysninger gjenbrukes til å utvikle KI-systemer: </span>
          <span>{boolToText(behandling.kiBruk.gjenbrukesPersonopplysninger)}</span>
        </div>
        {(behandling.kiBruk.benyttesKi || behandling.kiBruk.gjenbrukesPersonopplysninger) && (
          <div>
            <span>Dato for bruk av KI-systemer: </span>
            <StartEndDateView aiUsageDescription={behandling.kiBruk} />
          </div>
        )}
        {behandling.kiBruk.gjenbrukesPersonopplysninger && (
          <div className='mt-4'>
            <BodyLong>Registreringsnummer i modellregister: </BodyLong>
            <BodyLong>{behandling.kiBruk.modellregId}</BodyLong>
          </div>
        )}
      </DataText>

      <DataText
        label='Databehandler'
        text={''}
        labelMarginLeft={avvikCheck('databehandling.benyttesDatabehandler', avvikKeys)}
        badge={
          avvikKeys.includes('databehandling.benyttesDatabehandler') && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <>
          {behandling.databehandling?.benyttesDatabehandler === null &&
            'Uavklart om databehandler benyttes'}
          {behandling.databehandling?.benyttesDatabehandler === false &&
            'Databehandler benyttes ikke'}
        </>
        <>
          {behandling.databehandling && behandling.databehandling.benyttesDatabehandler && (
            <div>
              <div>Databehandler benyttes</div>
              <div>
                {processors && (
                  <ul className='mt-0 list-disc list-inside'>
                    {processors.map((processor: IDatabehandler, index: number) => (
                      <li key={`${processor.id}-${index}`}>
                        <RouteLink href={'/databehandler/' + processor.id}>
                          {processor.navn}
                        </RouteLink>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      </DataText>

      <DataText
        label='Lagringsbehov'
        text={''}
        labelMarginLeft={
          avvikKeys.length !== 0 && !avvikKeys.some((key: string) => key.includes('lagringsbehov'))
        }
        badge={
          avvikKeys.some((key: string) => key.includes('lagringsbehov')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <>
          {behandling.lagringsbehov?.omfattesAvLagringsVedtak === null &&
            'Uavklart om omfattes av NAVs bevarings- og kassasjonsvedtak'}
          {behandling.lagringsbehov?.omfattesAvLagringsVedtak === false &&
            'Omfattes ikke av NAVs bevarings- og kassasjonsvedtak'}
        </>
        <>
          {behandling.lagringsbehov?.omfattesAvLagringsVedtak && (
            <div>
              <div>Omfattes av NAVs bevarings- og kassasjonsvedtak</div>
            </div>
          )}
          <div>
            <LagringsbehovView lagringsbehov={behandling.lagringsbehov} />
          </div>
          <div>
            <span>
              {behandling.lagringsbehov?.referanse && 'Referanse til relevant dokumentasjon: '}
            </span>
            {behandling.lagringsbehov?.referanse &&
              shortenLinksInText(behandling.lagringsbehov?.referanse)}
          </div>
        </>
      </DataText>

      <DataText
        label='Gjeldende etterlevelser og PVK'
        labelMarginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
      >
        {pvkDokumenter.length === 0 && (
          <BodyLong className='mb-3'>
            Behandlingen er ikke koblet til et etterlevelsesdokument
          </BodyLong>
        )}
        {pvkDokumenter.length !== 0 &&
          pvkDokumenter.map((pvkDokument: IPvkDokumentShort) => (
            <div key={pvkDokument.etterlevelseDokumentasjonId}>
              <Link
                href={
                  env.etterlevelseUrl + 'dokumentasjon/' + pvkDokument.etterlevelseDokumentasjonId
                }
                target='_blank'
                rel='noopener noreferrer'
              >
                E{pvkDokument.etterlevelseNummer}.{pvkDokument.etterlevelseDokumentVersjon}{' '}
                {pvkDokument.title}
              </Link>
              <BodyLong className='mb-3'>
                {pvkVurderingToText(pvkDokument.pvkVurdering)}
                {![EPvkVurdering.ALLEREDE_UTFORT, EPvkVurdering.SKAL_IKKE_UTFORE].includes(
                  pvkDokument.pvkVurdering
                ) &&
                  ` (${getPvkDokumentStatus(pvkDokument.status, pvkDokument.hasPvkDocumentationStarted)})`}
              </BodyLong>
            </div>
          ))}

        {user.isAdmin() && showDpiaRequiredField(behandling.pvk)}
      </DataText>

      {behandling.organisering.avsender.length !== 0 && (
        <DataText
          label='Avsender'
          text={''}
          labelMarginLeft={avvikCheck('organisering.avsender', avvikKeys)}
          badge={avvikKeys.includes('organisering.avsender') && <AvvikTag marginRight marginTop />}
        >
          <ul className='mt-0 list-disc list-inside'>
            {behandling.organisering.avsender.map((dispatcher, index) => (
              <li key={`${dispatcher.code}-${index}`}>
                <ObjectLink id={dispatcher.code} type={EListName.SYSTEM}>
                  {codelistUtils.getShortname(EListName.SYSTEM, dispatcher.code)}
                </ObjectLink>
              </li>
            ))}
          </ul>
        </DataText>
      )}

      {(disclosures.length !== 0 || checkForAaregDispatcher(behandling)) && (
        <DataText
          label='Utleveringer'
          text={''}
          labelMarginLeft={!checkForUtleveringAvvik()}
          badge={
            (checkForUtleveringAvvik() || avvikKeys.includes('organisering.avsender')) && (
              <AvvikTag marginRight marginTop />
            )
          }
        >
          <div>
            {checkForAaregDispatcher(behandling) ? (
              <>
                <RouteLink href={'/utlevering?behandling=' + behandling.id}>
                  Lenke til side for utleveringer
                </RouteLink>
              </>
            ) : (
              <ul className='list-disc pl-5'>
                {disclosures.map((value: IUtlevering) => (
                  <li key={value.id}>
                    <ObjectLink id={value.id} type={EObjectType.UTLEVERING}>
                      {value.mottaker.shortName}: {value.navn}
                    </ObjectLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DataText>
      )}
      <Completeness
        behandling={behandling}
        marginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
      />

      <DataText
        label='Status'
        text={''}
        labelMarginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
      >
        {behandlingStatusText(behandling.status)}
        {behandling.revisjonsBegrunnelse && `: ${behandling.revisjonsBegrunnelse}`}
      </DataText>

      {behandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET && avvikKeys.length > 0 && (
        <DataText
          label='Eventuelle forskjeller mellom overordnet og underordnet behandling'
          text={''}
          labelMarginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
        >
          {!!behandling.avviksBegrunnelse ? behandling.avviksBegrunnelse : 'Ikke utfylt'}
        </DataText>
      )}
    </div>
  )
}

interface ICompletenessProps {
  behandling: IBehandling
  marginLeft?: boolean
}

const Completeness = (props: ICompletenessProps) => {
  const { behandling, marginLeft } = props
  const completeness = {
    dpiaReference: !behandling.pvk?.behovForPvk || !isNil(behandling.pvk?.referanseTilPvk),
    profiling: !isNil(behandling.benyttesProfilering),
    automation: !isNil(behandling.helautomatiskBehandling),
    retention: !isNil(behandling.lagringsbehov?.omfattesAvLagringsVedtak),
    retentionTime:
      !behandling.lagringsbehov?.omfattesAvLagringsVedtak ||
      (!!behandling.lagringsbehov.lagresFra && !!behandling.lagringsbehov.lagringstidMnd),
    dataProcessor: !isNil(behandling.databehandling?.benyttesDatabehandler),
    dataProcessors:
      !behandling.databehandling?.benyttesDatabehandler ||
      !!behandling.databehandling?.databehandlere.length,
    policies: behandling.brukerAlleOpplysningstyper || !!behandling.policies.length,
    completed: behandling.status === EBehandlingsStatus.FERDIG,
  }
  const completed: number = sum(
    Object.keys(completeness).map((k) => ((completeness as any)[k] ? 1 : 0))
  )
  const completables: number = Object.keys(completeness).length

  const colorRole = () => {
    const perc = completed / completables
    if (perc < 0.3) return 'danger'
    if (perc === 1) return 'success'
    return 'warning'
  }

  const getContent = () => {
    let content = ''
    content += completed === completables ? '' : 'Ikke utfylt: '
    if (!completeness.dpiaReference) content += 'Ref. til PVK, '
    if (!completeness.profiling) content += 'Profilering, '
    if (!completeness.automation) content += 'Automatisering og profilering, '
    if (!completeness.retention) content += 'Lagringsbehov, '
    if (!completeness.retentionTime) content += 'Lagringsbehov for NAV, '
    if (!completeness.dataProcessor) content += 'Databehandler, '
    if (!completeness.dataProcessors) content += 'Ref. til databehandleravtale, '
    if (!completeness.policies) content += 'Opplysningstyper, '
    if (!completeness.completed) content += 'Status på utfylling'
    return content
  }

  return (
    <DataText label='Kompletthet' text={''} labelMarginLeft={marginLeft}>
      <Tooltip content={getContent()}>
        <div className='flex h-6 w-full max-w-[75ch] items-center cursor-help'>
          <ProgressBar
            aria-label='Kompletthet'
            className='flex-1'
            value={completed}
            valueMax={completables}
            data-color={colorRole()}
            size='small'
          />
        </div>
      </Tooltip>
    </DataText>
  )
}

export default BehandlingData
