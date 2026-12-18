'use client'

import { Heading, Tabs } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getDashboard } from '@/api/DashboardApi'
import { EBehandlingsStatusFilter, ISeksjonDashCount } from '@/constants'
import BehandlingList from '../Behandling/BehandlingList'
import Charts from '../Charts/Charts'
import { PageHeader } from '../common/PageHeader'
import { ESection } from './BehandlingPage'

export const SectionPage = () => {
  const [isLoading, setIsLoading] = useState(true)
  const [chartData, setChartData] = useState<ISeksjonDashCount>()
  const { seksjonId } = useParams<{ seksjonId: string }>()

  useEffect(() => {
    ;(async () => {
      setIsLoading(true)
      const response = await getDashboard(EBehandlingsStatusFilter.All)

      if (response) setChartData(response.seksjoner.find((s) => s.seksjonId === seksjonId))

      setIsLoading(false)
    })()
  }, [seksjonId])

  return (
    <>
      {seksjonId && (
        <>
          <PageHeader section={ESection.seksjon} code={seksjonId} />

          <Tabs defaultValue='behandlinger'>
            <Tabs.List>
              <Tabs.Tab value='behandlinger' label='Behandlinger' />
              {!isLoading && chartData && <Tabs.Tab value='dashboard' label='Dashboard' />}
            </Tabs.List>
            <Tabs.Panel value='behandlinger'>
              <BehandlingList
                section={ESection.seksjon}
                seksjonFilter={seksjonId}
                code={seksjonId}
                isEditable={false}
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
                    type={ESection.seksjon}
                    seksjonId={seksjonId}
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
