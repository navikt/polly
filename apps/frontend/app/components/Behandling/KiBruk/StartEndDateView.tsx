import moment from 'moment'
import { FunctionComponent } from 'react'
import { IKiBruk } from '../../../constants'

type TProps = {
  aiUsageDescription: IKiBruk
}

const StartEndDateView: FunctionComponent<TProps> = (props) => {
  const { aiUsageDescription } = props
  const startDate = aiUsageDescription.gyldigFra
    ? moment(aiUsageDescription.gyldigFra).locale('nb')
    : undefined
  const endDate = aiUsageDescription.gyldigTil
    ? moment(aiUsageDescription.gyldigTil).locale('nb')
    : undefined

  const startDateView: string = startDate?.locale('nb').format('ll') || 'Uavklart'
  const endDateView: string = endDate?.locale('nb').format('ll') || 'Uavklart'

  const dateView =
    startDate === undefined && endDate === undefined
      ? 'Ingen dato satt'
      : `${startDateView} - ${endDateView}`

  return <span>{dateView}</span>
}

export default StartEndDateView
