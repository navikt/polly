'use client'

import { Tabs } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { getInformationTypesBy } from '@/api/InfoTypeApi'
import { EListName } from '@/constants/codelistConstant'
import BehandlingList from '../Behandling/BehandlingList'
import { InfoTypeTable } from '../InformationType/InfoTypeTableSimple'
import { PageHeader } from '../common/PageHeader'
import { ESection } from './BehandlingPage'

export const SystemPage = () => {
  const { systemCode } = useParams<{ systemCode: string }>()

  return (
    <>
      {systemCode && (
        <>
          <PageHeader section={ESection.system} code={systemCode} />

          <Tabs defaultValue='behandlinger'>
            <Tabs.List>
              <Tabs.Tab value='behandlinger' label='Behandlinger' />
              <Tabs.Tab value='opplysningstyper' label='Opplysningstyper' />
            </Tabs.List>
            <Tabs.Panel value='behandlinger'>
              <BehandlingList
                section={ESection.system}
                code={systemCode}
                listName={EListName.SYSTEM}
                isEditable={false}
              />
            </Tabs.Panel>
            <Tabs.Panel value='opplysningstyper'>
              <InfoTypeTable
                title='Opplysningstyper systemet er master for'
                getInfoTypes={async () =>
                  (await getInformationTypesBy({ orgMaster: systemCode })).content
                }
              />
            </Tabs.Panel>
          </Tabs>
        </>
      )}
    </>
  )
}
