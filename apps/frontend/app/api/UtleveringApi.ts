'use client'

import axios from 'axios'
import { ICode } from '@/constants/codelistConstant'
import { IOrganisering, IPageResponse, IUtlevering, IUtleveringFormValues } from '../constants'
import { env } from '../util/env'
import { mapBool } from '../util/helper-functions'
import { convertLegalBasesToFormValues } from './PolicyApi'

export const getUtlevering = async (utleveringId: string) => {
  return (await axios.get<IUtlevering>(`${env.pollyBaseUrl}/utlevering/${utleveringId}`)).data
}

export const getUtleveringSummaries = async () => {
  return (
    await axios.get<IPageResponse<IUtleveringSummary>>(`${env.pollyBaseUrl}/utlevering/summary`)
  ).data
}

export const getUtleveringerByMottaker = async (mottaker: string) => {
  return (
    await axios.get<IPageResponse<IUtlevering>>(
      `${env.pollyBaseUrl}/utlevering?mottaker=${mottaker}`
    )
  ).data.content
}

export const getUtleveringerByBehandlingId = async (behandlingId: string) => {
  return (
    await axios.get<IPageResponse<IUtlevering>>(
      `${env.pollyBaseUrl}/utlevering?behandlingId=${behandlingId}`
    )
  ).data.content
}

export const getUtleveringerByOpplysningstypeId = async (opplysningstypeId: string) => {
  return (
    await axios.get<IPageResponse<IUtlevering>>(
      `${env.pollyBaseUrl}/utlevering?opplysningstypeId=${opplysningstypeId}`
    )
  ).data.content
}

export const getUtleveringByAvdeling = async (avdeling: string) => {
  return (
    await axios.get<IPageResponse<IUtlevering>>(
      `${env.pollyBaseUrl}/utlevering/avdeling/${avdeling}`
    )
  ).data
}

export const getUtleveringByTeam = async (team: string) => {
  return (
    await axios.get<IPageResponse<IUtlevering>>(`${env.pollyBaseUrl}/utlevering/team/${team}`)
  ).data
}

export const createUtlevering = async (utlevering: IUtleveringFormValues) => {
  const body = convertFormValuesToUtlevering(utlevering)
  return (await axios.post<IUtlevering>(`${env.pollyBaseUrl}/utlevering`, body)).data
}

export const updateUtlevering = async (utlevering: IUtleveringFormValues) => {
  const body = convertFormValuesToUtlevering(utlevering)
  return (await axios.put<IUtlevering>(`${env.pollyBaseUrl}/utlevering/${body.id}`, body)).data
}

export const deleteUtlevering = async (utleveringId: string) => {
  return (await axios.delete<IUtlevering>(`${env.pollyBaseUrl}/utlevering/${utleveringId}`)).data
}

const convertFormValuesToUtlevering = (values: IUtleveringFormValues) => {
  return {
    id: values.id,
    // Optimistisk låsing: versjonen klienten sist leste. Backend svarer 409 hvis den er utdatert.
    version: values.version,
    mottaker: values.mottaker,
    navn: values.navn,
    formal: values.formal,
    ytterligereBeskrivelse: values.ytterligereBeskrivelse,
    dokumentId: values.document?.id,
    behandlingsgrunnlag: values.legalBases ? values.legalBases : [],
    gyldigFra: values.gyldigFra,
    gyldigTil: values.gyldigTil,
    behandlingIder:
      values.behandlingIder.length > 0
        ? values.behandlingIder
        : values.processes.map((p) => p.id) || [],
    opplysningstypIder: values.informationTypes ? values.informationTypes.map((i) => i.id) : [],
    utenforEuEos: {
      utleveresPersonopplysningerUtenforEuEos: mapBool(
        values.utenforEuEos.utleveresPersonopplysningerUtenforEuEos
      ),
      land: values.utenforEuEos.land,
      trygdeavtalereferanse: values.utenforEuEos.trygdeavtalereferanse,
      trygdeomrade: values.utenforEuEos.trygdeomrade,
    },
    p360Saksnummer: values.p360Saksnummer,
    thirdCountryReceiver: mapBool(values.thirdCountryReceiver),
    unntakTaushetspliktVurdert: mapBool(values.unntakTaushetspliktVurdert),
    unntakTaushetspliktBeskrivelse: values.unntakTaushetspliktBeskrivelse,
    team: values.team,
    avdeling: values.avdeling,
    nomAvdelingId: values.nomAvdelingId,
    nomAvdelingNavn: values.nomAvdelingNavn,
  }
}

export const convertUtleveringToFormValues: (utlevering: IUtlevering) => IUtleveringFormValues = (
  utlevering
): IUtleveringFormValues => {
  return {
    id: utlevering.id,
    // Optimistisk låsing: ta vare på versjonen vi leste, slik at den kan sendes ved lagring
    version: utlevering.version,
    mottaker: utlevering.mottaker.code || '',
    navn: utlevering.navn || '',
    formal: utlevering ? utlevering.formal : '',
    ytterligereBeskrivelse: utlevering.ytterligereBeskrivelse || '',
    document: utlevering.dokument
      ? {
          name: utlevering.dokument.name,
          description: utlevering.dokument.description,
          dataAccessClass: utlevering.dokument.dataAccessClass
            ? utlevering.dokument.dataAccessClass.code
            : '',
          informationTypes: utlevering.dokument.informationTypes,
          version: utlevering.dokument.version,
        }
      : undefined,
    legalBases: convertLegalBasesToFormValues(utlevering?.behandlingsgrunnlag || []),
    legalBasesOpen: false,
    gyldigFra: utlevering.gyldigFra || undefined,
    gyldigTil: utlevering.gyldigTil || undefined,
    processes: utlevering.behandlinger || [],
    informationTypes: utlevering.opplysningstyper || [],
    utenforEuEos: {
      utleveresPersonopplysningerUtenforEuEos: mapBool(
        utlevering.utenforEuEos.utleveresPersonopplysningerUtenforEuEos
      ),
      land: utlevering.utenforEuEos.land || [],
      trygdeavtalereferanse: utlevering.utenforEuEos.trygdeavtalereferanse || '',
      trygdeomrade: utlevering.utenforEuEos.trygdeomrade || '',
    },
    team: utlevering.team || [],
    avdeling: utlevering?.avdeling?.code || '',
    nomAvdelingId: utlevering?.nomAvdelingId || '',
    nomAvdelingNavn: utlevering?.nomAvdelingNavn || '',
    behandlingIder: utlevering.behandlingIder || [],
    p360Saksnummer: utlevering.p360Saksnummer || '',
    thirdCountryReceiver: mapBool(utlevering.thirdCountryReceiver),
    unntakTaushetspliktVurdert: mapBool(utlevering.unntakTaushetspliktVurdert),
    unntakTaushetspliktBeskrivelse: utlevering.unntakTaushetspliktBeskrivelse || '',
  }
}

export interface IUtleveringSummary {
  id: string
  navn: string
  mottaker: ICode
  behandlinger: {
    id: string
    navn: string
    behandlingsnummer: number
    behandlingsaktivitet: ICode[]
  }[]
  behandlingsgrunnlagAntall: number
  affiliation: IOrganisering
}
