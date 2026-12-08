'use client'

import { Heading, Tabs } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getDashboard } from '@/api/DashboardApi'
import { getInformationTypesBy } from '@/api/InfoTypeApi'
import { EBehandlingsStatusFilter, IProductAreaDashCount } from '@/constants'
import BehandlingList from '../Behandling/BehandlingList'
import Charts from '../Charts/Charts'
import { InfoTypeTable } from '../InformationType/InfoTypeTableSimple'
import { PageHeader } from '../common/PageHeader'
import { ESection } from '../mainPages/BehandlingPage'

export const ProductAreaPage = () => {
  const [isLoading, setIsLoading] = useState(true)
  const [chartData, setChartData] = useState<IProductAreaDashCount>()
  const { productAreaId } = useParams<{ productAreaId: string }>()

  useEffect(() => {
    ;(async () => {
      setIsLoading(true)
      const response = await getDashboard(EBehandlingsStatusFilter.All)

      if (response)
        setChartData(response.productAreas.find((p) => p.productAreaId === productAreaId))

      setIsLoading(false)
    })()
  }, [productAreaId])

  return (
    <>
      {productAreaId && (
        <>
          <PageHeader section={ESection.productarea} code={productAreaId} />

          <Tabs defaultValue='behandlinger'>
            <Tabs.List>
              <Tabs.Tab value='behandlinger' label='Behandlinger' />
              <Tabs.Tab value='opplysningstyper' label='Opplysningstyper' />
              {!isLoading && chartData && <Tabs.Tab value='dashboard' label='Dashboard' />}
            </Tabs.List>
            <Tabs.Panel value='behandlinger'>
              <BehandlingList
                section={ESection.productarea}
                code={productAreaId}
                isEditable={false}
              />
            </Tabs.Panel>
            <Tabs.Panel value='Opplysningstyper'>
              <InfoTypeTable
                title='Opplysningstyper'
                getInfoTypes={async () =>
                  (await getInformationTypesBy({ productArea: productAreaId })).content
                }
              />
            </Tabs.Panel>

            {!isLoading && chartData && (
              <Tabs.Panel value='dashboard'>
                <div className='mb-60'>
                  <Heading size='small' level='2'>
                    Oversikt
                  </Heading>
                  <Charts
                    chartData={chartData}
                    behandlingStatus={EBehandlingsStatusFilter.All}
                    type={ESection.productarea}
                    productAreaId={productAreaId}
                  />
                </div>
              </Tabs.Panel>
            )}
          </Tabs>
        </>
      )}
    </>
  )
}
