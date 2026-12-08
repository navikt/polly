'use client'

import axios from 'axios'
import queryString from 'query-string'
import {
  EBehandlingField,
  EBehandlingState,
  EBehandlingsNivaa,
  EBehandlingsStatus,
  EBehandlingsStatusFilter,
  EIngenPvkArsak,
  IBehandling,
  IBehandlingFormValues,
  IBehandlingShort,
  IPageResponse,
  IRecentEdits,
} from '../constants'
import { env } from '../util/env'
import { mapBool } from '../util/helper-functions'
import { convertLegalBasesToFormValues } from './PolicyApi'

export const getBehandling = async (behandlingId: string) => {
  const data = (await axios.get<IBehandling>(`${env.pollyBaseUrl}/behandling/${behandlingId}`)).data
  data.policies.forEach((p) => (p.process = { ...data, policies: [] })) // TODO: behandling
  return data
}

const getBehandlingerByState = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter,
  extraParams = ''
) => {
  return (
    await axios.get<IPageResponse<IBehandlingShort>>(
      `${env.pollyBaseUrl}/behandling/state?behandlingField=${behandlingField}&behandlingState=${behandlingState}&behandlingsStatus=${behandlingsStatus}${extraParams}`
    )
  ).data.content
}

export const getBehandlingerByStateAndStatus = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter = EBehandlingsStatusFilter.All
) => getBehandlingerByState(behandlingField, behandlingState, behandlingsStatus)

export const getBehandlingerByStateAndStatusForProductArea = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter = EBehandlingsStatusFilter.All,
  productreaId: string
) =>
  getBehandlingerByState(
    behandlingField,
    behandlingState,
    behandlingsStatus,
    `&productAreaId=${productreaId}`
  )

export const getBehandlingerByStateAndStatusForDepartment = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter = EBehandlingsStatusFilter.All,
  departmentCode: string
) =>
  getBehandlingerByState(
    behandlingField,
    behandlingState,
    behandlingsStatus,
    `&nomAvdelingId=${departmentCode}`
  )

export const getBehandlingerByStateAndStatusForSeksjon = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter = EBehandlingsStatusFilter.All,
  seksjonId: string
) =>
  getBehandlingerByState(
    behandlingField,
    behandlingState,
    behandlingsStatus,
    `&seksjonId=${seksjonId}`
  )

export const getBehandlingerByStateAndStatusForNoDepartment = async (
  behandlingField: EBehandlingField,
  behandlingState: EBehandlingState,
  behandlingsStatus: EBehandlingsStatusFilter = EBehandlingsStatusFilter.All
) =>
  getBehandlingerByState(behandlingField, behandlingState, behandlingsStatus, '&noDepartment=true')

export const searchBehandling = async (text: string) => {
  return (
    await axios.get<IPageResponse<IBehandling>>(`${env.pollyBaseUrl}/behandling/search/${text}`)
  ).data
}

export const getBehandlingerByBehandlingsaktivitet = async (behandlingsaktivitet: string) => {
  return (
    await axios.get<IPageResponse<IBehandling>>(
      `${env.pollyBaseUrl}/behandling/behandlingsaktivitet/${behandlingsaktivitet}`
    )
  ).data
}

export const getBehandlingerUtenAvdeling = async () => {
  return (
    await axios.get<IPageResponse<IBehandlingShort>>(`${env.pollyBaseUrl}/behandling/utenavdeling`)
  ).data
}

export const getBehandlingerByDatabehandler = async (databehandlerId: string) => {
  return (
    await axios.get<IPageResponse<IBehandling>>(
      `${env.pollyBaseUrl}/behandling?pageNumber=0&pageSize=200&databehandlerId=${databehandlerId}`
    )
  ).data
}

export const getBehandlingerFor = async (params: {
  team?: string
  productArea?: string
  seksjonId?: string
  documentId?: string
  gdprArticle?: string
  nationalLaw?: string
}) => {
  return (
    await axios.get<IPageResponse<IBehandling>>(
      `${env.pollyBaseUrl}/behandling?${queryString.stringify(params, { skipNull: true })}&pageSize=250`
    )
  ).data
}

export const createBehandling = async (behandling: IBehandlingFormValues) => {
  const body = convertFormValuesToBehandling(behandling)
  return (await axios.post<IBehandling>(`${env.pollyBaseUrl}/behandling`, body)).data
}

export const deleteBehandling = async (behandlingId: string) => {
  return (await axios.delete<IBehandling>(`${env.pollyBaseUrl}/behandling/${behandlingId}`)).data
}

export const updateBehandling = async (behandling: IBehandlingFormValues) => {
  const body = convertFormValuesToBehandling(behandling)
  const data = (
    await axios.put<IBehandling>(`${env.pollyBaseUrl}/behandling/${behandling.id}`, body)
  ).data
  data.policies.forEach((p) => (p.process = { ...data, policies: [] })) // TODO: behandling
  return data
}

export const getRecentEditedBehandlinger = async () => {
  return (await axios.get<IPageResponse<IRecentEdits>>(`${env.pollyBaseUrl}/behandling/myedits`))
    .data.content
}

export const convertBehandlingToFormValues: (
  behandling?: Partial<IBehandling>
) => IBehandlingFormValues = (behandling) => {
  const {
    id,
    behandlingsaktivitet,
    navn,
    formal,
    ytterligereBeskrivelse,
    organisering,
    fellesBehandlingsansvarlig,
    behandlingsgrunnlag,
    gyldigFra,
    gyldigTil,
    brukerAlleOpplysningstyper,
    helautomatiskBehandling,
    benyttesProfilering,
    kiBruk,
    databehandling,
    lagringsbehov,
    pvk,
    status,
    behandlingsNivaa,
    overordnetBehandling,
    underordnetBehandlinger,
    relasjonsDato,
    sistGodkjentAvvikFraOverordnetBehandling,
    avviksBegrunnelse,
    version,
  } = behandling || {}

  return {
    behandlingsgrunnlagOpen: false,
    id: id,
    // Optimistisk låsing: ta vare på versjonen vi leste, slik at den kan sendes ved lagring
    version: version,
    navn: navn || '',
    formal: formal || '',
    ytterligereBeskrivelse: ytterligereBeskrivelse || '',
    behandlingsaktivitet: behandlingsaktivitet?.map((p) => p.code) || [],
    behandlingsNivaa: behandling && behandlingsNivaa ? behandlingsNivaa : EBehandlingsNivaa.VANLIG,
    overordnetBehandling: behandling && overordnetBehandling ? overordnetBehandling : undefined,
    underordnetBehandlinger: behandling && underordnetBehandlinger ? underordnetBehandlinger : [],
    relasjonsDato: relasjonsDato ?? undefined,
    sistGodkjentAvvikFraOverordnetBehandling: sistGodkjentAvvikFraOverordnetBehandling ?? undefined,
    avviksBegrunnelse: avviksBegrunnelse || '',
    organisering: {
      department: organisering?.department?.code || '',
      nomAvdelingId: organisering?.nomAvdelingId || '',
      nomAvdelingNavn: organisering?.nomAvdelingNavn || '',
      seksjoner: organisering?.seksjoner || [],
      fylker: organisering?.fylker || [],
      navKontorer: organisering?.navKontorer || [],
      linja: organisering?.linja.map((sd) => sd.code) || [],
      team: organisering?.team || [],
      system: organisering?.system.map((p) => p.code) || [],
      avsender: organisering?.avsender.map((d) => d.code) || [],
    },
    fellesBehandlingsansvarlig:
      (fellesBehandlingsansvarlig && fellesBehandlingsansvarlig.code) || undefined,
    behandlingsgrunnlag: convertLegalBasesToFormValues(behandlingsgrunnlag),
    gyldigFra: gyldigFra || env.defaultStartDate,
    gyldigTil: gyldigTil || undefined,
    brukerAlleOpplysningstyper: behandling && !!brukerAlleOpplysningstyper,
    helautomatiskBehandling: behandling ? mapBool(helautomatiskBehandling) : false,
    benyttesProfilering: behandling ? mapBool(benyttesProfilering) : false,
    kiBruk: {
      benyttesKi: mapBool(kiBruk?.benyttesKi),
      rolleBeskrivelse: kiBruk?.rolleBeskrivelse || '',
      gjenbrukesPersonopplysninger: mapBool(kiBruk?.gjenbrukesPersonopplysninger),
      gyldigFra: kiBruk?.gyldigFra || undefined,
      gyldigTil: kiBruk?.gyldigTil || undefined,
      modellregId: kiBruk?.modellregId || '',
    },
    databehandling: {
      benyttesDatabehandler: mapBool(databehandling?.benyttesDatabehandler),
      databehandlere: databehandling?.databehandlere || [],
    },
    lagringsbehov: {
      omfattesAvLagringsVedtak: mapBool(lagringsbehov?.omfattesAvLagringsVedtak),
      lagringstidMnd: lagringsbehov?.lagringstidMnd || 0,
      lagresFra: lagringsbehov?.lagresFra || '',
      referanse: lagringsbehov?.referanse || '',
    },
    status: status || EBehandlingsStatus.UNDER_ARBEID,
    pvk: {
      annenBegrunnelse: pvk?.annenBegrunnelse || '',
      behovForPvk: mapBool(pvk?.behovForPvk),
      innfortINav: pvk?.innfortINav || false,
      referanseTilPvk: pvk?.referanseTilPvk || '',
      risikoeier: pvk?.risikoeier || '',
      risikoeierAnsvar: pvk?.risikoeierAnsvar || '',
      begrunnelseForIngenPvk: pvk?.begrunnelseForIngenPvk || [],
    },
    disclosures: [], // TODO: utleveringer
  }
}

const convertFormValuesToBehandling = (values: IBehandlingFormValues) => {
  return {
    id: values.id,
    // Optimistisk låsing: versjonen klienten sist leste. Backend svarer 409 hvis den er utdatert.
    version: values.version,
    navn: values.navn,
    formal: values.formal,
    ytterligereBeskrivelse: values.ytterligereBeskrivelse,
    behandlingsaktivitet: values.behandlingsaktivitet,
    organisering: values.organisering,
    behandlingsNivaa: values.behandlingsNivaa,
    overordnetBehandling:
      values.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET
        ? values.overordnetBehandling?.id
        : undefined,
    underodnetBehandlinger: values.underordnetBehandlinger,
    relasjonsDato: values.relasjonsDato,
    sistGodkjentAvvikFraOverordnetBehandling: values.sistGodkjentAvvikFraOverordnetBehandling,
    avviksBegrunnelse: values.avviksBegrunnelse,
    fellesBehandlingsansvarlig: values.fellesBehandlingsansvarlig
      ? values.fellesBehandlingsansvarlig
      : undefined,
    behandlingsgrunnlag: values.behandlingsgrunnlag ? values.behandlingsgrunnlag : [],
    gyldigFra: values.gyldigFra,
    gyldigTil: values.gyldigTil,
    brukerAlleOpplysningstyper: values.brukerAlleOpplysningstyper,
    helautomatiskBehandling: values.helautomatiskBehandling,
    benyttesProfilering: values.benyttesProfilering,
    kiBruk: {
      benyttesKi: values.kiBruk.benyttesKi,
      rolleBeskrivelse: values.kiBruk.rolleBeskrivelse,
      gjenbrukesPersonopplysninger: values.kiBruk.gjenbrukesPersonopplysninger,
      gyldigFra: values.kiBruk.gyldigFra,
      gyldigTil: values.kiBruk.gyldigTil,
      modellregId: values.kiBruk.modellregId,
    },
    databehandling: {
      benyttesDatabehandler: values.databehandling.benyttesDatabehandler,
      databehandlere: values.databehandling.databehandlere || [],
    },
    lagringsbehov: values.lagringsbehov,
    status: values.status,
    pvk: {
      annenBegrunnelse: values.pvk?.behovForPvk
        ? ''
        : (values.pvk.begrunnelseForIngenPvk || []).filter((r) => r === EIngenPvkArsak.ANNET)
              .length > 0
          ? values.pvk?.annenBegrunnelse
          : '',
      behovForPvk: values.pvk.behovForPvk,
      referanseTilPvk: values.pvk?.behovForPvk ? values.pvk.referanseTilPvk : '',
      innfortINav: values.pvk?.innfortINav,
      risikoeier: values.pvk?.risikoeier,
      risikoeierAnsvar: values.pvk?.risikoeierAnsvar,
      begrunnelseForIngenPvk: values.pvk.begrunnelseForIngenPvk || [],
    },
  }
}

export const searchBehandlingOptions = async (searchParam: string, kunOverordnet?: boolean) => {
  if (searchParam && searchParam.length > 2) {
    const behandlinger = (await searchBehandling(searchParam)).content.filter(
      (behandling: IBehandling) => {
        if (kunOverordnet === true) {
          return behandling.behandlingsNivaa === EBehandlingsNivaa.OVERORDNET
        } else {
          return true
        }
      }
    )
    if (behandlinger && behandlinger.length) {
      return behandlinger.map((behandling) => {
        return {
          value: behandling.id,
          label:
            'B' +
            behandling.behandlingsnummer +
            ' ' +
            behandling.behandlingsaktivitet[0].shortName +
            ': ' +
            behandling.navn,
          ...behandling,
          behandlingShort: {
            id: behandling.id,
            navn: behandling.navn,
            behandlingsnummer: behandling.behandlingsnummer,
            formal: behandling.formal,
            behandlingsaktivitet: behandling.behandlingsaktivitet,
            organisering: behandling.organisering,
            status: behandling.status,
            gyldigTil: behandling.gyldigTil,
            fellesBehandlingsansvarlig: behandling.fellesBehandlingsansvarlig,
            changeStamp: behandling.changeStamp,
            behandlingsNivaa: behandling.behandlingsNivaa,
          } as IBehandlingShort,
        }
      })
    }
  }
  return []
}
