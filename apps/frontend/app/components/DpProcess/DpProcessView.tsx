'use client'

import { DocPencilIcon, TrashIcon } from '@navikt/aksel-icons'
import { Heading, Loader } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useContext, useEffect, useState } from 'react'
import { EListName } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { TNavigateFunction, useNavigate } from '@/util/router'
import { getDatabehandlereByIds } from '../../api/DatabehandlerApi'
import {
  deleteDpProcess,
  dpProcessToFormValues,
  getDpProcess,
  updateDpProcess,
} from '../../api/DpProcessApi'
import { getResourceById } from '../../api/GetAllApi'
import {
  IDatabehandler,
  IDpProcess,
  IDpProcessFormValues,
  INomData,
  INomSeksjon,
} from '../../constants'
import { lastModifiedDate } from '../../util/date-formatter'
import {
  CONFLICT_MESSAGE,
  getConflictAwareErrorMessage,
  isConflictError,
} from '../../util/optimisticLocking'
import { LagringsbehovView } from '../Behandling/Lagringsbehov'
import Button from '../common/Button/CustomButton'
import DataText from '../common/DataText'
import { ActiveIndicator } from '../common/Durations'
import { Markdown } from '../common/Markdown'
import { boolToText } from '../common/Radio'
import RouteLink, { urlForObject } from '../common/RouteLink'
import { TeamList } from '../common/Team'
import { DpProcessDeleteModal } from './DpProcessDeleteModal'
import DpProcessModal from './DpProcessModal'

const DpProcessView = () => {
  const user: IUserContext = useContext(UserContext)

  const navigate: TNavigateFunction = useNavigate()
  const params: Readonly<
    Partial<{
      id?: string
    }>
  > = useParams<{ id?: string }>()
  const { utils: codelistUtils } = useContext(CodelistContext)

  const [dpProcess, setDpProcess] = useState<IDpProcess>()
  const [isLoading, setLoading] = useState<boolean>(true)
  const [showModal, setShowModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [processors, setProcessors] = useState<IDatabehandler[]>([]) // TODO: databehandler

  const [errorDpProcessModal, setErrorDpProcessModal] = useState<string>('')
  const [lastModifiedUserEmail, setLastModifiedUserEmail] = useState('')

  const isDataProcessingAgreementsAvailable = !!dpProcess?.dataProcessingAgreements.length

  const handleEditDpProcess = async (dpProcess: IDpProcessFormValues): Promise<void> => {
    if (!dpProcess) return
    try {
      if (dpProcess.id) {
        const updatedDpProcess: IDpProcess = await updateDpProcess(dpProcess.id, dpProcess)
        setDpProcess(updatedDpProcess)
      }
      setErrorDpProcessModal('')
      setShowModal(false)
    } catch (error: any) {
      if (isConflictError(error)) {
        // Optimistisk låsing: databehandlingen er endret av en annen bruker.
        // Hent inn gjeldende data på nytt i stedet for å overskrive i stillhet.
        setErrorDpProcessModal(CONFLICT_MESSAGE)
        if (dpProcess.id) {
          setDpProcess(await getDpProcess(dpProcess.id))
        }
        return
      }
      if (error.response?.data?.message?.includes('already exists')) {
        setErrorDpProcessModal('Databehandlingen eksisterer allerede.')
        return
      }
      setErrorDpProcessModal(getConflictAwareErrorMessage(error))
    }
  }

  const handleDeleteDpProcess = async (id?: string): Promise<void> => {
    try {
      if (id) {
        await deleteDpProcess(id)
        setErrorDpProcessModal('')
        setShowModal(false)
        navigate('/dpprocess')
      }
    } catch (error: any) {
      if (error.response.data.message.includes('already exists')) {
        setErrorDpProcessModal('Databehandlingen eksisterer allerede.')
        return
      }
      setErrorDpProcessModal(error.response.data.message)
    }
  }

  useEffect(() => {
    ;(async () => {
      if (params.id) {
        setLoading(true)
        setDpProcess(await getDpProcess(params.id))
        setLoading(false)
      }
    })()
  }, [])

  useEffect(() => {
    ;(async () => {
      if (dpProcess?.subDataProcessing.databehandlere.length) {
        const response = await getDatabehandlereByIds(dpProcess.subDataProcessing.databehandlere)
        setProcessors([...response])
      }

      if (dpProcess) {
        const userIdent = dpProcess.changeStamp.lastModifiedBy.split(' ')[0]
        await getResourceById(userIdent)
          .then((response) => setLastModifiedUserEmail(response.email))
          .catch(() => console.debug('Unable to get email for user that last modified'))
      }
    })()
  }, [dpProcess])

  return (
    <>
      {isLoading && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}
      {!isLoading && (
        <>
          <div className='flex justify-between items-center'>
            <div className='max-w-[100ch]'>
              <Heading level='1' size='medium' className='m-0 max-w-[100ch]'>
                {dpProcess?.name}
              </Heading>
            </div>
            {user.canWrite() /*!env.disableDpProcess &&*/ && (
              <div>
                <Button
                  size='xsmall'
                  kind='outline'
                  icon={
                    <span className='flex items-center leading-none'>
                      <DocPencilIcon aria-hidden className='block' />
                    </span>
                  }
                  marginRight
                  onClick={() => setShowModal(true)}
                >
                  Redigér
                </Button>
                <Button
                  size='xsmall'
                  kind='outline'
                  onClick={() => setShowDeleteModal(true)}
                  icon={
                    <span className='flex items-center leading-none'>
                      <TrashIcon aria-hidden className='block' />
                    </span>
                  }
                >
                  Slett
                </Button>
              </div>
            )}
          </div>
          <div className='mt-4'>
            <DataText
              label='Behandlingsnummer'
              text={'D' + dpProcess?.dpProcessNumber.toString()}
            />
          </div>
          <DataText label='Behandlingsansvarlig' text=''>
            <span>
              {dpProcess?.externalProcessResponsible ? (
                <RouteLink href={`/thirdparty/${dpProcess.externalProcessResponsible.code}`}>
                  {codelistUtils.getShortnameForCode(dpProcess.externalProcessResponsible)}
                </RouteLink>
              ) : (
                'Nei'
              )}
            </span>
          </DataText>

          <DataText label='Beskrivelse' text=''>
            <div className='max-w-[100ch] wrap-break-word'>
              {dpProcess?.description?.length ? dpProcess.description : 'Ikke utfylt'}
            </div>
          </DataText>

          <DataText label='Formål' text=''>
            <div className='max-w-[100ch] wrap-break-word'>
              {dpProcess?.purposeDescription?.length ? dpProcess.purposeDescription : 'Ikke utfylt'}
            </div>
          </DataText>

          <DataText label='Gyldighetsperiode for behandlingen' text=''>
            <ActiveIndicator alwaysShow={true} showDates={true} {...dpProcess} />
          </DataText>

          <DataText
            label='Behandles det særlige kategorier av personopplysninger?'
            text={boolToText(dpProcess?.art9)}
          />
          <DataText
            label='Behandles det personopplysninger om straffedommer og lovovertredelser?'
            text={boolToText(dpProcess?.art10)}
          />

          <DataText label='System' text=''>
            {dpProcess?.affiliation.system?.length ? (
              <ul className='list-disc list-inside'>
                {dpProcess.affiliation.system.map((system) => (
                  <li key={system.code}>
                    <RouteLink href={urlForObject(EListName.SYSTEM, system.code)}>
                      {codelistUtils.getShortname(EListName.SYSTEM, system.code)}
                    </RouteLink>
                  </li>
                ))}
              </ul>
            ) : (
              'Ikke angitt'
            )}
          </DataText>

          <DataText label='Organisering' text=''>
            {dpProcess?.affiliation.nomAvdelingId ? (
              <div className='flex gap-1 items-center'>
                <span className='whitespace-nowrap'>Avdeling: </span>
                <RouteLink
                  href={urlForObject(EListName.DEPARTMENT, dpProcess.affiliation.nomAvdelingId)}
                >
                  {dpProcess.affiliation.nomAvdelingNavn || dpProcess.affiliation.nomAvdelingId}
                </RouteLink>
              </div>
            ) : (
              <div className='flex gap-1 items-center'>
                <span className='whitespace-nowrap'>Avdeling: </span>
                <span>Ikke utfylt</span>
              </div>
            )}

            {dpProcess && dpProcess.affiliation.seksjoner.length !== 0 && (
              <div className='mt-2'>
                <span>Seksjon: </span>
                <ul className='list-disc list-inside'>
                  {dpProcess.affiliation.seksjoner.map((seksjon: INomSeksjon) => (
                    <li key={seksjon.nomSeksjonId}>{seksjon.nomSeksjonName}</li>
                  ))}
                </ul>
              </div>
            )}

            {!!dpProcess?.affiliation.linja.length && (
              <div className='mt-2'>
                <div>
                  <span>Linja: </span>
                  <ul className='list-disc list-inside'>
                    {dpProcess.affiliation.linja.map((subDepartment) => (
                      <li key={subDepartment.code}>
                        <RouteLink
                          href={urlForObject(EListName.SUB_DEPARTMENT, subDepartment.code)}
                        >
                          {codelistUtils.getShortname(EListName.SUB_DEPARTMENT, subDepartment.code)}
                        </RouteLink>
                      </li>
                    ))}
                  </ul>
                </div>

                {dpProcess.affiliation.linja.filter((subdep) => subdep.code === 'NAVFYLKE')
                  .length !== 0 &&
                  dpProcess.affiliation.fylker.length !== 0 && (
                    <div className='mt-2'>
                      <span>Fylke: </span>
                      <ul className='list-disc list-inside'>
                        {dpProcess.affiliation.fylker.map((fylke: INomData) => (
                          <li key={fylke.nomId}>{fylke.nomName}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {dpProcess.affiliation.linja.filter((subdep) => subdep.code === 'NAVKONTORSTAT')
                  .length !== 0 &&
                  dpProcess.affiliation.navKontorer.length !== 0 && (
                    <div className='mt-2'>
                      <span>Nav-kontor: </span>
                      <ul className='list-disc list-inside'>
                        {dpProcess.affiliation.navKontorer.map((kontor: INomData) => (
                          <li key={kontor.nomId}>{kontor.nomName}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}

            <div className='mt-2'>
              <span className='whitespace-nowrap'>Team:</span>
              {dpProcess?.affiliation.team?.length ? (
                <TeamList teamIds={dpProcess?.affiliation.team} variant='list' />
              ) : (
                <div>Ikke utfylt</div>
              )}
            </div>
          </DataText>
          <DataText label='Lagringsbehov' text=''>
            <div>
              <LagringsbehovView
                lagringsbehov={{
                  lagringstidMnd: dpProcess?.retention?.retentionMonths,
                  lagresFra: dpProcess?.retention?.retentionStart,
                }}
              />
            </div>
          </DataText>
          <DataText label='Databehandleravtale med behandlingsansvarlig' text=''>
            <div>
              <div>
                {isDataProcessingAgreementsAvailable && (
                  <div>
                    <div className='whitespace-nowrap'>Ref. til databehandleravtale</div>
                    <ul className='list-disc list-inside'>
                      {dpProcess?.dataProcessingAgreements?.map((ref, index) => (
                        <li key={`${ref}-${index}`}>
                          <Markdown source={ref} compact inline />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </DataText>

          <DataText label='Underdatabehandler' text=''>
            <>
              {dpProcess?.subDataProcessing?.benyttesDatabehandler === null &&
                'Uavklart om databehandler brukes'}
              {dpProcess?.subDataProcessing?.benyttesDatabehandler === false &&
                'Databehandler benyttes ikke'}
            </>
            <>
              {dpProcess?.subDataProcessing.benyttesDatabehandler && (
                <div>
                  <div>Databehandler benyttes</div>
                  <div>
                    {processors && (
                      <div className='flex items-center'>
                        <div className='whitespace-nowrap mt-4 mr-0' />
                        <ul className='list-disc list-inside'>
                          {processors.map((processor: IDatabehandler) => (
                            <li key={processor.id}>
                              <RouteLink href={'/databehandler/' + processor.id}>
                                {processor.navn}
                              </RouteLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          </DataText>
          {dpProcess && (
            <div className='flex justify-end'>
              <span>
                <i>
                  Sist endret av{' '}
                  <a href={'mailto: ' + lastModifiedUserEmail}>{lastModifiedUserEmail}</a>
                  {lastModifiedDate(dpProcess?.changeStamp?.lastModifiedDate)}
                </i>
              </span>
            </div>
          )}
          {showModal && (
            <DpProcessModal
              isOpen={showModal}
              onClose={() => setShowModal(false)}
              initialValues={dpProcessToFormValues(dpProcess ? dpProcess : {})}
              submit={handleEditDpProcess}
              errorOnCreate={errorDpProcessModal}
            />
          )}
          <DpProcessDeleteModal
            title='Bekreft sletting'
            isOpen={showDeleteModal}
            onClose={() => setShowDeleteModal(false)}
            onSubmit={() => handleDeleteDpProcess(dpProcess?.id)}
            errorOnDeletion={errorDpProcessModal}
          />
        </>
      )}{' '}
    </>
  )
}

export default DpProcessView
