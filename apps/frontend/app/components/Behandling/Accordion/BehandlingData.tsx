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
import { avvikCheck, checkForAvvikKeys, organiseringAvvikCheck } from '@/util/processUtils'
import { getPvkDokumentStatus, pvkVurderingToText } from '@/util/pvkDokument'
import { getDatabehandlereByIds } from '../../../api/DatabehandlerApi'
import { getResourceById } from '../../../api/GetAllApi'
import {
  EBehandlingsNivaa,
  EObjectType,
  EProcessStatus,
  EPvkVurdering,
  IDatabehandler,
  IDpia,
  ILegalBasis,
  INomData,
  INomSeksjon,
  IProcess,
  IPvkDokumentShort,
  IUtlevering,
} from '../../../constants'
import { env } from '../../../util/env'
import {
  checkForAaregDispatcher,
  getNoDpiaLabel,
  shortenLinksInText,
} from '../../../util/helper-functions'
import DataText from '../../common/DataText'
import { ActiveIndicator } from '../../common/Durations'
import { LegalBasisView } from '../../common/LegalBasis'
import { boolToText } from '../../common/Radio'
import RouteLink, { ObjectLink } from '../../common/RouteLink'
import { TeamList } from '../../common/Team'
import StartEndDateView from '../AiUsageDescription/StartEndDateView'
import { RetentionView } from '../Retention'
import AvvikTag from '../common/AvvikTag'

const showDpiaRequiredField = (dpia?: IDpia) => {
  if (dpia) {
    if (typeof dpia.needForDpia !== 'boolean') {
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
                Er det behov for PVK? {dpia.needForDpia === true ? 'Ja' : 'Nei'}
              </List.Item>
              {dpia.needForDpia && dpia.refToDpia && (
                <List.Item>Referanse: {shortenLinksInText(dpia.refToDpia)}</List.Item>
              )}
              {dpia.needForDpia === false && (
                <List.Item>
                  Begrunnelse:
                  <List>
                    {dpia.noDpiaReasons.map((r) => {
                      const label =
                        r === 'OTHER' && dpia?.grounds
                          ? `${getNoDpiaLabel(r)} (${dpia.grounds})`
                          : getNoDpiaLabel(r)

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

export const processStatusText = (status: EProcessStatus | undefined) => {
  switch (status) {
    case EProcessStatus.COMPLETED:
      return 'Ferdig dokumentert'
    case EProcessStatus.NEEDS_REVISION:
      return 'Trenger revidering'
    case EProcessStatus.IN_PROGRESS:
    default:
      return 'Under arbeid'
  }
}

interface IProcessDataProps {
  process: IProcess
  disclosures: IUtlevering[] // TODO: utleveringer
  codelistUtils: ICodelistProps
  forUnderordnetBehandlinger: boolean
  overordnetBehandling?: IProcess
  overordnetBehandlingUtleveringer?: IUtlevering[]
}

const ProcessData = (props: IProcessDataProps) => {
  const user = useContext(UserContext)
  const {
    process,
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
      return checkForAvvikKeys(overordnetBehandling, process)
    }
    return []
  }, [forUnderordnetBehandlinger, overordnetBehandling, process])

  useEffect(() => {
    ;(async () => {
      if (!env.disableRiskOwner && process.dpia?.riskOwner) {
        setRiskOwnerFullName((await getResourceById(process.dpia.riskOwner)).fullName)
      } else {
        setRiskOwnerFullName('')
      }

      await getPvkDokumentForBehandling(process.id).then(setPvkDokumenter)
    })()
  }, [process])

  useEffect(() => {
    ;(async () => {
      if (process.dataProcessing.processors?.length) {
        const result = await getDatabehandlereByIds(process.dataProcessing.processors)
        setProcessors([...result])
      }
    })()
  }, [])

  const subjectCategoriesSummarised = uniqBy(
    process.policies.flatMap((policy) => policy.subjectCategories),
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
        text={'B' + process.number}
        labelMarginLeft={
          forUnderordnetBehandlinger && !!overordnetBehandling && avvikKeys.length > 0
        }
      />

      <DataText
        label='Formål med behandlingen'
        text=''
        labelMarginLeft={avvikCheck('description', avvikKeys)}
        badge={avvikKeys.includes('description') && <AvvikTag marginRight marginTop />}
      >
        <div className='max-w-[100ch]'>
          {shortenLinksInText(process.description?.length ? process.description : 'Ikke utfylt')}
        </div>
      </DataText>

      {process.additionalDescription && (
        <DataText
          label='Ytterligere beskrivelse'
          text=''
          labelMarginLeft={avvikCheck('additionalDescription', avvikKeys)}
          badge={avvikKeys.includes('additionalDescription') && <AvvikTag marginRight marginTop />}
        >
          <div className='max-w-[100ch]'>{shortenLinksInText(process.additionalDescription)}</div>
        </DataText>
      )}

      {process.legalBases.length ? (
        <DataText
          label='Behandlingsgrunnlag for hele behandlingen'
          text={''}
          labelMarginLeft={avvikCheck('legalBases', avvikKeys)}
          badge={avvikKeys.includes('legalBases') && <AvvikTag marginRight marginTop />}
        >
          {process.legalBases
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
            labelMarginLeft={avvikCheck('legalBases', avvikKeys)}
            badge={avvikKeys.includes('legalBases') && <AvvikTag marginRight marginTop />}
          />
        </>
      )}

      <DataText
        label='Er behandlingen innført i NAV?'
        text={''}
        labelMarginLeft={avvikCheck('dpia.processImplemented', avvikKeys)}
        badge={avvikKeys.includes('dpia.processImplemented') && <AvvikTag marginRight marginTop />}
      >
        {process.dpia?.processImplemented ? 'Ja' : 'Nei'}
      </DataText>

      {!env.disableRiskOwner && (
        <DataText
          label='Risikoeier'
          labelMarginLeft={avvikCheck('dpia.riskOwner', avvikKeys)}
          badge={avvikKeys.includes('dpia.riskOwner') && <AvvikTag marginRight marginTop />}
        >
          <>
            <span>{process.dpia?.riskOwner ? riskOwnerFullName : 'Ikke utfylt'}</span>
            {!!process.dpia?.riskOwnerFunction && (
              <span> i funksjon {process.dpia.riskOwnerFunction}</span>
            )}
          </>
        </DataText>
      )}

      <DataText
        label='Gyldighetsperiode for behandlingen'
        text={''}
        labelMarginLeft={avvikCheck('start', avvikKeys) && avvikCheck('end', avvikKeys)}
        badge={
          (avvikKeys.includes('start') || avvikKeys.includes('end')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <ActiveIndicator alwaysShow={true} showDates={true} {...process} />
      </DataText>

      <DataText
        label='Personkategorier oppsummert'
        text={
          !subjectCategoriesSummarised.length && !process.usesAllInformationTypes
            ? 'Ikke utfylt'
            : ''
        }
        labelMarginLeft={avvikCheck('usesAllInformationTypes', avvikKeys)}
        badge={avvikKeys.includes('usesAllInformationTypes') && <AvvikTag marginRight marginTop />}
      >
        {process.usesAllInformationTypes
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
        {process.affiliation.nomDepartmentId ? (
          <div className='flex gap-1 items-center'>
            <span className='whitespace-nowrap'>Avdeling: </span>
            <ObjectLink id={process.affiliation.nomDepartmentId} type={EListName.DEPARTMENT}>
              {process.affiliation.nomDepartmentName || process.affiliation.nomDepartmentId}
            </ObjectLink>
          </div>
        ) : (
          <div className='flex gap-1 items-center'>
            <span className='whitespace-nowrap'>Avdeling: </span>
            <span>Ikke utfylt</span>
          </div>
        )}

        {!!process.affiliation.seksjoner.length && (
          <div className='mt-2'>
            <span>Seksjon: </span>
            <ul className='list-disc list-inside'>
              {process.affiliation.seksjoner.map((seksjon: INomSeksjon) => (
                <li key={seksjon.nomSeksjonId}>{seksjon.nomSeksjonName}</li>
              ))}
            </ul>
          </div>
        )}

        {!!process.affiliation.subDepartments.length && (
          <div className='mt-2'>
            <div>
              <span>Linja: </span>
              <ul className='list-disc list-inside'>
                {process.affiliation.subDepartments.map((subDepartment) => (
                  <li key={subDepartment.code}>
                    <ObjectLink id={subDepartment.code} type={EListName.SUB_DEPARTMENT}>
                      {codelistUtils.getShortname(EListName.SUB_DEPARTMENT, subDepartment.code)}
                    </ObjectLink>
                  </li>
                ))}
              </ul>
            </div>

            {process.affiliation.subDepartments.filter((subdep) => subdep.code === 'NAVFYLKE')
              .length !== 0 &&
              process.affiliation.fylker.length !== 0 && (
                <div className='flex gap-1'>
                  <span>Fylke: </span>
                  <span>
                    <div className='inline'>
                      {process.affiliation.fylker.map((fylke: INomData, index) => (
                        <Fragment key={fylke.nomId}>
                          <>{fylke.nomName}</>
                          <span>{index < process.affiliation.fylker.length - 1 ? ', ' : ''}</span>
                        </Fragment>
                      ))}
                    </div>
                  </span>
                </div>
              )}

            {process.affiliation.subDepartments.filter((subdep) => subdep.code === 'NAVKONTORSTAT')
              .length !== 0 &&
              process.affiliation.navKontorer.length !== 0 && (
                <div className='flex gap-1'>
                  <span>Nav-kontor: </span>
                  <span>
                    <div className='inline'>
                      {process.affiliation.navKontorer.map((kontor: INomData, index) => (
                        <Fragment key={kontor.nomId}>
                          <>{kontor.nomName}</>
                          <span>
                            {index < process.affiliation.navKontorer.length - 1 ? ', ' : ''}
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
          {process.affiliation.productTeams?.length ? (
            <TeamList teamIds={process.affiliation.productTeams} variant='list' />
          ) : (
            'Ikke utfylt'
          )}
        </div>

        <div className='mt-2'>
          <span>Felles behandlingsansvarlig: </span>
          <span>
            {process.commonExternalProcessResponsible ? (
              <RouteLink href={`/thirdparty/${process.commonExternalProcessResponsible.code}`}>
                {codelistUtils.getShortnameForCode(process.commonExternalProcessResponsible)}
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
        labelMarginLeft={avvikCheck('affiliation.products', avvikKeys)}
        badge={avvikKeys.includes('affiliation.products') && <AvvikTag marginRight marginTop />}
      >
        {process.affiliation.products?.length ? (
          <ul className='mt-0 list-disc list-inside'>
            {process.affiliation.products.map((system, index: number) => (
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
          avvikCheck('automaticProcessing', avvikKeys) && avvikCheck('profiling', avvikKeys)
        }
        badge={
          (avvikKeys.includes('automaticProcessing') || avvikKeys.includes('profiling')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <div>
          <span>Helautomatisk behandling: </span>
          <span>{boolToText(process.automaticProcessing)}</span>
        </div>
        <div>
          <span>Profilering: </span>
          <span>{boolToText(process.profiling)}</span>
        </div>
      </DataText>

      <DataText
        label='Kunstig intelligens'
        text={''}
        labelMarginLeft={
          avvikKeys.length !== 0 &&
          !avvikKeys.some((key: string) => key.includes('aiUsageDescription'))
        }
        badge={
          avvikKeys.some((key: string) => key.includes('aiUsageDescription')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <div>
          <span>KI-systemer benyttes: </span>
          <span>{boolToText(process.aiUsageDescription.aiUsage)}</span>
        </div>
        {process.aiUsageDescription.aiUsage && (
          <div className='mt-4'>
            <BodyLong>Hvilken rolle har KI-systemet? </BodyLong>
            <BodyLong>{process.aiUsageDescription.description}</BodyLong>
          </div>
        )}
        <div>
          <span>Personopplysninger gjenbrukes til å utvikle KI-systemer: </span>
          <span>{boolToText(process.aiUsageDescription.reusingPersonalInformation)}</span>
        </div>
        {(process.aiUsageDescription.aiUsage ||
          process.aiUsageDescription.reusingPersonalInformation) && (
          <div>
            <span>Dato for bruk av KI-systemer: </span>
            <StartEndDateView aiUsageDescription={process.aiUsageDescription} />
          </div>
        )}
        {process.aiUsageDescription.reusingPersonalInformation && (
          <div className='mt-4'>
            <BodyLong>Registreringsnummer i modellregister: </BodyLong>
            <BodyLong>{process.aiUsageDescription.registryNumber}</BodyLong>
          </div>
        )}
      </DataText>

      <DataText
        label='Databehandler'
        text={''}
        labelMarginLeft={avvikCheck('dataProcessing.dataProcessor', avvikKeys)}
        badge={
          avvikKeys.includes('dataProcessing.dataProcessor') && <AvvikTag marginRight marginTop />
        }
      >
        <>
          {process.dataProcessing?.dataProcessor === null && 'Uavklart om databehandler benyttes'}
          {process.dataProcessing?.dataProcessor === false && 'Databehandler benyttes ikke'}
        </>
        <>
          {process.dataProcessing && process.dataProcessing.dataProcessor && (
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
          avvikKeys.length !== 0 && !avvikKeys.some((key: string) => key.includes('retention'))
        }
        badge={
          avvikKeys.some((key: string) => key.includes('retention')) && (
            <AvvikTag marginRight marginTop />
          )
        }
      >
        <>
          {process.retention?.retentionPlan === null &&
            'Uavklart om omfattes av NAVs bevarings- og kassasjonsvedtak'}
          {process.retention?.retentionPlan === false &&
            'Omfattes ikke av NAVs bevarings- og kassasjonsvedtak'}
        </>
        <>
          {process.retention?.retentionPlan && (
            <div>
              <div>Omfattes av NAVs bevarings- og kassasjonsvedtak</div>
            </div>
          )}
          <div>
            <RetentionView retention={process.retention} />
          </div>
          <div>
            <span>{process.retention?.retentionDescription && 'Begrunnelse: '}</span>
            {process.retention?.retentionDescription &&
              shortenLinksInText(process.retention?.retentionDescription)}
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

        {user.isAdmin() && showDpiaRequiredField(process.dpia)}
      </DataText>

      {process.affiliation.disclosureDispatchers.length !== 0 && (
        <DataText
          label='Avsender'
          text={''}
          labelMarginLeft={avvikCheck('affiliation.disclosureDispatchers', avvikKeys)}
          badge={
            avvikKeys.includes('affiliation.disclosureDispatchers') && (
              <AvvikTag marginRight marginTop />
            )
          }
        >
          <ul className='mt-0 list-disc list-inside'>
            {process.affiliation.disclosureDispatchers.map((dispatcher, index) => (
              <li key={`${dispatcher.code}-${index}`}>
                <ObjectLink id={dispatcher.code} type={EListName.SYSTEM}>
                  {codelistUtils.getShortname(EListName.SYSTEM, dispatcher.code)}
                </ObjectLink>
              </li>
            ))}
          </ul>
        </DataText>
      )}

      {(disclosures.length !== 0 || checkForAaregDispatcher(process)) && (
        <DataText
          label='Utleveringer'
          text={''}
          labelMarginLeft={!checkForUtleveringAvvik()}
          badge={
            (checkForUtleveringAvvik() ||
              avvikKeys.includes('affiliation.disclosureDispatchers')) && (
              <AvvikTag marginRight marginTop />
            )
          }
        >
          <div>
            {checkForAaregDispatcher(process) ? (
              <>
                <RouteLink href={'/utlevering?behandling=' + process.id}>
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
        process={process}
        marginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
      />

      <DataText
        label='Status'
        text={''}
        labelMarginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
      >
        {processStatusText(process.status)}
        {process.revisionText && `: ${process.revisionText}`}
      </DataText>

      {process.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET && avvikKeys.length > 0 && (
        <DataText
          label='Eventuelle forskjeller mellom overordnet og underordnet behandling'
          text={''}
          labelMarginLeft={forUnderordnetBehandlinger && !!overordnetBehandling}
        >
          {!!process.avviksBegrunnelse ? process.avviksBegrunnelse : 'Ikke utfylt'}
        </DataText>
      )}
    </div>
  )
}

interface ICompletenessProps {
  process: IProcess
  marginLeft?: boolean
}

const Completeness = (props: ICompletenessProps) => {
  const { process, marginLeft } = props
  const completeness = {
    dpiaReference: !process.dpia?.needForDpia || !isNil(process.dpia?.refToDpia),
    profiling: !isNil(process.profiling),
    automation: !isNil(process.automaticProcessing),
    retention: !isNil(process.retention?.retentionPlan),
    retentionTime:
      !process.retention?.retentionPlan ||
      (!!process.retention.retentionStart && !!process.retention.retentionMonths),
    dataProcessor: !isNil(process.dataProcessing?.dataProcessor),
    dataProcessors:
      !process.dataProcessing?.dataProcessor || !!process.dataProcessing?.processors.length,
    policies: process.usesAllInformationTypes || !!process.policies.length,
    completed: process.status === EProcessStatus.COMPLETED,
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

export default ProcessData
