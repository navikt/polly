import {
  EBehandlingField,
  EBehandlingState,
  EBehandlingsStatusFilter,
  ICounter,
} from '../../constants'
import { chartColor } from '../../util/theme'
import { Chart } from './Chart'

const chartSize = 80

type TTriChartProps = {
  title: string
  header?: string
  counter: ICounter
  behandlingField: EBehandlingField
  behandlingStatus: EBehandlingsStatusFilter
  onClickPieChartSlice: (
    behandlingField: EBehandlingField,
    behandlingState: EBehandlingState,
    behandlingStatus: EBehandlingsStatusFilter
  ) => () => void
}

const TriChart = (props: TTriChartProps) => {
  const { counter, title, header, behandlingField, behandlingStatus, onClickPieChartSlice } = props

  return (
    <Chart
      chartTitle={title}
      headerTitle={header}
      size={chartSize}
      data={[
        {
          label: 'Ja',
          size: counter.yes,
          color: chartColor.generalBlue,
          onClick: onClickPieChartSlice(behandlingField, EBehandlingState.YES, behandlingStatus),
        },
        {
          label: 'Nei',
          size: counter.no,
          color: chartColor.generalMustard,
          onClick: onClickPieChartSlice(behandlingField, EBehandlingState.NO, behandlingStatus),
        },
        {
          label: 'Uavklart',
          size: counter.unknown,
          color: chartColor.generalRed,
          onClick: onClickPieChartSlice(
            behandlingField,
            EBehandlingState.UNKNOWN,
            behandlingStatus
          ),
        },
      ]}
    />
  )
}

export default TriChart
