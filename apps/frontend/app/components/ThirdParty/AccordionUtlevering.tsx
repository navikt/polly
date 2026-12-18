'use client'

import { DocPencilIcon, ExclamationmarkIcon, TrashIcon } from '@navikt/aksel-icons'
import { Accordion, BodyLong, BodyShort, Link, Loader, Modal } from '@navikt/ds-react'
import { Fragment, Key, useContext, useEffect, useState } from 'react'
import { EListName } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { useNavigate } from '@/util/router'
import { getAlertForUtlevering } from '../../api/AlertApi'
import { convertUtleveringToFormValues, getUtlevering } from '../../api/GetAllApi'
import {
  IInformationTypeShort,
  ILegalBasis,
  IUtlevering,
  IUtleveringFormValues,
  IUtleveringUtenforEuEos,
} from '../../constants'
import { lastModifiedDate } from '../../util/date-formatter'
import { shortenLinksInText } from '../../util/helper-functions'
import Button from '../common/Button/CustomButton'
import DataText from '../common/DataText'
import { DotTags } from '../common/DotTag'
import { LegalBasisView } from '../common/LegalBasis'
import { TeamList } from '../common/Team'
import ModalThirdParty from './ModalThirdPartyForm'
import LinkListBehandling from './components/LinkListBehandling'
import LinkListInformationType from './components/LinkListInformationType'

type TAccordionUtleveringProps = {
  utleveringList: Array<IUtlevering>
  showMottaker: boolean
  editable: boolean
  submitDeleteUtlevering?: (utlevering: IUtlevering) => Promise<boolean>
  submitEditUtlevering?: (utlevering: IUtleveringFormValues) => Promise<boolean>
  errorModal?: string
  onCloseModal?: () => void
  expand?: string
}

const showUtenforEuEos = (utenforEuEos: IUtleveringUtenforEuEos) => {
  const label = 'Utleveres personopplysningene til land utenfor EU/EØS?'
  if (utenforEuEos.utleveresPersonopplysningerUtenforEuEos === true) {
    if (utenforEuEos.trygdeavtalereferanse) {
      return (
        <>
          <DataText label={label}>
            <div>
              {'Ja. Referanse'}
              {shortenLinksInText(utenforEuEos.trygdeavtalereferanse)}
            </div>
          </DataText>
          {utenforEuEos.trygdeomrade && (
            <DataText label='Trygdeområde' text={utenforEuEos.trygdeomrade} />
          )}
        </>
      )
    } else {
      return (
        <>
          <DataText label={label}>Ja</DataText>
          {utenforEuEos.trygdeomrade && (
            <DataText label='Trygdeområde' text={utenforEuEos.trygdeomrade} />
          )}
        </>
      )
    }
  } else if (utenforEuEos.utleveresPersonopplysningerUtenforEuEos === false) {
    return <DataText label={label} text='Nei' />
  } else {
    return <DataText label={label} text='Uavklart' />
  }
}

const AccordionUtlevering = (props: TAccordionUtleveringProps) => {
  const { expand } = props
  const user: IUserContext = useContext(UserContext)
  const { utils: codelistUtils } = useContext(CodelistContext)

  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false)
  const [showEditModal, setShowEditModal] = useState<boolean>(false)
  const [selectedUtlevering, setSelectedUtlevering] = useState<IUtlevering>()
  const [isLoading, setLoading] = useState<boolean>(false)
  const navigate = useNavigate()
  const [hasAlert, setHasAlert] = useState<boolean>(false)
  const [expanded, setExpanded] = useState<Key[]>(expand ? [expand] : [])

  const {
    utleveringList,
    showMottaker,
    submitDeleteUtlevering,
    submitEditUtlevering,
    errorModal,
    editable,
    onCloseModal,
  } = props

  const renewUtleveringDetails = async (utleveringId: string) => {
    setLoading(true)
    const utlevering = await getUtlevering(utleveringId)
    setSelectedUtlevering(utlevering)
    const alert = await getAlertForUtlevering(utleveringId)
    setHasAlert(alert.missingArt6)
    setLoading(false)
  }

  useEffect(() => {
    ;(async () => {
      if (expand) {
        renewUtleveringDetails(expand)
      }
    })()
  }, [expand])

  return (
    <Fragment>
      <Accordion>
        {utleveringList &&
          utleveringList
            .sort((a, b) => a.navn.localeCompare(b.navn))
            .map((utlevering: IUtlevering) => {
              return (
                <Accordion.Item
                  key={utlevering.id}
                  open={utlevering.id === expanded[0]}
                  onOpenChange={(expanded) => {
                    if (expanded) {
                      renewUtleveringDetails(utlevering.id)
                      setExpanded([utlevering.id])
                    } else {
                      setExpanded([])
                    }
                  }}
                >
                  <Accordion.Header>{utlevering.navn}</Accordion.Header>
                  <Accordion.Content>
                    {editable && (
                      <div className=' w-full flex justify-end mb-5'>
                        {selectedUtlevering &&
                          hasAlert &&
                          (user.isSuperUser() || user.isAdmin()) && (
                            <Button
                              kind={'outline'}
                              size='xsmall'
                              icon={
                                <span className='flex items-center leading-none'>
                                  <ExclamationmarkIcon aria-hidden className='block' />
                                </span>
                              }
                              marginRight
                              tooltip={
                                hasAlert
                                  ? 'Varsler: Behandlingsgrunnlag for artikkel 6 mangler'
                                  : 'Varsler: Nei'
                              }
                              onClick={() =>
                                navigate(`/alert/events/utlevering/${selectedUtlevering.id}`)
                              }
                            >
                              Varsler
                            </Button>
                          )}
                        {user.isLoggedIn() && (
                          <>
                            <Button
                              kind={'outline'}
                              size='xsmall'
                              icon={
                                <span className='flex items-center leading-none'>
                                  <DocPencilIcon aria-hidden className='block' />
                                </span>
                              }
                              onClick={() => setShowEditModal(true)}
                              marginRight
                            >
                              Redigér
                            </Button>

                            <Button
                              kind={'outline'}
                              size='xsmall'
                              icon={
                                <span className='flex items-center leading-none'>
                                  <TrashIcon aria-hidden className='block' />
                                </span>
                              }
                              onClick={() => setShowDeleteModal(true)}
                            >
                              Slett
                            </Button>
                          </>
                        )}
                      </div>
                    )}

                    {isLoading && (
                      <div className='p-2.5'>
                        <div className='flex w-full justify-center'>
                          <Loader size='3xlarge' />
                        </div>
                      </div>
                    )}

                    {!isLoading && (
                      <div className='outline-solid outline-4 outline-[#E2E2E2]'>
                        <div className='p-6'>
                          <div className='w-full'>
                            {showMottaker && (
                              <DataText
                                label='Mottaker'
                                text={selectedUtlevering?.mottaker.shortName}
                              />
                            )}
                            <DataText label='Navn på utlevering' text={selectedUtlevering?.navn} />
                            <DataText label='Formål' text={selectedUtlevering?.formal} />
                            <DataText
                              label='Ytterligere beskrivelse'
                              text={selectedUtlevering?.ytterligereBeskrivelse}
                            />

                            <DataText label='Relaterte behandlinger'>
                              <div className='mt-2'>
                                {LinkListBehandling(
                                  selectedUtlevering?.behandlinger
                                    ? selectedUtlevering?.behandlinger
                                    : []
                                )}
                              </div>
                            </DataText>

                            <DataText label='Opplysningstyper'>
                              {LinkListInformationType(
                                selectedUtlevering?.opplysningstyper
                                  ? selectedUtlevering?.opplysningstyper.map(
                                      (informationType: IInformationTypeShort) => informationType
                                    )
                                  : []
                              )}
                            </DataText>

                            <DataText label='Dokument'>
                              {selectedUtlevering?.dokumentId && (
                                <Link
                                  href={`/document/${selectedUtlevering?.dokumentId}`}
                                  target='_blank'
                                  rel='noopener noreferrer'
                                >
                                  {selectedUtlevering?.dokument?.name}
                                </Link>
                              )}
                              {!selectedUtlevering?.dokumentId && 'Ikke angitt'}
                            </DataText>

                            {selectedUtlevering?.behandlingsgrunnlag.length ? (
                              <DataText label='Behandlingsgrunnlag for hele behandlingen' text={''}>
                                {selectedUtlevering.behandlingsgrunnlag
                                  .sort((a: ILegalBasis, b: ILegalBasis) =>
                                    codelistUtils
                                      .getShortname(EListName.GDPR_ARTICLE, a.gdpr.code)
                                      .localeCompare(
                                        codelistUtils.getShortname(
                                          EListName.GDPR_ARTICLE,
                                          b.gdpr.code
                                        )
                                      )
                                  )
                                  .map((legalBasis, index) => (
                                    <div key={index}>
                                      <LegalBasisView
                                        legalBasis={legalBasis}
                                        codelistUtils={codelistUtils}
                                      />
                                    </div>
                                  ))}
                              </DataText>
                            ) : (
                              <>
                                <DataText
                                  label='Behandlingsgrunnlag for hele behandlingen'
                                  text='Ikke angitt'
                                />
                              </>
                            )}
                          </div>
                          {selectedUtlevering && showUtenforEuEos(selectedUtlevering?.utenforEuEos)}

                          <div>
                            <DataText
                              label='Hjemmel for unntak fra taushetsplikt er vurdert'
                              text={
                                utlevering.unntakTaushetspliktVurdert !== null
                                  ? utlevering.unntakTaushetspliktVurdert
                                    ? 'Ja'
                                    : 'Nei'
                                  : 'Ikke angitt'
                              }
                            />

                            {utlevering.unntakTaushetspliktVurdert !== null && (
                              <DataText
                                label={
                                  utlevering.unntakTaushetspliktVurdert
                                    ? 'Hjemmel for unntak fra taushetsplikt, og ev. referanse til vurderingen'
                                    : 'Begrunnelse for at hjemmel for unntak for taushetsplikt ikke er vurdert'
                                }
                                text=''
                              >
                                {shortenLinksInText(
                                  utlevering.unntakTaushetspliktBeskrivelse
                                    ? utlevering.unntakTaushetspliktBeskrivelse
                                    : 'Ikke angitt'
                                )}
                              </DataText>
                            )}
                          </div>

                          <div>
                            <DataText label='Avdeling'>
                              {utlevering.nomAvdelingNavn && (
                                <DotTags
                                  items={[utlevering.nomAvdelingNavn]}
                                  commaSeparator
                                  codelistUtils={codelistUtils}
                                  linkCodelist
                                  list={EListName.DEPARTMENT}
                                  customId={utlevering.nomAvdelingId}
                                />
                              )}
                              {!utlevering.nomAvdelingNavn && 'Ikke angitt'}
                            </DataText>

                            <DataText label='Team'>
                              {utlevering.team?.length ? (
                                <TeamList teamIds={utlevering.team} variant='list' />
                              ) : (
                                'Ikke angitt'
                              )}
                            </DataText>
                          </div>
                        </div>
                        <div className='flex justify-end mb-4 mr-4'>
                          <BodyShort size='small'>
                            {selectedUtlevering && (
                              <i>
                                {`Sist endret av ${selectedUtlevering?.changeStamp?.lastModifiedBy} ,
                              ${lastModifiedDate(selectedUtlevering?.changeStamp?.lastModifiedDate)}`}
                              </i>
                            )}
                          </BodyShort>
                        </div>
                      </div>
                    )}
                  </Accordion.Content>
                </Accordion.Item>
              )
            })}
      </Accordion>
      {editable && showEditModal && selectedUtlevering && (
        <ModalThirdParty
          title='Rediger utlevering'
          isOpen={showEditModal}
          initialValues={convertUtleveringToFormValues(selectedUtlevering)}
          submit={async (values) => {
            if (submitEditUtlevering && (await submitEditUtlevering(values))) {
              renewUtleveringDetails(selectedUtlevering?.id)
              setShowEditModal(false)
            } else {
              setShowEditModal(true)
            }
          }}
          onClose={() => {
            if (onCloseModal) {
              onCloseModal()
            }
            setShowEditModal(false)
          }}
          errorOnCreate={errorModal}
          disableMottakerField={true}
        />
      )}
      {showDeleteModal && (
        <Modal
          onClose={() => setShowDeleteModal(false)}
          open={showDeleteModal}
          header={{ heading: 'Bekreft sletting' }}
        >
          <Modal.Body>
            <BodyLong size='small'>
              Bekreft sletting av utlevering {selectedUtlevering?.navn}
            </BodyLong>
          </Modal.Body>

          <Modal.Footer>
            <div className='flex justify-end'>
              <div className='self-end'>{errorModal && <p>{errorModal}</p>}</div>
              <Button
                kind='secondary'
                onClick={() => {
                  setShowDeleteModal(false)
                }}
                marginLeft
                marginRight
              >
                Avbryt
              </Button>
              <Button
                onClick={() => {
                  if (selectedUtlevering && submitDeleteUtlevering) {
                    submitDeleteUtlevering(selectedUtlevering).then((response: boolean) => {
                      if (response) {
                        setShowDeleteModal(false)
                      } else {
                        setShowDeleteModal(true)
                      }
                    })
                  }
                }}
              >
                Slett
              </Button>
            </div>
          </Modal.Footer>
        </Modal>
      )}
    </Fragment>
  )
}

export default AccordionUtlevering
