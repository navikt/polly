'use client'

import { PlusCircleIcon } from '@navikt/aksel-icons'
import { Accordion, BodyLong, Button, Heading, Loader } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useContext, useEffect, useState } from 'react'
import { getAllDpProcesses } from '@/api/DpProcessApi'
import { getInformationTypesBy } from '@/api/InfoTypeApi'
import {
  createUtlevering,
  deleteUtlevering,
  getUtlevering,
  getUtleveringerByMottaker,
  updateUtlevering,
} from '@/api/UtleveringApi'
import { IDpProcess, IInformationType, IUtlevering, IUtleveringFormValues } from '@/constants'
import { EListName } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { getConflictAwareErrorMessage, isConflictError } from '@/util/optimisticLocking'
import BehandlingList from '../Behandling/BehandlingList'
import AccordionUtlevering from '../ThirdParty/AccordionUtlevering'
import ModalThirdParty from '../ThirdParty/ModalThirdPartyForm'
import ThirdPartiesDpProcessTable from '../common/ThirdPartiesDpProcessTable'
import ThirdPartiesTable from '../common/ThirdPartiesTable'
import { ESection } from './BehandlingPage'

type TPathParams = {
  thirdPartyCode: string
  section: 'utlevering' | 'dpprocess' | 'informationtype' | 'process' | undefined
  id?: string
}

const ThirdPartyPage = () => {
  const user: IUserContext = useContext(UserContext)
  const { utils: codelistUtils } = useContext(CodelistContext)
  const params = useParams<TPathParams>()

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [utleveringList, setUtleveringList] = useState<IUtlevering[]>([])
  const [informationTypeList, setInformationTypeList] = useState<IInformationType[]>()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createModalKey, setCreateModalKey] = useState(0)
  const [dpProcesses, setDpProcesses] = useState<IDpProcess[]>([])
  const [error, setError] = useState<string>()
  const [behandlingListCount, setBehandlingListCount] = useState<number>(0)
  const [expandedAccordion, setExpandedAccordion] = useState<string>(params.section || '')

  useEffect(() => {
    ;(async () => {
      const dps: IDpProcess[] = await getAllDpProcesses()
      if (dps) {
        setDpProcesses(
          dps.filter((dp) => dp.externalProcessResponsible?.code === params.thirdPartyCode)
        )
      }
    })()
  }, [])

  const handleCreateUtlevering = async (utlevering: IUtleveringFormValues) => {
    try {
      const createdUtlevering = await createUtlevering(utlevering)

      if (!utleveringList || utleveringList.length < 1) setUtleveringList([createdUtlevering])
      else if (utleveringList && createdUtlevering)
        setUtleveringList([...utleveringList, createdUtlevering])

      setShowCreateModal(false)
    } catch (error: any) {
      setShowCreateModal(true)
      setError(error.message)
    }
  }

  const handleEditUtlevering = async (utlevering: IUtleveringFormValues) => {
    try {
      const updatedUtlevering = await updateUtlevering(utlevering)
      setUtleveringList([
        ...utleveringList.filter(
          (utleveringItem: IUtlevering) => utleveringItem.id !== updatedUtlevering.id
        ),
        updatedUtlevering,
      ])
      return true
    } catch (error: any) {
      if (isConflictError(error) && utlevering.id) {
        // Optimistisk låsing: utleveringen er endret av en annen bruker.
        // Hent inn gjeldende data på nytt i stedet for å overskrive i stillhet.
        const fresh: IUtlevering = await getUtlevering(utlevering.id)
        setUtleveringList([
          ...utleveringList.filter((item: IUtlevering) => item.id !== fresh.id),
          fresh,
        ])
      }
      setError(getConflictAwareErrorMessage(error, error.message))
      return false
    }
  }

  const handleDeleteUtlevering = async (utlevering: IUtlevering) => {
    if (!utlevering) return false
    try {
      await deleteUtlevering(utlevering.id)
      setUtleveringList([
        ...utleveringList.filter(
          (utleveringItem: IUtlevering) => utleveringItem.id !== utlevering.id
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
    mottaker: params.thirdPartyCode,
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

  useEffect(() => {
    ;(async () => {
      setIsLoading(true)
      if (params.thirdPartyCode) {
        setUtleveringList(await getUtleveringerByMottaker(params.thirdPartyCode))
        setInformationTypeList(
          (await getInformationTypesBy({ source: params.thirdPartyCode })).content
        )
      }
      setIsLoading(false)
    })()
  }, [params.thirdPartyCode])

  const handleOnOpenChange = (isOpen: boolean, accordionKey: string): void => {
    if (isOpen) {
      setExpandedAccordion(accordionKey)
    } else {
      setExpandedAccordion('')
    }
  }

  return (
    <>
      {isLoading && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}

      {!isLoading && codelistUtils && (
        <>
          {params.thirdPartyCode && (
            <div className='mb-12'>
              <Heading level='1' size='medium' spacing>
                {codelistUtils.getShortname(EListName.THIRD_PARTY, params.thirdPartyCode)}
              </Heading>
              <BodyLong>
                {codelistUtils.getDescription(EListName.THIRD_PARTY, params.thirdPartyCode)}
              </BodyLong>
            </div>
          )}

          <Accordion>
            <Accordion.Item
              className='bg-white'
              open={expandedAccordion === 'utlevering'}
              onOpenChange={(open: boolean) => handleOnOpenChange(open, 'utlevering')}
            >
              <Accordion.Header>{`Utleveringer til ekstern part (${utleveringList?.length || 0})`}</Accordion.Header>
              <Accordion.Content>
                <div className='flex justify-end'>
                  {user.canWrite() && (
                    <Button
                      size='small'
                      variant='tertiary'
                      icon={<PlusCircleIcon aria-hidden />}
                      onClick={() => {
                        setError(undefined)
                        setCreateModalKey((k) => k + 1)
                        setShowCreateModal(true)
                      }}
                    >
                      Opprett ny
                    </Button>
                  )}
                </div>
                <AccordionUtlevering
                  utleveringList={utleveringList}
                  showMottaker={false}
                  errorModal={error}
                  editable
                  submitDeleteUtlevering={handleDeleteUtlevering}
                  submitEditUtlevering={handleEditUtlevering}
                  onCloseModal={() => setError(undefined)}
                  expand={params.id}
                />
              </Accordion.Content>
            </Accordion.Item>

            <Accordion.Item
              className='bg-white'
              open={expandedAccordion === 'informationtype'}
              onOpenChange={(open: boolean) => handleOnOpenChange(open, 'informationtype')}
            >
              <Accordion.Header>{`Innhentinger fra ekstern part (${informationTypeList?.length || 0})`}</Accordion.Header>
              <Accordion.Content>
                <ThirdPartiesTable informationTypes={informationTypeList || []} sortName={true} />
              </Accordion.Content>
            </Accordion.Item>

            {params.thirdPartyCode && (
              <Accordion.Item
                className='bg-white'
                open={expandedAccordion === 'dpprocess'}
                onOpenChange={(open: boolean) => handleOnOpenChange(open, 'dpprocess')}
              >
                <Accordion.Header>{`Nav er databehandler for ${codelistUtils.getShortname(EListName.THIRD_PARTY, params.thirdPartyCode)} i følgende behandlinger (${dpProcesses?.length || 0})`}</Accordion.Header>
                <Accordion.Content>
                  <ThirdPartiesDpProcessTable dpProcesses={dpProcesses || []} />
                </Accordion.Content>
              </Accordion.Item>
            )}
            <Accordion.Item
              className='bg-white'
              open={expandedAccordion === 'process'}
              onOpenChange={(open: boolean) => handleOnOpenChange(open, 'process')}
            >
              <Accordion.Header>{`Felles behandlingsansvarlig med Nav (${behandlingListCount})`}</Accordion.Header>
              <Accordion.Content>
                {params.thirdPartyCode && (
                  <BehandlingList
                    section={ESection.thirdparty}
                    code={params.thirdPartyCode}
                    listName={EListName.THIRD_PARTY}
                    isEditable={false}
                    hideTitle
                    getCount={setBehandlingListCount}
                  />
                )}
              </Accordion.Content>
            </Accordion.Item>
          </Accordion>

          <ModalThirdParty
            key={createModalKey}
            title='Opprett utlevering til ekstern part'
            isOpen={showCreateModal}
            initialValues={initialFormValues}
            submit={handleCreateUtlevering}
            onClose={() => {
              setShowCreateModal(false)
              setError(undefined)
            }}
            errorOnCreate={error}
            disableMottakerField={true}
          />
        </>
      )}
    </>
  )
}

export default ThirdPartyPage
