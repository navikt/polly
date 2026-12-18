'use client'

import { PlusCircleIcon } from '@navikt/aksel-icons'
import { Alert, BodyShort, Button, Heading, Spacer, Tabs } from '@navikt/ds-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Dispatch, ReactNode, SetStateAction, useContext, useState } from 'react'
import { EListName } from '@/constants/codelistConstant'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { createUtlevering, deleteUtlevering, updateUtlevering } from '../../api/GetAllApi'
import { getUtlevering } from '../../api/UtleveringApi'
import { EBehandlingsStatus, IDpProcess, IUtlevering, IUtleveringFormValues } from '../../constants'
import { getConflictAwareErrorMessage, isConflictError } from '../../util/optimisticLocking'
import BehandlingList from '../Behandling/BehandlingList'
import DpProcessTable from '../DpProcess/DpProcessTable'
import AccordionUtlevering from '../ThirdParty/AccordionUtlevering'
import ModalThirdParty from '../ThirdParty/ModalThirdPartyForm'
import { ESection } from '../mainPages/BehandlingPage'

interface IProps {
  utleveringData: IUtlevering[]
  setUtleveringData: Dispatch<SetStateAction<IUtlevering[]>>
  dpProcessData: IDpProcess[]
  code: string
  section: ESection
  isEditable: boolean
  listName?: EListName
  behandlingId?: string
  filter?: EBehandlingsStatus
  thirdTabTitle?: string
  thirdTabContent?: ReactNode
  fourthTabTitle?: string
  fourthTabContent?: ReactNode
  defaultTab?: string
  seksjonFilter?: string
}

const BehandlingUtleveringTabs = (props: IProps) => {
  const {
    utleveringData,
    setUtleveringData,
    code,
    listName,
    behandlingId,
    filter,
    section,
    isEditable,
    thirdTabTitle,
    thirdTabContent,
    dpProcessData,
    defaultTab,
    fourthTabTitle,
    fourthTabContent,
    seksjonFilter,
  } = props
  const user: IUserContext = useContext(UserContext)

  const filteredDpProcessData = seksjonFilter
    ? seksjonFilter === '__INGEN_SEKSJON__'
      ? dpProcessData.filter((dp) => dp.affiliation.seksjoner.length === 0)
      : dpProcessData.filter((dp) =>
          dp.affiliation.seksjoner.some((s) => s.nomSeksjonId === seksjonFilter)
        )
    : dpProcessData
  const [error, setError] = useState<string>()
  const [showCreateUtleveringModal, setShowCreateUtleveringModal] = useState<boolean>(false)

  const handleCreateUtlevering = async (utlevering: IUtleveringFormValues): Promise<void> => {
    try {
      const createdUtlevering: IUtlevering = await createUtlevering(utlevering)

      if (!utleveringData || utleveringData.length < 1) setUtleveringData([createdUtlevering])
      else if (utleveringData && createdUtlevering)
        setUtleveringData([...utleveringData, createdUtlevering])

      setShowCreateUtleveringModal(false)
    } catch (error: any) {
      setShowCreateUtleveringModal(true)
      setError(error.message)
    }
  }

  const handleEditUtlevering = async (utlevering: IUtleveringFormValues): Promise<boolean> => {
    try {
      const editedUtlevering = await updateUtlevering(utlevering)

      const newUtleveringData: IUtlevering[] = utleveringData.map((utlevering: IUtlevering) => {
        if (utlevering.id === editedUtlevering.id) {
          return editedUtlevering
        } else return utlevering
      })

      setUtleveringData(newUtleveringData)

      return true
    } catch (error: any) {
      if (isConflictError(error) && utlevering.id) {
        // Optimistisk låsing: utleveringen er endret av en annen bruker.
        // Hent inn gjeldende data på nytt i stedet for å overskrive i stillhet.
        const fresh: IUtlevering = await getUtlevering(utlevering.id)
        setUtleveringData(
          utleveringData.map((item: IUtlevering) => (item.id === fresh.id ? fresh : item))
        )
      }
      setError(getConflictAwareErrorMessage(error, error.message))
      return false
    }
  }

  const handleDeleteUtlevering = async (utlevering: IUtlevering): Promise<boolean> => {
    if (!utlevering) return false

    try {
      await deleteUtlevering(utlevering.id)
      setUtleveringData([
        ...utleveringData.filter(
          (utleveringData: IUtlevering) => utleveringData.id !== utlevering.id
        ),
      ])
      setError(undefined)
      return true
    } catch (error: any) {
      setError(error.message)
      return false
    }
  }

  const initialFormValues: IUtleveringFormValues = {
    navn: '',
    mottaker: '',
    formal: '',
    ytterligereBeskrivelse: '',
    document: undefined,
    legalBases: [],
    legalBasesOpen: false,
    gyldigFra: undefined,
    gyldigTil: undefined,
    processes: [],
    utenforEuEos: {
      utleveresPersonopplysningerUtenforEuEos: false,
      land: [],
      trygdeavtalereferanse: '',
      trygdeomrade: '',
    },
    behandlingIder: [],
    p360Saksnummer: '',
    unntakTaushetspliktVurdert: undefined,
    unntakTaushetspliktBeskrivelse: '',
  }

  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleTabChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', value)
    router.replace(`${pathname}?${params.toString()}`)
  }

  return (
    <Tabs defaultValue={defaultTab ?? 'behandlinger'} onChange={handleTabChange}>
      <Tabs.List>
        <Tabs.Tab value='behandlinger' label='Behandlinger' />
        <Tabs.Tab value='dpprocess' label='NAV som databehandler' />
        <Tabs.Tab value='utleveringer' label='Utleveringer' />
        {thirdTabTitle && <Tabs.Tab value={thirdTabTitle} label={thirdTabTitle} />}
        {fourthTabTitle && <Tabs.Tab value={fourthTabTitle} label={fourthTabTitle} />}
      </Tabs.List>
      <Tabs.Panel value='behandlinger'>
        <div className='my-2'>
          <BehandlingList
            code={code}
            listName={listName}
            behandlingId={behandlingId}
            filter={filter}
            seksjonFilter={seksjonFilter}
            section={section}
            isEditable={isEditable}
          />
        </div>
      </Tabs.Panel>
      <Tabs.Panel value='dpprocess'>
        <div className='my-2'>
          <DpProcessTable dpProcesses={filteredDpProcessData} />
        </div>
      </Tabs.Panel>
      <Tabs.Panel value='utleveringer'>
        <div className='my-2'>
          {seksjonFilter ? (
            <Alert variant='info' className='mt-4'>
              Utleveringer vises kun når «Alle seksjoner» er valgt.
            </Alert>
          ) : (
            <>
              <div className='flex'>
                <Heading size='small' level='2'>
                  Utleveringer ({utleveringData ? utleveringData.length : 0})
                </Heading>
                <Spacer />
                {isEditable && user.canWrite() && (
                  <div className='flex justify-end'>
                    <Button
                      size='small'
                      variant='tertiary'
                      onClick={() => setShowCreateUtleveringModal(true)}
                    >
                      <div className='flex'>
                        <PlusCircleIcon aria-hidden />
                        &nbsp; Opprett ny utlevering
                      </div>
                    </Button>
                  </div>
                )}
              </div>

              {utleveringData.length === 0 && (
                <BodyShort className='my-4'>Ingen utleveringer</BodyShort>
              )}

              {utleveringData.length > 0 && (
                <AccordionUtlevering
                  utleveringList={utleveringData}
                  showMottaker={true}
                  errorModal={error}
                  editable={isEditable}
                  submitDeleteUtlevering={handleDeleteUtlevering}
                  submitEditUtlevering={handleEditUtlevering}
                  onCloseModal={() => setError(undefined)}
                />
              )}

              <ModalThirdParty
                title='Opprett utlevering til ekstern part'
                isOpen={showCreateUtleveringModal}
                initialValues={initialFormValues}
                submit={handleCreateUtlevering}
                onClose={() => {
                  setShowCreateUtleveringModal(false)
                  setError(undefined)
                }}
                errorOnCreate={error}
              />
            </>
          )}
        </div>
      </Tabs.Panel>
      {thirdTabTitle && thirdTabContent && (
        <Tabs.Panel value={thirdTabTitle}>{thirdTabContent}</Tabs.Panel>
      )}
      {fourthTabTitle && fourthTabContent && (
        <Tabs.Panel value={fourthTabTitle}>{fourthTabContent}</Tabs.Panel>
      )}
    </Tabs>
  )
}

export default BehandlingUtleveringTabs
