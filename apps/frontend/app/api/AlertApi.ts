'use client'

import axios from 'axios'
import {
  EAlertEventLevel,
  EAlertEventType,
  IAlertEvent,
  IBehandlingAlert,
  IInformationTypeAlert,
  IPageResponse,
  IUtleveringAlert,
} from '../constants'
import { env } from '../util/env'

export const getAlertForInformationType = async (informationTypeId: string) => {
  return (
    await axios.get<IInformationTypeAlert>(
      `${env.pollyBaseUrl}/alert/informationtype/${informationTypeId}`
    )
  ).data
}

export const getAlertForBehandling = async (behandlingId: string) => {
  return (await axios.get<IBehandlingAlert>(`${env.pollyBaseUrl}/alert/process/${behandlingId}`))
    .data
}

export const getAlertForUtlevering = async (utleveringId: string) => {
  // TODO: /alert/utlevering
  return (await axios.get<IUtleveringAlert>(`${env.pollyBaseUrl}/alert/disclosure/${utleveringId}`))
    .data
}

export const getAlertEvents = async (
  page: number,
  count: number,
  type?: EAlertEventType,
  level?: EAlertEventLevel,
  behandlingId?: string,
  informationTypeId?: string,
  disclosureId?: string // TODO: utleveringId
) => {
  return (
    await axios.get<IPageResponse<IAlertEvent>>(
      `${env.pollyBaseUrl}/alert/events?pageNumber=${page}&pageSize=${count}` +
        (type ? `&type=${type}` : '') +
        (level ? `&level=${level}` : '') +
        (behandlingId ? `&processId=${behandlingId}` : '') +
        (informationTypeId ? `&informationTypeId=${informationTypeId}` : '') +
        (disclosureId ? `&disclosureId=${disclosureId}` : '') // TODO: utleveringId
    )
  ).data
}
