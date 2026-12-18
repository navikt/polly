import axios from 'axios'
import { EBehandlingsStatusFilter, IDashboardData } from '../constants'
import { env } from '../util/env'

export const getDashboard = async (filter: EBehandlingsStatusFilter) => {
  return (await axios.get<IDashboardData>(`${env.pollyBaseUrl}/dash?filter=${filter}`)).data
}
