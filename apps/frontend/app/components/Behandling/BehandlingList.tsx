'use client'

import { Heading, Loader } from '@navikt/ds-react'
import { useRouter } from 'next/navigation'
import { useContext, useEffect, useRef, useState } from 'react'
import { EListName, ICode } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import {
  genBehandlingPath,
  handleAddDocument,
  handleCreatePolicy,
  handleDeleteAllPolicies,
  handleDeleteBehandling,
  handleDeletePolicy,
  handleEditBehandling,
  handleEditPolicy,
  sortBehandling,
} from '@/util/behandlingUtils'
import { useLocation, useNavigate } from '@/util/router'
import { getBehandlingerUtenAvdeling } from '../../api/BehandlingApi'
import {
  convertBehandlingToFormValues,
  convertUtleveringToFormValues,
  createBehandling,
  getBehandling,
  getBehandlingerFor,
  getCodelistUsage,
  updateUtlevering,
} from '../../api/GetAllApi'
import { getAvdelingByNomId } from '../../api/NomApi'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  IAddDocumentToBehandlingFormValues,
  IBehandling,
  IBehandlingFormValues,
  IBehandlingShort,
  IPageResponse,
  IPolicy,
  IPolicyFormValues,
} from '../../constants'
import { env } from '../../util/env'
import { ESection } from '../mainPages/BehandlingPage'
import AccordionBehandling from './Accordion/AccordionBehandling'
import ModalBehandling from './Accordion/ModalBehandling'
import BehandlingPageButtonGroup from './common/behandlingPageButtonGroup'
import SavedAlertMovedBehandling from './common/savedAlertMovedBehandling'

type TBehandlingListProps = {
  section: ESection
  filter?: EBehandlingsStatus
  seksjonFilter?: string
  behandlingId?: string
  titleOverride?: string
  hideTitle?: boolean
  code: string
  listName?: EListName
  isEditable: boolean
  getCount?: (i: number) => void
}

const BehandlingList = ({
  code,
  listName,
  filter,
  seksjonFilter,
  behandlingId,
  section,
  titleOverride,
  hideTitle,
  isEditable,
  getCount,
}: TBehandlingListProps) => {
  const navigate = useNavigate()
  const router = useRouter()
  const { utils: codelistUtils, lists } = useContext(CodelistContext)

  const [behandlingList, setBehandlingList] = useState<IBehandlingShort[]>([])
  const [fullBehandlingList, setFullBehandlingList] = useState<IBehandlingShort[]>([])
  const [currentBehandling, setCurrentBehandling] = useState<IBehandling | undefined>()
  const [showCreateBehandlingModal, setShowCreateBehandlingModal] = useState(false)
  const [createBehandlingModalKey, setCreateBehandlingModalKey] = useState(0)
  const [errorBehandlingModal, setErrorBehandlingModal] = useState<string>('')
  const [errorPolicyModal, setErrorPolicyModal] = useState<string | null>(null)
  const [errorDocumentModal, setErrorDocumentModal] = useState<string | null>(null)
  const [isLoadingBehandlingList, setIsLoadingBehandlingList] = useState(true)
  const [isLoadingBehandling, setIsLoadingBehandling] = useState(true)
  const current_location = useLocation()
  const [codelistLoading, setCodelistLoading] = useState(true)
  const [exportHref, setExportHref] = useState<string>('')
  const [nomAvdelingName, setNomAvdelingName] = useState<string>('')
  const [movedBehandlingLink, setMovedBehandlingLink] = useState<string>('')
  const [movedBehandlingNavn, setMovedBehandlingNavn] = useState<string>('')
  const movedBehandlingAlertRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!movedBehandlingLink) return

    const frameId = window.requestAnimationFrame(() => {
      movedBehandlingAlertRef.current?.focus({ preventScroll: true })
      movedBehandlingAlertRef.current?.scrollIntoView({ block: 'start' })
    })

    return () => window.cancelAnimationFrame(frameId)
  }, [movedBehandlingLink])

  const getBehandlingList = async (): Promise<void> => {
    try {
      let list: IBehandlingShort[]

      if (current_location.pathname.includes('team')) {
        const response: IPageResponse<IBehandling> = await getBehandlingerFor({ team: code })
        if (response.content) {
          list = response.content as IBehandlingShort[]
        } else {
          list = []
        }
      } else if (current_location.pathname.includes('seksjon')) {
        const response: IPageResponse<IBehandling> = await getBehandlingerFor({ seksjonId: code })
        if (response.content) {
          list = response.content as IBehandlingShort[]
        } else {
          list = []
        }
      } else if (section === ESection.department && !code) {
        const response = await getBehandlingerUtenAvdeling()
        list = response.content ?? []
      } else {
        list = (await getCodelistUsage(listName as EListName, code)).processes
      }
      const filtered = sortBehandling(list).filter(
        (behandling: IBehandlingShort) =>
          (!filter || behandling.status === filter) &&
          behandling.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET
      )
      setFullBehandlingList(filtered)
    } catch (error: any) {
      console.debug(error)
    }
  }

  const navCode = section === ESection.department && !code ? 'Ingen avdeling' : code

  const handleChangePanel: (behandling?: Partial<IBehandling>) => void = (
    behandling?: Partial<IBehandling>
  ) => {
    if (behandling?.id !== currentBehandling?.id) {
      navigate(genBehandlingPath(section, navCode, behandling, filter), { scroll: false })
    }
    // reuse method to reload a process
    else if (behandling?.id) {
      getBehandlingById(behandling.id).catch(setErrorBehandlingModal)
      navigate(genBehandlingPath(section, navCode, behandling, filter), { scroll: false })
    }
  }

  const getBehandlingById = async (id: string) => {
    try {
      setIsLoadingBehandling(true)
      setCurrentBehandling(await getBehandling(id))
    } catch (error: any) {
      console.debug(error)
    }
    setIsLoadingBehandling(false)
  }

  const handleCreateBehandling = async (behandling: IBehandlingFormValues): Promise<void> => {
    if (!behandling) return
    try {
      const newBehandling = await createBehandling(behandling)
      setBehandlingList(sortBehandling([...behandlingList, newBehandling]))
      setErrorBehandlingModal('')
      setShowCreateBehandlingModal(false)
      setCurrentBehandling(newBehandling)
      // todo uh multipurpose url....
      navigate(
        genBehandlingPath(
          ESection.purpose,
          newBehandling.behandlingsaktivitet[0].code,
          newBehandling,
          undefined,
          true
        )
      )
      behandling.disclosures.forEach((d) => {
        updateUtlevering(
          convertUtleveringToFormValues({
            ...d,
            behandlingIder: [...d.behandlingIder, newBehandling.id ? newBehandling.id : ''],
          })
        )
      })
    } catch (error: any) {
      if (error.response.data.message && error.response.data.message.includes('already exists')) {
        setErrorBehandlingModal('Behandlingen eksisterer allerede.')
        return
      }
      setErrorBehandlingModal(error.response.data.message)
    }
  }

  useEffect(() => getCount && getCount(behandlingList.length), [behandlingList.length])

  useEffect(() => {
    ;(async () => {
      setBehandlingList(
        fullBehandlingList.filter(
          (behandling: IBehandlingShort) =>
            !seksjonFilter ||
            (seksjonFilter === '__INGEN_SEKSJON__'
              ? behandling.organisering.seksjoner.length === 0
              : behandling.organisering.seksjoner.some((s) => s.nomSeksjonId === seksjonFilter))
        )
      )
    })()
  }, [seksjonFilter, fullBehandlingList])

  useEffect(() => {
    ;(async () => {
      if (section === ESection.department && code) {
        await getAvdelingByNomId(code).then((response) => setNomAvdelingName(response.navn))
      }
    })()
  }, [section])

  useEffect(() => {
    ;(async () => {
      if (behandlingId) {
        await getBehandlingById(behandlingId)
      }
    })()
  }, [behandlingId])

  useEffect(() => {
    if (
      behandlingId &&
      currentBehandling?.id === behandlingId &&
      !isLoadingBehandling &&
      section === ESection.purpose &&
      !currentBehandling.behandlingsaktivitet.some((purpose) => purpose.code === code)
    ) {
      router.replace(`/behandling/${behandlingId}`)
    }
  }, [behandlingId, currentBehandling, isLoadingBehandling, section, code, router])

  useEffect(() => {
    ;(async () => {
      if (lists.codelist) {
        setCodelistLoading(!codelistUtils.isLoaded())
      }
    })()
  }, [lists])

  useEffect(() => {
    ;(async () => {
      setIsLoadingBehandlingList(true)
      await getBehandlingList()
      setIsLoadingBehandlingList(false)
      const pathName: string = current_location.pathname.split('/')[1]
      if (pathName === 'seksjon') {
        setExportHref(`${env.pollyBaseUrl}/export/behandling?seksjonId=${code}`)
      } else if (pathName === 'team') {
        setExportHref(`${env.pollyBaseUrl}/export/behandling?team=${code}`)
      }
    })()
  }, [code, filter])

  return (
    <>
      {movedBehandlingLink !== '' && (
        <SavedAlertMovedBehandling
          ref={movedBehandlingAlertRef}
          movedBehandlingLink={movedBehandlingLink}
          setMovedBehandlingLink={setMovedBehandlingLink}
          movedBehandlingNavn={movedBehandlingNavn}
          setMovedBehandlingNavn={setMovedBehandlingNavn}
        />
      )}

      <div className='flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
        <div className='min-w-0 sm:mr-auto'>
          {!hideTitle && (
            <Heading size='small' level='2'>
              {titleOverride || 'Behandlinger'} ({behandlingList.length})
            </Heading>
          )}
        </div>

        <BehandlingPageButtonGroup
          isEditable={isEditable}
          exportHref={exportHref}
          setErrorBehandlingModal={setErrorBehandlingModal}
          setCreateBehandlingModalKey={setCreateBehandlingModalKey}
          setShowCreateBehandlingModal={setShowCreateBehandlingModal}
          forUnderordnetBehandling={false}
          filter={filter}
        />
      </div>
      {isLoadingBehandlingList && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}
      {!isLoadingBehandlingList && (
        <AccordionBehandling
          codelistUtils={codelistUtils}
          isLoading={isLoadingBehandling}
          behandlingList={behandlingList}
          setBehandlingList={setBehandlingList}
          currentBehandling={currentBehandling}
          onUnderordnetBehandlingerChange={(underordnetBehandlinger) =>
            setCurrentBehandling(
              (behandling) => behandling && { ...behandling, underordnetBehandlinger }
            )
          }
          onChangeBehandling={(id) => handleChangePanel({ id })}
          submitDeleteBehandling={(behandlingTodelete) =>
            handleDeleteBehandling(
              behandlingTodelete,
              behandlingList,
              setBehandlingList,
              setErrorBehandlingModal
            )
          }
          submitEditBehandling={(behandling: IBehandlingFormValues) =>
            handleEditBehandling(
              behandling,
              currentBehandling,
              setCurrentBehandling,
              behandlingList,
              setBehandlingList,
              getBehandlingById,
              setErrorBehandlingModal,
              code,
              setMovedBehandlingLink,
              setMovedBehandlingNavn
            )
          }
          submitCreatePolicy={(behandling: IPolicyFormValues) =>
            handleCreatePolicy(
              behandling,
              currentBehandling,
              getBehandlingById,
              setErrorPolicyModal
            )
          }
          submitEditPolicy={(values: IPolicyFormValues) =>
            handleEditPolicy(
              values,
              currentBehandling,
              setCurrentBehandling,
              setErrorPolicyModal,
              getBehandlingById
            )
          }
          submitDeletePolicy={(values: IPolicy) =>
            handleDeletePolicy(values, currentBehandling, setCurrentBehandling, setErrorPolicyModal)
          }
          submitDeleteAllPolicy={(processId: string) => // TODO: behandlingId
            // TODO: behandlingId
            handleDeleteAllPolicies(
              processId,
              currentBehandling,
              setCurrentBehandling,
              setErrorPolicyModal
            )
          }
          submitAddDocument={(document: IAddDocumentToBehandlingFormValues) =>
            handleAddDocument(document, getBehandlingById, setErrorDocumentModal)
          }
          errorBehandlingModal={errorBehandlingModal}
          errorPolicyModal={errorPolicyModal}
          errorDocumentModal={errorDocumentModal}
          forUnderordnetBehandlinger={false}
        />
      )}
      {!codelistLoading && showCreateBehandlingModal && (
        <ModalBehandling
          key={createBehandlingModalKey}
          codelistUtils={codelistUtils}
          title='Opprett ny behandling'
          onClose={() => {
            setErrorBehandlingModal('')
            setShowCreateBehandlingModal(false)
          }}
          isOpen={showCreateBehandlingModal}
          submit={(values: IBehandlingFormValues) => handleCreateBehandling(values)}
          errorOnCreate={errorBehandlingModal}
          isEdit={false}
          initialValues={convertBehandlingToFormValues({
            behandlingsaktivitet:
              section === ESection.purpose
                ? [codelistUtils.getCode(EListName.PURPOSE, code) as ICode]
                : [],
            organisering: {
              department:
                section === ESection.department
                  ? codelistUtils.getCode(EListName.DEPARTMENT, code)
                  : undefined,
              nomAvdelingId: section === ESection.department ? code : undefined,
              nomAvdelingNavn: nomAvdelingName,
              seksjoner: [],
              fylker: [],
              navKontorer: [],
              linja:
                section === ESection.subdepartment
                  ? [codelistUtils.getCode(EListName.SUB_DEPARTMENT, code) as ICode]
                  : [],
              system:
                section === ESection.system
                  ? [codelistUtils.getCode(EListName.SYSTEM, code) as ICode]
                  : [],
              team: section === ESection.team ? [code] : [],
              avsender:
                section === ESection.system
                  ? [codelistUtils.getCode(EListName.SYSTEM, code) as ICode]
                  : [],
            },
          })}
        />
      )}
    </>
  )
}

export default BehandlingList
