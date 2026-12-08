import _ from 'lodash'
import { ILagringsbehov } from '../../constants'

interface ILagringsbehovViewProps {
  lagringsbehov?: Pick<ILagringsbehov, 'lagringstidMnd' | 'lagresFra'>
}

export const LagringsbehovView = (props: ILagringsbehovViewProps) => {
  const { lagringsbehov } = props
  const retentionYears = Math.floor((lagringsbehov?.lagringstidMnd || 0) / 12)
  const retentionMonths = (lagringsbehov?.lagringstidMnd || 0) - retentionYears * 12
  const retainedYearsOrMonths = !!retentionYears || !!retentionMonths
  const retainedYearsAndMonths = !!retentionYears && !!retentionMonths

  if (!retainedYearsOrMonths) {
    return null
  }

  return (
    <span>
      <span>{retainedYearsOrMonths && 'Lagres i '} </span>
      <span>{!!retentionYears && `${retentionYears} år`} </span>
      <span>{retainedYearsAndMonths && '  og '} </span>
      <span>{!!retentionMonths && `${retentionMonths} måneder`} </span>
      <span> fra </span>
      <span>{_.lowerFirst(lagringsbehov?.lagresFra)}</span>
    </span>
  )
}
