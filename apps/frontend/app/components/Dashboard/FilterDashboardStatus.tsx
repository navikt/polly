'use client'

import { Label, Select } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { ChangeEvent, useState } from 'react'
import { TNavigateFunction, useNavigate } from '@/util/router'
import { EBehandlingsStatusFilter } from '../../constants'

interface IFilterDashboardStatusProps {
  setFilter: React.Dispatch<React.SetStateAction<EBehandlingsStatusFilter>>
}

export const FilterDashboardStatus = (props: IFilterDashboardStatusProps) => {
  const { setFilter } = props
  const navigate: TNavigateFunction = useNavigate()
  const { processStatus: behandlingStatus } = useParams<{
    processStatus: EBehandlingsStatusFilter
  }>()
  const [selectValue, setSelectValue] = useState<string>(
    behandlingStatus ? (behandlingStatus as EBehandlingsStatusFilter) : EBehandlingsStatusFilter.All
  )

  return (
    <div className='w-full flex flex-row gap-4 mt-4'>
      <div className='self-center'>
        <Label className='mr-4'>Filtrer på status</Label>
      </div>
      <div className='w-60'>
        <Select
          value={selectValue}
          label='Filtrer på status'
          hideLabel
          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
            const value = event.target.value
            navigate(`/dashboard/${value}`)
            setFilter(value as EBehandlingsStatusFilter)
            setSelectValue(value)
          }}
        >
          <option value={EBehandlingsStatusFilter.All}>Alle</option>
          <option value={EBehandlingsStatusFilter.UNDER_ARBEID}>Under arbeid</option>
          <option value={EBehandlingsStatusFilter.TRENGER_REVISJON}>Trenger revidering</option>
          <option value={EBehandlingsStatusFilter.FERDIG}>Fullført</option>
        </Select>
      </div>
    </div>
  )
}
