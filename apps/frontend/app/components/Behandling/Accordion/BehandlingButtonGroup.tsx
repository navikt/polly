import { DocPencilIcon, FileWordIcon, TrashIcon } from '@navikt/aksel-icons'
import { BodyLong, Loader, Modal } from '@navikt/ds-react'
import axios from 'axios'
import { useState } from 'react'
import { EBehandlingsStatus, IBehandlingShort } from '../../../constants'
import { env } from '../../../util/env'
import { AuditButton } from '../../admin/audit/AuditButton'
import Button from '../../common/Button/CustomButton'

interface IBehandlingButtonGroupProps {
  behandling: IBehandlingShort
  hasAccess: boolean
  editBehandling: () => void
  deleteBehandling: () => void
  editPolicies: () => void
}

export const BehandlingButtonGroup = (props: IBehandlingButtonGroupProps) => {
  const { behandling, hasAccess, editBehandling, deleteBehandling, editPolicies } = props
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false)
  const [isExportLoading, setIsExportLoading] = useState<boolean>(false)
  const [exportError, setExportError] = useState<string>('')

  const handleExport = async (exportUrl: string) => {
    setIsExportLoading(true)
    setExportError('')
    await axios
      .get(exportUrl)
      .then(() => {
        window.location.href = exportUrl
        setIsExportModalOpen(false)
      })
      .catch((error: any) => {
        setExportError(error.response.data.message)
      })
      .finally(() => {
        setIsExportLoading(false)
      })
  }

  return (
    <div className='flex flex-wrap justify-end gap-2 mb-3'>
      <AuditButton id={behandling.id} />
      <Button
        onClick={() => setIsExportModalOpen(true)}
        kind='outline'
        size='xsmall'
        icon={
          <span className='flex items-center leading-none'>
            <FileWordIcon aria-hidden className='block' />
          </span>
        }
      >
        Eksportér
      </Button>

      {isExportModalOpen && (
        <Modal
          open={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          header={{ heading: 'Velg eksportmetode' }}
        >
          <Modal.Body>
            {exportError !== '' && <BodyLong>{exportError}</BodyLong>}
            {isExportLoading && (
              <div className='flex w-full justify-center'>
                <Loader size='3xlarge' />
              </div>
            )}
            {!isExportLoading && exportError === '' && (
              <div className='flex gap-2'>
                <Button
                  kind='outline'
                  size='xsmall'
                  icon={
                    <span className='flex items-center leading-none'>
                      <FileWordIcon aria-hidden className='block' />
                    </span>
                  }
                  onClick={async () => {
                    await handleExport(
                      `${env.pollyBaseUrl}/export/behandling?behandlingId=${behandling.id}`
                    )
                  }}
                >
                  Eksport for intern bruk
                </Button>
                <Button
                  kind='outline'
                  size='xsmall'
                  icon={
                    <span className='flex items-center leading-none'>
                      <FileWordIcon aria-hidden className='block' />
                    </span>
                  }
                  disabled={behandling.status !== EBehandlingsStatus.FERDIG}
                  onClick={async () => {
                    await handleExport(
                      `${env.pollyBaseUrl}/export/behandling?behandlingId=${behandling.id}&documentAccess=EXTERNAL`
                    )
                  }}
                >
                  Eksport for ekstern bruk
                </Button>
              </div>
            )}
          </Modal.Body>
        </Modal>
      )}

      {hasAccess && (
        <>
          <Button
            kind='outline'
            size='xsmall'
            icon={
              <span className='flex items-center leading-none'>
                <DocPencilIcon aria-hidden className='block' />
              </span>
            }
            onClick={editBehandling}
          >
            Redigér
          </Button>

          <Button
            kind='outline'
            size='xsmall'
            icon={
              <span className='flex items-center leading-none'>
                <DocPencilIcon aria-hidden className='block' />
              </span>
            }
            onClick={editPolicies}
          >
            Rediger opplysningstyper
          </Button>

          <Button
            kind='outline'
            size='xsmall'
            icon={
              <span className='flex items-center leading-none'>
                <TrashIcon aria-hidden className='block' />
              </span>
            }
            onClick={deleteBehandling}
          >
            Slett
          </Button>
        </>
      )}
    </div>
  )
}
