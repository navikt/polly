'use client'

import { Heading, Loader } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getDashboard } from '@/api/DashboardApi'
import { EBehandlingsStatusFilter, IDashboardData } from '@/constants'
import Charts from '../Charts/Charts'
import Departments from '../Dashboard/Departments'
import { FilterDashboardStatus } from '../Dashboard/FilterDashboardStatus'

export const DashboardPage = () => {
  const [dashboardData, setDashboardData] = useState<IDashboardData>()
  const { filterName: behandlingStatus } = useParams<{ filterName: EBehandlingsStatusFilter }>()
  const [dashboardStatus, setDashboardStatus] = useState<EBehandlingsStatusFilter>(
    behandlingStatus ? (behandlingStatus as EBehandlingsStatusFilter) : EBehandlingsStatusFilter.All
  )

  useEffect(() => {
    ;(async () => {
      setDashboardData(await getDashboard(dashboardStatus))
    })()
  }, [dashboardStatus])

  return (
    <div className='mb-12 flex flex-wrap'>
      <div className='flex flex-col w-full gap-2'>
        <Heading size='large'>Dashboard</Heading>
        <FilterDashboardStatus setFilter={setDashboardStatus} />
      </div>

      {dashboardData && (
        <div className='w-full mt-6'>
          <Heading size='medium' className='mb-2'>
            Avdelinger
          </Heading>
          <Departments data={dashboardData} />
        </div>
      )}
      {dashboardData && (
        <div className='w-full mt-6'>
          <Heading size='medium' className='mb-4'>
            Behandlingsstatistikk (ikke inkludert NAV som databehandler)
          </Heading>
          <Charts chartData={dashboardData.all} behandlingStatus={dashboardStatus} />
        </div>
      )}
      {!dashboardData && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}
    </div>
  )
}
