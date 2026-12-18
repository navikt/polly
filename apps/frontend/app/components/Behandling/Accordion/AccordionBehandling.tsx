'use client'

import {
  ExclamationmarkIcon,
  ExclamationmarkTriangleIcon,
  GavelIcon,
  InformationSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@navikt/aksel-icons'
import {
  Accordion,
  BodyShort,
  InfoCard,
  InlineMessage,
  Link,
  List,
  Loader,
  Modal,
  Tabs,
} from '@navikt/ds-react'
import { useParams, useSearchParams } from 'next/navigation'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { TPathParams } from '@/components/mainPages/BehandlingPage'
import { ICode } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { checkForAvvikKeys, getMissingPolicies, getPolicyAvvik } from '@/util/behandlingUtils'
import { TNavigateFunction, useNavigate } from '@/util/router'
import {
  convertBehandlingToFormValues,
  getResourceById,
  getUtleveringerByBehandlingId,
} from '../../../api/GetAllApi'
import {
  EBehandlingsNivaa,
  ELegalBasesUse,
  IAddDocumentToBehandlingFormValues,
  IBehandling,
  IBehandlingFormValues,
  IBehandlingShort,
  IPolicy,
  IPolicyFormValues,
  IUtlevering,
} from '../../../constants'
import { lastModifiedDate } from '../../../util/date-formatter'
import { RequestRevisionForm } from '../../admin/revision/RequestRevisionForm'
import Button from '../../common/Button/CustomButton'
import AvvikTag from '../common/AvvikTag'
import UnderordnetBehandlingList from '../underordnetBehandling/underornetBehandlingList'
import AccordionTitle from './AccordionTitle'
import { AddBatchInformationTypesModal } from './AddBatchInformationTypesModal'
import { AddDocumentModal } from './AddDocumentModal'
import { BehandlingButtonGroup } from './BehandlingButtonGroup'
import { BehandlingCreatedModal } from './BehandlingCreatedModal'
import BehandlingData from './BehandlingData'
import DeleteAllPolicyModal from './DeleteAllPolicyModal'
import { DeleteBehandlingModal } from './DeleteBehandlingModal'
import ModalBehandling from './ModalBehandling'
import ModalPolicy from './ModalPolicy'
import TablePolicy from './TablePolicy'

type TAccordionBehandlingProps = {
  codelistUtils: ICodelistProps
  isLoading: boolean
  behandlingList: IBehandlingShort[]
  currentBehandling?: IBehandling
  errorBehandlingModal: any | null
  errorPolicyModal: string | null
  errorDocumentModal: string | null
  setBehandlingList: (behandlinger: IBehandlingShort[]) => void
  onChangeBehandling: (behandlingId?: string) => void
  submitDeleteBehandling: (behandling: IBehandling) => Promise<boolean>
  submitEditBehandling: (behandling: IBehandlingFormValues) => Promise<boolean>
  submitCreatePolicy: (policy: IPolicyFormValues) => Promise<boolean>
  submitEditPolicy: (policy: IPolicyFormValues) => Promise<boolean>
  submitDeletePolicy: (policy: IPolicy) => Promise<boolean>
  submitDeleteAllPolicy: (behandlingId: string) => Promise<boolean>
  submitAddDocument: (document: IAddDocumentToBehandlingFormValues) => Promise<boolean>
  forUnderordnetBehandlinger: boolean
  overordnetBehandling?: IBehandling
  overordnetBehandlingUtleveringer?: IUtlevering[]
  onUnderordnetBehandlingerChange?: (underordnetBehandlinger: IBehandlingShort[]) => void
}

const AccordionBehandling = (props: TAccordionBehandlingProps) => {
  const {
    codelistUtils,
    isLoading,
    currentBehandling,
    onChangeBehandling,
    submitDeleteBehandling,
    submitEditBehandling,
    submitCreatePolicy,
    submitEditPolicy,
    errorBehandlingModal,
    errorPolicyModal,
    submitDeletePolicy,
    submitDeleteAllPolicy,
    behandlingList,
    setBehandlingList,
    submitAddDocument,
    errorDocumentModal,
    forUnderordnetBehandlinger,
    overordnetBehandling,
    overordnetBehandlingUtleveringer,
    onUnderordnetBehandlingerChange,
  } = props
  const history: TNavigateFunction = useNavigate()
  const user: IUserContext = useContext(UserContext)

  const [showEditBehandlingModal, setShowEditBehandlingModal] = useState(false)
  const [showCreatePolicyModal, setShowCreatePolicyModal] = useState(false)
  const [showAddBatchInfoTypesModal, setShowAddBatchInfoTypesModal] = useState(false)
  const [addDefaultDocument, setAddDefaultDocument] = useState(false)
  const [showAddDocumentModal, setShowAddDocumentModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showRevisionModal, setShowRevisionModal] = useState(false)
  const [revisionModalKey, setRevisionModalKey] = useState(0)
  const [showDeleteAllPolicyModal, setShowDeleteAllPolicyModal] = useState(false)
  const [disclosures, setDisclosures] = useState<IUtlevering[]>([]) // TODO: utleveringer
  const purposeRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLButtonElement>(null)
  const scrollToPolicyTable = useRef(false)
  const informationTypeRef = useRef<HTMLDivElement>(null)
  const [selectedTab, setSelectedTab] = useState<string>()
  const [selectedTabBehandlingId, setSelectedTabBehandlingId] = useState<string>()
  const [editPoliciesRequest, setEditPoliciesRequest] = useState(0)

  const params: Readonly<Partial<TPathParams>> = useParams<TPathParams>()
  const searchParams = useSearchParams()
  const underordnetBehandlingId = searchParams.get('underordnetBehandlingId')
  const selectedBehandlingId = forUnderordnetBehandlinger
    ? underordnetBehandlingId
    : params.behandlingId
  const previousUnderordnetBehandlingId = useRef(underordnetBehandlingId)

  if (currentBehandling && currentBehandling.id !== selectedTabBehandlingId) {
    setSelectedTabBehandlingId(currentBehandling.id)
    setSelectedTab(
      !forUnderordnetBehandlinger &&
        underordnetBehandlingId &&
        currentBehandling.behandlingsNivaa === EBehandlingsNivaa.OVERORDNET
        ? 'underordnet'
        : 'opplysninger'
    )
  }
  const avvikKeys = useMemo(() => {
    if (forUnderordnetBehandlinger && overordnetBehandling && currentBehandling) {
      return checkForAvvikKeys(overordnetBehandling, currentBehandling)
    }
    return []
  }, [forUnderordnetBehandlinger, overordnetBehandling, currentBehandling])
  const avvikPolicyIds = useMemo(() => {
    if (forUnderordnetBehandlinger && overordnetBehandling && currentBehandling) {
      return getPolicyAvvik(overordnetBehandling.policies, currentBehandling.policies).map(
        (policy) => policy.id
      )
    }
    return []
  }, [forUnderordnetBehandlinger, overordnetBehandling, currentBehandling])
  const policyNotInUnderordnet = useMemo(() => {
    if (forUnderordnetBehandlinger && overordnetBehandling && currentBehandling) {
      return getMissingPolicies(overordnetBehandling.policies, currentBehandling.policies)
    }
    return []
  }, [forUnderordnetBehandlinger, overordnetBehandling, currentBehandling])

  useEffect(() => {
    if (forUnderordnetBehandlinger || !headerRef.current || !purposeRef.current) return

    const header = headerRef.current
    const item = purposeRef.current
    const updateHeaderHeight = () => {
      item.style.setProperty(
        '--polly-process-header-height',
        `${header.getBoundingClientRect().height}px`
      )
    }

    updateHeaderHeight()
    const observer = new ResizeObserver(updateHeaderHeight)
    observer.observe(header)

    return () => observer.disconnect()
  }, [forUnderordnetBehandlinger, params.behandlingId, behandlingList])

  const hasAccess = (): boolean => user.canWrite()

  const scrollToInformationType = () => {
    if (!informationTypeRef.current) return

    const stickyHeaderBottom = headerRef.current
      ? (parseFloat(window.getComputedStyle(headerRef.current).top) || 0) +
        headerRef.current.getBoundingClientRect().height
      : 0
    window.scrollTo({
      top:
        window.scrollY +
        informationTypeRef.current.getBoundingClientRect().top -
        stickyHeaderBottom -
        16,
      behavior: 'smooth',
    })
  }

  const today: string = new Date().toISOString().split('T')[0]

  const renderCreatePolicyButton = () => (
    <Button
      tooltip='Legg til én informasjonstype'
      size='xsmall'
      kind='tertiary'
      onClick={() => setShowCreatePolicyModal(true)}
      startEnhancer={
        <div className='flex justify-center mr-1'>
          <PlusIcon aria-hidden />
        </div>
      }
    >
      Opplysningstype
    </Button>
  )

  const renderDeleteAllPolicyButton = () => (
    <Button
      tooltip='Slett alle opplysningstype'
      size='xsmall'
      kind='tertiary'
      onClick={() => setShowDeleteAllPolicyModal(true)}
      startEnhancer={
        <div className='flex items-center justify-center mr-1 leading-none'>
          <TrashIcon aria-hidden className='block' />
        </div>
      }
    >
      Tøm tabellen
    </Button>
  )

  const renderAddDocumentButton = () => (
    <Button
      tooltip='Legg til en samling av opplysningstyper'
      size='xsmall'
      kind='tertiary'
      onClick={() => setShowAddDocumentModal(true)}
      startEnhancer={
        <div className='flex justify-center mr-1'>
          <PlusIcon aria-hidden />
        </div>
      }
    >
      Dokument
    </Button>
  )

  useEffect(() => {
    ;(async () => {
      if (forUnderordnetBehandlinger) {
        if (
          searchParams.get('underordnetBehandlingId') !== null &&
          searchParams.get('underordnetBehandlingId') !== ''
        ) {
          const underordnetBehandlingId = searchParams.get('underordnetBehandlingId') || ''
          setDisclosures(await getUtleveringerByBehandlingId(underordnetBehandlingId))
        }
      } else {
        if (params.behandlingId) {
          setDisclosures(await getUtleveringerByBehandlingId(params.behandlingId))
        }
      }
    })()
  }, [params.behandlingId, searchParams])

  useEffect(() => {
    const closedUnderordnetBehandling =
      !!previousUnderordnetBehandlingId.current && !underordnetBehandlingId
    previousUnderordnetBehandlingId.current = underordnetBehandlingId

    if (closedUnderordnetBehandling) return
    if (!forUnderordnetBehandlinger && underordnetBehandlingId) return

    if (selectedBehandlingId && currentBehandling?.id === selectedBehandlingId && !isLoading) {
      const timeoutId = window.setTimeout(() => {
        const MainSearchHeaderEl = document.querySelector(
          '.polly-white-internalheader'
        ) as HTMLElement | null
        const headerOffset = MainSearchHeaderEl?.offsetHeight ?? 0
        const parentHeaderOffset =
          forUnderordnetBehandlinger && headerRef.current
            ? parseFloat(window.getComputedStyle(headerRef.current).top) || 0
            : 0
        const accordionOffset = forUnderordnetBehandlinger ? parentHeaderOffset : headerOffset + 16
        if (scrollToPolicyTable.current && informationTypeRef.current) {
          scrollToPolicyTable.current = false
          scrollToInformationType()
        } else if (purposeRef.current) {
          window.scrollTo({
            top: window.scrollY + purposeRef.current.getBoundingClientRect().top - accordionOffset,
          })
        }
      }, 300)

      return () => window.clearTimeout(timeoutId)
    }
  }, [
    currentBehandling?.id,
    isLoading,
    selectedBehandlingId,
    forUnderordnetBehandlinger,
    underordnetBehandlingId,
  ])

  useEffect(() => {
    if (editPoliciesRequest > 0) {
      scrollToInformationType()
    }
  }, [editPoliciesRequest])

  useEffect(() => {
    ;(async () => {
      if (currentBehandling) {
        const userIdent: string = currentBehandling.changeStamp.lastModifiedBy.split(' ')[0]
        await getResourceById(userIdent).catch(() =>
          console.debug('Unable to get email for user that last modified')
        )
      }
    })()
  }, [currentBehandling])

  const closeRevision = (): void => {
    setShowRevisionModal(false)
    onChangeBehandling(currentBehandling?.id)
  }

  return (
    <div className='mt-3'>
      <Accordion>
        {behandlingList &&
          behandlingList
            .sort((a, b) => {
              if (today < a.gyldigTil && today > b.gyldigTil) return -1
              else if (today > a.gyldigTil && today < b.gyldigTil) return 1

              const aname = a.behandlingsaktivitet[0].shortName + ': ' + a.navn.trim()
              const bname = b.behandlingsaktivitet[0].shortName + ': ' + b.navn.trim()

              return aname.localeCompare(bname)
            })
            .map((behandling: IBehandlingShort) => {
              let expanded = params.behandlingId === behandling.id

              if (forUnderordnetBehandlinger) {
                expanded = searchParams.get('underordnetBehandlingId') === behandling.id
              }

              return (
                <Accordion.Item
                  key={behandling.id}
                  ref={expanded ? purposeRef : undefined}
                  open={expanded}
                  onOpenChange={(open) => {
                    onChangeBehandling(open ? behandling.id : undefined)
                  }}
                  className='relative'
                >
                  <Accordion.Header
                    ref={expanded ? headerRef : undefined}
                    className={`sticky bg-(--ax-bg-raised) ${forUnderordnetBehandlinger ? 'z-10' : 'z-20'}`}
                    style={{
                      top: forUnderordnetBehandlinger
                        ? 'var(--polly-process-header-height, 0px)'
                        : 0,
                    }}
                  >
                    <AccordionTitle
                      codelistUtils={codelistUtils}
                      behandling={behandling}
                      expanded={expanded}
                      noChevron
                      forUnderordnetBehandlinger={forUnderordnetBehandlinger}
                      overordnetBehandling={overordnetBehandling}
                    />
                  </Accordion.Header>
                  <Accordion.Content className={expanded ? 'overflow-visible' : undefined}>
                    {expanded && isLoading && (
                      <div className='p-2.5'>
                        <div className='flex w-full justify-center'>
                          <Loader size='3xlarge' />
                        </div>
                      </div>
                    )}

                    {expanded && !isLoading && currentBehandling && (
                      <div>
                        <div className='px-6 pt-6'>
                          <BehandlingButtonGroup
                            behandling={behandling}
                            hasAccess={hasAccess()}
                            editBehandling={() => setShowEditBehandlingModal(true)}
                            deleteBehandling={() => setShowDeleteModal(true)}
                            editPolicies={() => {
                              setSelectedTab('opplysninger')
                              setEditPoliciesRequest((request) => request + 1)
                            }}
                          />
                          <BehandlingData
                            behandling={currentBehandling}
                            disclosures={disclosures}
                            codelistUtils={codelistUtils}
                            forUnderordnetBehandlinger={forUnderordnetBehandlinger}
                            overordnetBehandling={overordnetBehandling}
                            overordnetBehandlingUtleveringer={overordnetBehandlingUtleveringer}
                          />

                          <div>
                            <div className='flex justify-end'>
                              <span>
                                <i>{`Sist endret av ${currentBehandling.changeStamp.lastModifiedBy}, ${lastModifiedDate(currentBehandling.changeStamp?.lastModifiedDate)}`}</i>
                              </span>
                            </div>
                          </div>
                          <div className='flex flex-col sm:flex-row sm:justify-between mt-20 w-full gap-2'>
                            <div className='flex flex-wrap gap-2'>
                              {(user.isSuperUser() || user.isAdmin()) && (
                                <Button
                                  type='button'
                                  kind='tertiary'
                                  size='xsmall'
                                  icon={
                                    <span className='flex items-center leading-none'>
                                      <ExclamationmarkIcon aria-hidden className='block' />
                                    </span>
                                  }
                                  onClick={() =>
                                    history(`/alert/events/behandling/${behandling.id}`)
                                  }
                                >
                                  Varsler
                                </Button>
                              )}
                              {(user.isAdmin() || user.isSuperUser()) && (
                                <Button
                                  type='button'
                                  kind='tertiary'
                                  size='xsmall'
                                  icon={
                                    <span className='flex items-center leading-none'>
                                      <GavelIcon aria-hidden className='block' />
                                    </span>
                                  }
                                  onClick={() => {
                                    setRevisionModalKey((k) => k + 1)
                                    setShowRevisionModal(true)
                                  }}
                                >
                                  Ny revidering
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        <Tabs value={selectedTab} onChange={setSelectedTab} className='mt-5'>
                          <Tabs.List>
                            <Tabs.Tab
                              value='opplysninger'
                              label={
                                <span>
                                  {forUnderordnetBehandlinger &&
                                    !!overordnetBehandling &&
                                    avvikKeys.includes('policies') && (
                                      <AvvikTag marginRight marginTop />
                                    )}
                                  Opplysningstyper (
                                  {currentBehandling.brukerAlleOpplysningstyper &&
                                  currentBehandling.policies.length === 0
                                    ? '?'
                                    : currentBehandling.policies.length}
                                  )
                                </span>
                              }
                            />
                            {currentBehandling.behandlingsNivaa ===
                              EBehandlingsNivaa.OVERORDNET && (
                              <Tabs.Tab
                                value='underordnet'
                                label={`Underordnede behandlinger (${currentBehandling.underordnetBehandlinger?.length})`}
                              />
                            )}
                          </Tabs.List>
                          <Tabs.Panel value='opplysninger'>
                            {currentBehandling.behandlingsNivaa ===
                              EBehandlingsNivaa.UNDERORDNET && (
                              <InfoCard data-color='warning' className='mt-3'>
                                <InfoCard.Message
                                  icon={<ExclamationmarkTriangleIcon aria-hidden />}
                                >
                                  Dere må sjekke om opplysningstypene som er lagt til stemmer for
                                  deres behandling.
                                </InfoCard.Message>
                              </InfoCard>
                            )}

                            {currentBehandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
                              avvikKeys.includes('policies') && (
                                <InlineMessage status='info' className='my-5'>
                                  <strong>
                                    Opplysningstyper som ikke brukes i den overordnede behandlingen,
                                    eller som inneholder endringer i forhold til den overordnede
                                    behandlingen, markeres med &nbsp;
                                    <AvvikTag />
                                  </strong>
                                </InlineMessage>
                              )}
                            {hasAccess() && (
                              <div className='flex w-full mt-5 mb-3 justify-end'>
                                <div className='gap-2'>
                                  <div ref={informationTypeRef} />
                                  {renderAddDocumentButton()}
                                  {renderCreatePolicyButton()}
                                  {renderDeleteAllPolicyButton()}
                                </div>
                              </div>
                            )}
                            <TablePolicy
                              codelistUtils={codelistUtils}
                              behandling={currentBehandling}
                              hasAccess={hasAccess()}
                              errorPolicyModal={errorPolicyModal}
                              errorDeleteModal={errorPolicyModal}
                              submitEditPolicy={submitEditPolicy}
                              submitDeletePolicy={submitDeletePolicy}
                              avvikPolicyIds={avvikPolicyIds}
                            />

                            {currentBehandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
                              policyNotInUnderordnet.length !== 0 && (
                                <InfoCard data-color='meta-purple' className='mt-5'>
                                  <InfoCard.Header icon={<InformationSquareIcon aria-hidden />}>
                                    <InfoCard.Title>
                                      Følgende opplysningstyper brukes i den overordnede
                                      behandlingen, men ikke i denne, underordnede behandlingen.
                                    </InfoCard.Title>
                                  </InfoCard.Header>
                                  <InfoCard.Content>
                                    <List as='ul'>
                                      {policyNotInUnderordnet.map((policy) => (
                                        <List.Item key={policy.id}>
                                          <Link
                                            target='_blank'
                                            rel='noopener noreferrer'
                                            href={`/informationtype/${policy.informationType.id}`}
                                          >
                                            {policy.informationType.name} (åpner i en ny fane)
                                          </Link>
                                        </List.Item>
                                      ))}
                                    </List>
                                  </InfoCard.Content>
                                </InfoCard>
                              )}
                          </Tabs.Panel>
                          {currentBehandling.behandlingsNivaa === EBehandlingsNivaa.OVERORDNET && (
                            <Tabs.Panel value='underordnet'>
                              <UnderordnetBehandlingList
                                overordnetBehandling={currentBehandling}
                                overordnetBehandlingUtleveringer={disclosures}
                                codelistUtils={codelistUtils}
                                overordnetOgVanligBehandlingList={behandlingList}
                                setOverordnetOgVanligBehandlingList={setBehandlingList}
                                onUnderordnetBehandlingerChange={(underordnetBehandlinger) =>
                                  onUnderordnetBehandlingerChange?.(underordnetBehandlinger)
                                }
                              />
                            </Tabs.Panel>
                          )}
                        </Tabs>
                      </div>
                    )}
                  </Accordion.Content>
                </Accordion.Item>
              )
            })}
      </Accordion>
      {!behandlingList.length && <BodyShort className='m-4'>Ingen behandlinger</BodyShort>}

      {!!currentBehandling && (
        <>
          {showEditBehandlingModal && (
            <ModalBehandling
              codelistUtils={codelistUtils}
              key={currentBehandling.id}
              title='Redigér behandling'
              onClose={() => setShowEditBehandlingModal(false)}
              isOpen={showEditBehandlingModal}
              submit={async (values: IBehandlingFormValues) => {
                if (await submitEditBehandling(values)) {
                  setShowEditBehandlingModal(false)
                } else {
                  setShowEditBehandlingModal(true)
                }
              }}
              errorOnCreate={errorBehandlingModal}
              isEdit={true}
              initialValues={{
                ...convertBehandlingToFormValues(currentBehandling),
                disclosures,
              }}
              overordnetBehandling={overordnetBehandling}
              underordnetBehandling={currentBehandling}
              overordnetBehandlingUtleveringer={overordnetBehandlingUtleveringer}
              underordnetBehandlingUtleveringer={disclosures}
            />
          )}

          {showCreatePolicyModal && (
            <ModalPolicy
              title='Legg til opplysningstyper brukt i behandlingen'
              initialValues={{
                legalBasesOpen: false,
                informationType: undefined,
                legalBasesUse: ELegalBasesUse.INHERITED_FROM_PROCESS,
                process: currentBehandling,
                purposes: currentBehandling.behandlingsaktivitet.map(
                  (purpose: ICode) => purpose.code
                ),
                subjectCategories: [],
                legalBases: [],
                documentIds: [],
                otherPolicies: currentBehandling.policies,
              }}
              isEdit={false}
              onClose={() => setShowCreatePolicyModal(false)}
              isOpen={showCreatePolicyModal}
              submit={(values: IPolicyFormValues) => {
                scrollToPolicyTable.current = true
                return submitCreatePolicy(values)
                  .then((success) => {
                    if (!success) {
                      scrollToPolicyTable.current = false
                    }
                    return success
                  })
                  .catch((error: unknown) => {
                    scrollToPolicyTable.current = false
                    throw error
                  })
              }}
              addBatch={() => {
                setShowCreatePolicyModal(false)
                setShowAddBatchInfoTypesModal(true)
              }}
              errorOnCreate={errorPolicyModal}
              codelistUtils={codelistUtils}
            />
          )}

          <DeleteAllPolicyModal
            isOpen={showDeleteAllPolicyModal}
            submitDeleteAllPolicies={() => {
              submitDeleteAllPolicy(currentBehandling.id)
              setShowDeleteAllPolicyModal(false)
            }}
            onClose={() => {
              setShowDeleteAllPolicyModal(false)
            }}
          />

          <AddDocumentModal
            onClose={() => {
              setAddDefaultDocument(false)
              setShowAddDocumentModal(false)
            }}
            isOpen={showAddDocumentModal}
            submit={(formValues: IAddDocumentToBehandlingFormValues) =>
              submitAddDocument(formValues).then(() => setShowAddDocumentModal(false))
            }
            behandling={currentBehandling}
            addDefaultDocument={addDefaultDocument}
            error={errorDocumentModal}
          />

          <AddBatchInformationTypesModal
            onClose={() => setShowAddBatchInfoTypesModal(false)}
            isOpen={showAddBatchInfoTypesModal}
            submit={(formValues) =>
              submitAddDocument(formValues).then(() => setShowAddBatchInfoTypesModal(false))
            }
            codelistUtils={codelistUtils}
            behandling={currentBehandling}
            error={errorDocumentModal}
          />

          <DeleteBehandlingModal
            onClose={() => setShowDeleteModal(false)}
            isOpen={showDeleteModal}
            errorBehandlingModal={errorBehandlingModal}
            submitDeleteBehandling={submitDeleteBehandling}
            behandling={currentBehandling}
            disclosures={disclosures}
          />

          <BehandlingCreatedModal
            openAddPolicy={() => setShowCreatePolicyModal(true)}
            openAddDocument={() => {
              setAddDefaultDocument(true)
              setShowAddDocumentModal(true)
            }}
          />

          <Modal
            open={showRevisionModal}
            onClose={closeRevision}
            header={{ heading: 'Ny revidering' }}
          >
            <Modal.Body>
              <div className='w-150'>
                <RequestRevisionForm
                  key={revisionModalKey}
                  behandlingId={currentBehandling.id}
                  close={closeRevision}
                />
              </div>
            </Modal.Body>
          </Modal>
        </>
      )}
    </div>
  )
}

export default AccordionBehandling
