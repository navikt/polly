import { ESection } from '@/components/mainPages/BehandlingPage'
import { TNavigateFunction } from '@/util/router'
import { EBehandlingField, EBehandlingState, EBehandlingsStatusFilter } from '../constants'

type TPieChartSliceOptions = {
  behandlingField: EBehandlingField
  behandlingState: EBehandlingState
  behandlingStatus: EBehandlingsStatusFilter
  navigate: TNavigateFunction
  type?: ESection
  id?: string
  departmentCode?: string
  noDepartment?: boolean
}

export const clickOnPieChartSlice = (options: TPieChartSliceOptions) => () => {
  const {
    behandlingField,
    behandlingState,
    behandlingStatus,
    navigate,
    type,
    id,
    departmentCode,
    noDepartment,
  } = options
  if (noDepartment)
    navigate(
      `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?noDepartment=true`
    )
  else if (!type) navigate(`/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}`)
  else if (type === ESection.department)
    navigate(
      `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?department=${id}`
    )
  else if (type === ESection.seksjon)
    navigate(
      `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?seksjon=${id}${departmentCode ? `&department=${departmentCode}` : ''}`
    )
  else
    navigate(
      `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?productarea=${id}`
    )
}
