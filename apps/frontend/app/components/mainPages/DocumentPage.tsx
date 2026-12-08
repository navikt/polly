'use client'

import { DocPencilIcon, PlusCircleIcon, TrashIcon } from '@navikt/aksel-icons'
import { Alert, BodyLong, Heading, Label, Tabs } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useContext, useEffect, useState } from 'react'
import { getBehandlingerFor } from '@/api/BehandlingApi'
import { deleteDocument, getDocument, getDocumentByPageAndPageSize } from '@/api/DocumentApi'
import { getAll } from '@/api/GetAllApi'
import { IBehandling, IDocument } from '@/constants'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { useNavigate } from '@/util/router'
import { AuditButton } from '../admin/audit/AuditButton'
import AlphabeticList from '../common/AlphabeticList'
import Button from '../common/Button/CustomButton'
import DocumentMetadata from '../document/DocumentMetadata'
import DeleteDocumentModal from '../document/component/DeleteDocumentModal'
import DocumentBehandlingerTable from '../document/component/DocumentBehandlingerTable'

const renderTextWithLabel = (label: string, text: string) => (
  <div className='mt-10 max-w-[100ch]'>
    <Label>{label}</Label>
    <BodyLong className='wrap-break-word'>{text}</BodyLong>
  </div>
)

const DocumentPage = () => {
  const user: IUserContext = useContext(UserContext)

  const params = useParams<{ id?: string }>()
  const navigate = useNavigate()

  const [currentDocument, setCurrentDocument] = useState<IDocument | undefined>()
  const documentId = params.id
  const [isDeleteModalVisible, setDeleteModalVisibility] = useState(false)
  const [documentUsages, setDocumentUsages] = useState<IBehandling[]>()
  const [errorMessage, setErrorMessage] = useState<string>()
  const [activeKey, setActiveKey] = useState<string>('containsInformationType')
  const [documents, setDocuments] = useState<IDocument[]>([])

  useEffect(() => {
    ;(async () => {
      setDocuments(await getAll(getDocumentByPageAndPageSize)())
    })()
  }, [])

  const handleDelete = () => {
    if (documentId) {
      deleteDocument(documentId)
        .then(() => {
          setCurrentDocument(undefined)
          setDeleteModalVisibility(false)
          navigate('/document')
        })
        .catch((e) => {
          setErrorMessage(e.message)
        })
    }
  }

  useEffect(() => {
    ;(async () => {
      setErrorMessage('')
      if (documentId) {
        const res = await getDocument(documentId)
        setDocumentUsages((await getBehandlingerFor({ documentId })).content)
        setCurrentDocument(res)
        if (params.id !== documentId) navigate(`/document/${documentId}`)
      } else {
        setCurrentDocument(undefined)
        if (params.id) navigate('/document')
      }
    })()
  }, [documentId])

  return (
    <>
      <>
        <div className='w-full'>
          <Heading size='large'>Dokumenter</Heading>
        </div>
        <div className='mt-2.5 flex justify-end'>
          {user.canWrite() && (
            <div className='flex items-center'>
              {currentDocument && <AuditButton id={currentDocument.id} />}

              {currentDocument && (
                <Button
                  icon={
                    <span className='flex items-center leading-none'>
                      <TrashIcon aria-hidden className='block' />
                    </span>
                  }
                  kind='outline'
                  size='xsmall'
                  onClick={() => setDeleteModalVisibility(true)}
                  marginLeft
                >
                  Slett
                </Button>
              )}

              {currentDocument && (
                <Button
                  icon={
                    <span className='flex items-center leading-none'>
                      <DocPencilIcon aria-hidden className='block' />
                    </span>
                  }
                  kind='outline'
                  size='xsmall'
                  onClick={() => navigate(`/document/${currentDocument.id}/edit`)}
                  marginLeft
                >
                  Redigér
                </Button>
              )}

              <Button
                kind='outline'
                size='xsmall'
                startEnhancer={
                  <span className='flex items-center leading-none'>
                    <PlusCircleIcon aria-hidden className='block' />
                  </span>
                }
                onClick={() => navigate('/document/create')}
                marginLeft
              >
                Opprett ny
              </Button>
            </div>
          )}
        </div>
        {!currentDocument && (
          <AlphabeticList
            items={documents.map((d) => ({ id: d.id, label: d.name }))}
            baseUrl={'/document/'}
            columns={1}
          />
        )}
        {currentDocument && (
          <div className='mt-1.25 p-1.25'>
            {renderTextWithLabel('Navn', currentDocument.name)}
            {renderTextWithLabel('Beskrivelse', currentDocument.description)}
            {renderTextWithLabel(
              'Datatilgangsklasse',
              currentDocument.dataAccessClass
                ? currentDocument.dataAccessClass.shortName
                : 'Ikke angitt'
            )}
          </div>
        )}

        {currentDocument && (
          <Tabs value={activeKey} onChange={(val) => setActiveKey(val as string)}>
            <Tabs.List>
              <Tabs.Tab value='containsInformationType' label='Inneholder opplysningstyper' />
              {documentUsages && documentUsages.length > 0 && (
                <Tabs.Tab value='containsProcesses' label='Brukes i behandlinger' />
              )}
            </Tabs.List>

            <Tabs.Panel value='containsInformationType'>
              <DocumentMetadata document={currentDocument} />
            </Tabs.Panel>

            {documentUsages && documentUsages.length > 0 && (
              <Tabs.Panel value='containsProcesses'>
                <DocumentBehandlingerTable documentUsages={documentUsages} />
              </Tabs.Panel>
            )}
          </Tabs>
        )}

        {errorMessage && <Alert variant='error'>{errorMessage}</Alert>}
      </>

      <DeleteDocumentModal
        title='Bekreft sletting'
        documentName={currentDocument?.name as string}
        isOpen={isDeleteModalVisible}
        submit={handleDelete}
        onClose={() => setDeleteModalVisibility(false)}
        documentUsageCount={documentUsages?.length}
      />
    </>
  )
}

export default DocumentPage
