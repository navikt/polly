import { InformationSquareIcon } from '@navikt/aksel-icons'
import { InfoCard, Link, List, ReadMore } from '@navikt/ds-react'
import { useParams, useSearchParams } from 'next/navigation'
import { FunctionComponent, useEffect, useMemo, useRef, useState } from 'react'
import { convertBehandlingToFormValues, createBehandling, getBehandling } from '@/api/BehandlingApi'
import { convertPolicyToFormValues, createPolicies } from '@/api/PolicyApi'
import { convertUtleveringToFormValues, updateUtlevering } from '@/api/UtleveringApi'
import { ESection, TPathParams } from '@/components/mainPages/BehandlingPage'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  IAddDocumentToBehandlingFormValues,
  IBehandling,
  IBehandlingFormValues,
  IBehandlingShort,
  IPolicy,
  IPolicyFormValues,
  IUtlevering,
} from '@/constants'
import { EListName, ICode } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import {
  genUnderordnetBehandlingPath,
  handleAddDocument,
  handleCreatePolicy,
  handleDeleteAllPolicies,
  handleDeleteBehandling,
  handleDeletePolicy,
  handleEditBehandling,
  handleEditPolicy,
  sortBehandling,
} from '@/util/behandlingUtils'
import { env } from '@/util/env'
import { useLocation, useNavigate } from '@/util/router'
import AccordionBehandling from '../Accordion/AccordionBehandling'
import ModalBehandling from '../Accordion/ModalBehandling'
import BehandlingPageButtonGroup from '../common/behandlingPageButtonGroup'
import SavedAlertMovedBehandling from '../common/savedAlertMovedBehandling'

type TProps = {
  overordnetBehandling: IBehandling
  overordnetBehandlingUtleveringer: IUtlevering[]
  codelistUtils: ICodelistProps
  overordnetOgVanligBehandlingList: IBehandlingShort[]
  setOverordnetOgVanligBehandlingList: (value: IBehandlingShort[]) => void
  onUnderordnetBehandlingerChange: (underordnetBehandlinger: IBehandlingShort[]) => void
}

const UnderordnetBehandlingList: FunctionComponent<TProps> = ({
  overordnetBehandling,
  overordnetBehandlingUtleveringer,
  codelistUtils,
  overordnetOgVanligBehandlingList,
  setOverordnetOgVanligBehandlingList,
  onUnderordnetBehandlingerChange,
}) => {
  const navigate = useNavigate()
  const params = useParams<TPathParams>()
  const searchParams = useSearchParams()
  const current_location = useLocation()
  const { section, code } = params
  const underordnetfilter =
    (searchParams.get('underordnetfilter') as EBehandlingsStatus) || undefined
  const [currentUnderordnetBehandling, setCurrentUnderordnetBehandling] = useState<
    IBehandling | undefined
  >()
  const [isUnderordnetBehandlingLoading, setIsUnderordnetBehandlingLoading] =
    useState<boolean>(false)

  const [exportHref, setExportHref] = useState<string>('')
  const [errorBehandlingModal, setErrorBehandlingModal] = useState<string>('')
  const [errorDocumentModal, setErrorDocumentModal] = useState<string | null>(null)
  const [createBehandlingModalKey, setCreateBehandlingModalKey] = useState<number>(0)
  const [showCreateBehandlingModal, setShowCreateBehandlingModal] = useState<boolean>(false)
  const [errorPolicyModal, setErrorPolicyModal] = useState<string | null>(null)
  const navCode = section === ESection.department && !code ? 'Ingen avdeling' : code
  const underordnetBehandlingId = searchParams.get('underordnetBehandlingId')
  const [movedBehandlingLink, setMovedBehandlingLink] = useState<string>('')
  const [movedBehandlingNavn, setMovedBehandlingNavn] = useState<string>('')
  const movedBehandlingAlertRef = useRef<HTMLDivElement>(null)

  const allUnderordnetBehandlinger = useMemo(
    () => overordnetBehandling.underordnetBehandlinger ?? [],
    [overordnetBehandling.underordnetBehandlinger]
  )
  const underOrdnetBehandlinger = useMemo(
    () =>
      underordnetfilter
        ? allUnderordnetBehandlinger.filter((behandling) => behandling.status === underordnetfilter)
        : allUnderordnetBehandlinger,
    [underordnetfilter, allUnderordnetBehandlinger]
  )

  useEffect(() => {
    ;(async () => {
      const pathName: string = current_location.pathname.split('/')[1]
      if (pathName === 'seksjon') {
        setExportHref(`${env.pollyBaseUrl}/export/behandling?seksjonId=${code}`)
      } else if (pathName === 'team') {
        setExportHref(`${env.pollyBaseUrl}/export/behandling?team=${code}`)
      }
    })()
  }, [code, underordnetfilter])

  useEffect(() => {
    if (!movedBehandlingLink) return

    const frameId = window.requestAnimationFrame(() => {
      movedBehandlingAlertRef.current?.focus({ preventScroll: true })
      movedBehandlingAlertRef.current?.scrollIntoView({ block: 'start' })
    })

    return () => window.cancelAnimationFrame(frameId)
  }, [movedBehandlingLink])

  const getBehandlingById = async (id: string) => {
    try {
      setIsUnderordnetBehandlingLoading(true)
      setCurrentUnderordnetBehandling(await getBehandling(id))
    } catch (error: any) {
      console.debug(error)
    }
    setIsUnderordnetBehandlingLoading(false)
  }

  useEffect(() => {
    ;(async () => {
      if (underordnetBehandlingId && currentUnderordnetBehandling?.id !== underordnetBehandlingId) {
        await getBehandlingById(underordnetBehandlingId)
      }
    })()
  }, [underordnetBehandlingId, currentUnderordnetBehandling?.id])

  const handleChangePanel: (behandling?: Partial<IBehandling>) => void = (
    behandling?: Partial<IBehandling>
  ) => {
    if (behandling?.id !== currentUnderordnetBehandling?.id) {
      navigate(
        genUnderordnetBehandlingPath(
          section,
          navCode,
          overordnetBehandling,
          behandling,
          underordnetfilter
        ),
        {
          scroll: false,
        }
      )
    }
    // reuse method to reload a process
    else if (behandling?.id) {
      getBehandlingById(behandling.id).catch(setErrorBehandlingModal)
      navigate(
        genUnderordnetBehandlingPath(
          section,
          navCode,
          overordnetBehandling,
          behandling,
          underordnetfilter
        ),
        {
          scroll: false,
        }
      )
    }
  }

  const handleCreateBehandling = async (behandling: IBehandlingFormValues): Promise<void> => {
    if (!behandling) return
    try {
      const newBehandling = await createBehandling(behandling)
      const policyCopies: IPolicyFormValues[] = overordnetBehandling.policies.map((policy) => ({
        ...convertPolicyToFormValues(policy, []),
        id: undefined,
        version: undefined,
        process: newBehandling,
      }))
      const copiedPolicies = policyCopies.length > 0 ? await createPolicies(policyCopies) : []

      onUnderordnetBehandlingerChange(
        sortBehandling([...allUnderordnetBehandlinger, newBehandling])
      )
      setErrorBehandlingModal('')
      setShowCreateBehandlingModal(false)
      setCurrentUnderordnetBehandling({ ...newBehandling, policies: copiedPolicies })
      navigate(
        genUnderordnetBehandlingPath(
          section,
          navCode,
          overordnetBehandling,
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

  return (
    <div className='mt-5'>
      <ReadMore header='Om overordnede og underordnede behandlinger' className='mb-5'>
        Behandlingen{' '}
        <strong>
          B{overordnetBehandling.behandlingsnummer}{' '}
          {overordnetBehandling.behandlingsaktivitet
            .map((purpose: ICode) => codelistUtils.getShortname(EListName.PURPOSE, purpose.code))
            .join(', ')}
          : {overordnetBehandling.navn}
        </strong>{' '}
        kan brukes som overordnet behandling. Dette kan gjøres hvis:
        <List as='ul' className='my-5'>
          <List.Item>
            den underordnede behandlingen har, eller skal ha, samme behandlingsaktivitet som B
            {overordnetBehandling.behandlingsnummer}.
          </List.Item>
          <List.Item>
            det ønskes samlet mange behandlinger under samme, overordnet behandling, nemlig B
            {overordnetBehandling.behandlingsnummer}.
          </List.Item>
        </List>
        Koblingen oppretter du ved å redigere den behandlingen som skal bli underordnet denne. Les
        mer om{' '}
        <Link
          href={
            'https://navikt.github.io/naka/behandlingskatalog#32overordnet-og-underordnet-behandling'
          }
          target='_blank'
          rel='noopener noreferrer'
        >
          overordnede og underordnede behandlinger (åpner i en ny fane)
        </Link>
        .
      </ReadMore>

      {movedBehandlingLink !== '' && (
        <SavedAlertMovedBehandling
          ref={movedBehandlingAlertRef}
          movedBehandlingLink={movedBehandlingLink}
          setMovedBehandlingLink={setMovedBehandlingLink}
          movedBehandlingNavn={movedBehandlingNavn}
          setMovedBehandlingNavn={setMovedBehandlingNavn}
        />
      )}

      <div className='w-full flex justify-end my-5'>
        <BehandlingPageButtonGroup
          isEditable={true}
          exportHref={exportHref}
          setErrorBehandlingModal={setErrorBehandlingModal}
          setCreateBehandlingModalKey={setCreateBehandlingModalKey}
          setShowCreateBehandlingModal={setShowCreateBehandlingModal}
          behandling={overordnetBehandling}
          forUnderordnetBehandling={true}
          filter={underordnetfilter}
        />
      </div>

      {allUnderordnetBehandlinger.length === 0 && (
        <InfoCard data-color='info'>
          <InfoCard.Message icon={<InformationSquareIcon aria-hidden />}>
            Det finnes ingen underordnede behandlinger, men det er mulig å velge denne behandlingen
            som overordnet.
          </InfoCard.Message>
        </InfoCard>
      )}

      {allUnderordnetBehandlinger.length > 0 && (
        <AccordionBehandling
          codelistUtils={codelistUtils}
          isLoading={isUnderordnetBehandlingLoading}
          behandlingList={underOrdnetBehandlinger}
          setBehandlingList={onUnderordnetBehandlingerChange}
          currentBehandling={currentUnderordnetBehandling}
          onChangeBehandling={(id) => handleChangePanel({ id })}
          submitDeleteBehandling={(behandlingTodelete) =>
            handleDeleteBehandling(
              behandlingTodelete,
              allUnderordnetBehandlinger,
              onUnderordnetBehandlingerChange,
              setErrorBehandlingModal
            )
          }
          submitEditBehandling={(behandling: IBehandlingFormValues) =>
            handleEditBehandling(
              behandling,
              currentUnderordnetBehandling,
              setCurrentUnderordnetBehandling,
              allUnderordnetBehandlinger,
              onUnderordnetBehandlingerChange,
              getBehandlingById,
              setErrorBehandlingModal,
              code,
              setMovedBehandlingLink,
              setMovedBehandlingNavn,
              overordnetOgVanligBehandlingList,
              setOverordnetOgVanligBehandlingList
            )
          }
          submitCreatePolicy={(behandling: IPolicyFormValues) =>
            handleCreatePolicy(
              behandling,
              currentUnderordnetBehandling,
              getBehandlingById,
              setErrorPolicyModal
            )
          }
          submitEditPolicy={(values: IPolicyFormValues) =>
            handleEditPolicy(
              values,
              currentUnderordnetBehandling,
              setCurrentUnderordnetBehandling,
              setErrorPolicyModal,
              getBehandlingById
            )
          }
          submitDeletePolicy={(values: IPolicy) =>
            handleDeletePolicy(
              values,
              currentUnderordnetBehandling,
              setCurrentUnderordnetBehandling,
              setErrorPolicyModal
            )
          }
          submitDeleteAllPolicy={(behandlingId: string) =>
            handleDeleteAllPolicies(
              behandlingId,
              currentUnderordnetBehandling,
              setCurrentUnderordnetBehandling,
              setErrorPolicyModal
            )
          }
          submitAddDocument={(document: IAddDocumentToBehandlingFormValues) =>
            handleAddDocument(document, getBehandlingById, setErrorDocumentModal)
          }
          errorBehandlingModal={errorBehandlingModal}
          errorPolicyModal={errorPolicyModal}
          errorDocumentModal={errorDocumentModal}
          forUnderordnetBehandlinger={true}
          overordnetBehandling={overordnetBehandling}
          overordnetBehandlingUtleveringer={overordnetBehandlingUtleveringer}
        />
      )}

      {showCreateBehandlingModal && (
        <ModalBehandling
          forUnderordnetBehandling={true}
          key={createBehandlingModalKey}
          codelistUtils={codelistUtils}
          title='Opprett ny underordnet behandling'
          onClose={() => {
            setErrorBehandlingModal('')
            setShowCreateBehandlingModal(false)
          }}
          isOpen={showCreateBehandlingModal}
          submit={(values: IBehandlingFormValues) => handleCreateBehandling(values)}
          errorOnCreate={errorBehandlingModal}
          isEdit={false}
          initialValues={convertBehandlingToFormValues({
            ...overordnetBehandling,
            navn: '',
            behandlingsnummer: undefined,
            id: undefined,
            behandlingsNivaa: EBehandlingsNivaa.UNDERORDNET,
            overordnetBehandling: {
              id: overordnetBehandling.id,
              navn: overordnetBehandling.navn,
              behandlingsnummer: overordnetBehandling.behandlingsnummer,
              behandlingsaktivitet: overordnetBehandling.behandlingsaktivitet,
              gyldigTil: overordnetBehandling.gyldigTil,
              organisering: overordnetBehandling.organisering,
              behandlingsNivaa: EBehandlingsNivaa.OVERORDNET,
              changeStamp: overordnetBehandling.changeStamp,
            },
            status: EBehandlingsStatus.UNDER_ARBEID,
            policies: [],
          })}
        />
      )}
    </div>
  )
}

export default UnderordnetBehandlingList
