'use client'

import { FileWordIcon, PlusCircleIcon } from '@navikt/aksel-icons'
import { BodyShort, Button, Heading, LocalAlert, Modal } from '@navikt/ds-react'
import { useContext, useState } from 'react'
import { convertBehandlingToFormValues, createBehandling } from '@/api/BehandlingApi'
import { convertUtleveringToFormValues, updateUtlevering } from '@/api/UtleveringApi'
import { IBehandlingFormValues } from '@/constants'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { genBehandlingPath } from '@/util/behandlingUtils'
import { env } from '@/util/env'
import { useNavigate } from '@/util/router'
import ModalBehandling from '../Behandling/Accordion/ModalBehandling'
import { ESection } from './BehandlingPage'
import { PurposeList } from './ListSearchPage'

export const PurposeListPage = () => {
  const user: IUserContext = useContext(UserContext)

  const navigate = useNavigate()
  const hasAccess = () => user.canWrite()
  const [showCreateBehandlingModal, setShowCreateBehandlingModal] = useState(false)
  const [createBehandlingModalKey, setCreateBehandlingModalKey] = useState(0)
  const [errorBehandlingModal, setErrorBehandlingModal] = useState(null)
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false)
  const [exportDownloading, setExportDownloading] = useState<'internal' | 'external' | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportSuccess, setExportSuccess] = useState<string | null>(null)
  const { utils: codelistUtils } = useContext(CodelistContext)

  const downloadFile = async (url: string, fallbackFilename: string) => {
    const response = await fetch(url, { credentials: 'include' })
    if (!response.ok) {
      throw new Error(`Nedlasting feilet (${response.status})`)
    }

    const contentDisposition = response.headers.get('content-disposition')
    const filenameMatch = contentDisposition?.match(
      /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/
    )
    const filename = decodeURIComponent(
      filenameMatch?.[1] ?? filenameMatch?.[2] ?? fallbackFilename
    )

    const blob = await response.blob()
    const blobUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(blobUrl)
  }

  const handleExport = async (type: 'internal' | 'external') => {
    const url =
      type === 'internal'
        ? `${env.pollyBaseUrl}/export/behandling/allbehandlingsaktivitet`
        : `${env.pollyBaseUrl}/export/behandling/allbehandlingsaktivitet?documentAccess=EXTERNAL`

    setExportError(null)
    setExportSuccess(null)
    setExportDownloading(type)
    try {
      await downloadFile(url, `export-${type}.docx`)
      setExportSuccess(
        type === 'internal'
          ? 'Eksport for intern bruk lastet ned.'
          : 'Eksport for ekstern bruk lastet ned.'
      )
    } catch (e) {
      // Fallback to regular download navigation (works even if CORS prevents fetch)
      try {
        window.location.assign(url)
      } catch {
        const message = e instanceof Error ? e.message : 'Nedlasting feilet'
        setExportError(message)
      }
    } finally {
      setExportDownloading(null)
    }
  }

  const handleCreateBehandling = async (behandling: IBehandlingFormValues) => {
    if (!behandling) return
    try {
      const newBehandling = await createBehandling(behandling)
      setErrorBehandlingModal(null)
      setShowCreateBehandlingModal(false)
      // todo multipurpose url
      navigate(
        genBehandlingPath(
          ESection.purpose,
          newBehandling.behandlingsaktivitet[0].code,
          newBehandling,
          undefined,
          true
        )
      )
      behandling.disclosures.forEach((utlevering) => {
        updateUtlevering(
          convertUtleveringToFormValues({
            ...utlevering,
            behandlingIder: [...utlevering.behandlingIder, newBehandling.id],
          })
        )
      })
    } catch (error: any) {
      setErrorBehandlingModal(error.message)
    }
  }

  return (
    <div role='main'>
      <>
        <Heading size='xlarge'>Behandlingsaktiviteter</Heading>
        <div className='flex w-full justify-between'>
          <div>
            <BodyShort>Velg behandlingsaktivitet</BodyShort>
          </div>

          <div className='mt-auto flex items-center'>
            {hasAccess() && (
              <Button
                className='mr-4'
                variant='secondary'
                icon={
                  <span className='flex items-center leading-none'>
                    <FileWordIcon aria-hidden className='block' />
                  </span>
                }
                onClick={() => {
                  setExportError(null)
                  setExportSuccess(null)
                  setIsExportModalOpen(true)
                }}
              >
                Eksportér alle behandlinger
              </Button>
            )}

            {hasAccess() && (
              <Button
                variant='secondary'
                icon={
                  <span className='flex items-center leading-none'>
                    <PlusCircleIcon aria-hidden className='block' />
                  </span>
                }
                onClick={() => {
                  setErrorBehandlingModal(null)
                  setCreateBehandlingModalKey((k) => k + 1)
                  setShowCreateBehandlingModal(true)
                }}
              >
                Opprett ny behandling
              </Button>
            )}
          </div>
        </div>

        <div className='mb-6' />

        <ModalBehandling
          key={createBehandlingModalKey}
          codelistUtils={codelistUtils}
          title='Opprett ny behandling'
          onClose={() => {
            setErrorBehandlingModal(null)
            setShowCreateBehandlingModal(false)
          }}
          isOpen={showCreateBehandlingModal}
          submit={(values: IBehandlingFormValues) => handleCreateBehandling(values)}
          errorOnCreate={errorBehandlingModal}
          isEdit={false}
          initialValues={convertBehandlingToFormValues()}
        />

        <Modal
          header={{ heading: 'Velg eksport metode' }}
          open={isExportModalOpen}
          onClose={() => {
            if (!exportDownloading) {
              setIsExportModalOpen(false)
              setExportError(null)
              setExportSuccess(null)
            }
          }}
        >
          <Modal.Body>
            <div className='flex flex-wrap gap-3'>
              <Button
                size='small'
                variant='secondary'
                icon={
                  <span className='flex items-center leading-none'>
                    <FileWordIcon aria-hidden className='block' />
                  </span>
                }
                loading={exportDownloading === 'internal'}
                disabled={exportDownloading !== null}
                onClick={() => handleExport('internal')}
                type='button'
              >
                Eksport for intern bruk
              </Button>

              <Button
                size='small'
                variant='secondary'
                icon={
                  <span className='flex items-center leading-none'>
                    <FileWordIcon aria-hidden className='block' />
                  </span>
                }
                loading={exportDownloading === 'external'}
                disabled={exportDownloading !== null}
                onClick={() => handleExport('external')}
                type='button'
              >
                Eksport for ekstern bruk
              </Button>
            </div>

            {exportSuccess && (
              <LocalAlert status='success' className='mt-3' role='status' aria-live='polite'>
                <LocalAlert.Header>
                  <LocalAlert.Title>Eksport velykket</LocalAlert.Title>
                </LocalAlert.Header>
                <LocalAlert.Content>{exportSuccess}</LocalAlert.Content>
              </LocalAlert>
            )}
            {exportError && <BodyShort className='mt-3'>{exportError}</BodyShort>}
          </Modal.Body>
        </Modal>

        <PurposeList />
      </>
    </div>
  )
}
