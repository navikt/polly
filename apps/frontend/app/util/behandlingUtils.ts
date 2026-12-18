'use client'

import { isEqual } from 'lodash'
import queryString from 'query-string'
import { Dispatch, SetStateAction } from 'react'
import { deleteBehandling, getBehandling, updateBehandling } from '@/api/BehandlingApi'
import {
  createPolicies,
  createPolicy,
  deletePoliciesByBehandlingId,
  deletePolicy,
  updatePolicy,
} from '@/api/PolicyApi'
import {
  convertUtleveringToFormValues,
  getUtleveringerByBehandlingId,
  updateUtlevering,
} from '@/api/UtleveringApi'
import { ESection } from '@/components/mainPages/BehandlingPage'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  ELegalBasesUse,
  IAddDocumentToBehandlingFormValues,
  IBehandling,
  IBehandlingFormValues,
  IBehandlingShort,
  IPolicy,
  IPolicyFormValues,
} from '@/constants'
import { CONFLICT_MESSAGE, isConflictError } from './optimisticLocking'
import { generatePath } from './router'

export const behandlingPath = '/behandling/:section/:code/:behandlingId'
export const behandlingPathNoId = '/behandling/:section/:code/'

export const sortBehandling = (list: IBehandlingShort[]) =>
  list.sort((p1, p2) => p1.navn.localeCompare(p2.navn, 'nb'))

export const handleDeleteBehandling = async (
  behandlingToDelete: IBehandling,
  behandlingList: IBehandlingShort[],
  setBehandlingList: (value: IBehandlingShort[]) => void,
  setErrorBehandlingModal: (value: string) => void
): Promise<boolean> => {
  try {
    await deleteBehandling(behandlingToDelete.id)
    setBehandlingList(
      sortBehandling(
        behandlingList.filter(
          (behandling: IBehandlingShort) => behandling.id !== behandlingToDelete.id
        )
      )
    )
    setErrorBehandlingModal('')
    return true
  } catch (error: any) {
    if (error.response.data.message.includes('utlevering(er)')) {
      setErrorBehandlingModal('Du kan ikke slette behandlinger med eksisterende utleveringer.')
      return false
    }
    setErrorBehandlingModal(error.response.data.message)
    return false
  }
}

export const handleEditBehandling = async (
  values: IBehandlingFormValues,
  currentBehandling: IBehandling | undefined,
  setCurrentBehandling: Dispatch<SetStateAction<IBehandling | undefined>>,
  behandlingList: IBehandlingShort[],
  setBehandlingList: (value: IBehandlingShort[]) => void,
  getBehandlingById: (id: string) => Promise<void>,
  setErrorBehandlingModal: (value: string) => void,
  code: string,
  setMovedBehandlingLink: (value: string) => void,
  setMovedBehandlingNavn: (value: string) => void,
  overordnetOgVanligBehandlingList?: IBehandlingShort[],
  setOverordnetOgVanligBehandlingList?: (value: IBehandlingShort[]) => void
): Promise<boolean> => {
  try {
    const updatedBehandling = await updateBehandling(values)
    if (
      code !== updatedBehandling.behandlingsaktivitet[0].code ||
      (currentBehandling?.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET &&
        updatedBehandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET) ||
      (currentBehandling?.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
        updatedBehandling.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET)
    ) {
      setMovedBehandlingLink(`/behandling/${updatedBehandling.id}`)
      setMovedBehandlingNavn(
        `${updatedBehandling.behandlingsaktivitet[0].shortName}: B${updatedBehandling.behandlingsnummer} ${updatedBehandling.navn}`
      )
      setBehandlingList(
        behandlingList.filter((behandling) => behandling.id !== updatedBehandling.id)
      )
      setCurrentBehandling(undefined)
      const url = new URL(window.location.href)
      if (updatedBehandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET) {
        url.searchParams.delete('underordnetBehandlingId')
        window.history.replaceState(null, '', url)
      } else {
        const pathSegments = url.pathname.split('/').filter(Boolean)
        if (pathSegments.at(-1) === updatedBehandling.id) {
          pathSegments.pop()
          url.pathname = `/${pathSegments.join('/')}/`
          window.history.replaceState(null, '', url)
        }
      }

      if (
        code === updatedBehandling.behandlingsaktivitet[0].code &&
        currentBehandling?.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
        updatedBehandling.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET &&
        overordnetOgVanligBehandlingList &&
        setOverordnetOgVanligBehandlingList
      ) {
        setOverordnetOgVanligBehandlingList([
          ...overordnetOgVanligBehandlingList,
          updatedBehandling as IBehandlingShort,
        ])
      }
    } else {
      const utleveringer = await getUtleveringerByBehandlingId(updatedBehandling.id)
      const removedUtleveringer = utleveringer.filter(
        (utlevering) => !values.disclosures.map((value) => value.id).includes(utlevering.id)
      )
      const addedUtleveringer = values.disclosures.filter(
        (utlevering) => !utleveringer.map((value) => value.id).includes(utlevering.id)
      )
      removedUtleveringer.forEach((utlevering) =>
        updateUtlevering(
          convertUtleveringToFormValues({
            ...utlevering,
            behandlingIder: [
              ...utlevering.behandlingIder.filter(
                (behandling) => behandling !== updatedBehandling.id
              ),
            ],
          })
        )
      )
      addedUtleveringer.forEach((utlevering) =>
        updateUtlevering(
          convertUtleveringToFormValues({
            ...utlevering,
            behandlingIder: [...utlevering.behandlingIder, updatedBehandling.id],
          })
        )
      )
      setCurrentBehandling(updatedBehandling)
      setBehandlingList(
        sortBehandling([
          ...behandlingList.filter((behandling) => behandling.id !== updatedBehandling.id),
          updatedBehandling,
        ])
      )
    }

    return true
  } catch (error: any) {
    console.debug(error)
    if (isConflictError(error)) {
      // Optimistisk låsing: behandlingen er endret av en annen bruker.
      // Ikke overskriv i stillhet - vis melding og hent inn gjeldende data på nytt.
      setErrorBehandlingModal(CONFLICT_MESSAGE)
      if (values.id) {
        await getBehandlingById(values.id)
      }
    }
    return false
  }
}

export const handleCreatePolicy = async (
  values: IPolicyFormValues,
  currentBehandling: IBehandling | undefined,
  getBehandlingById: (id: string) => Promise<void>,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!values || !currentBehandling) return false

  try {
    const policy: IPolicy = await createPolicy(values)
    await getBehandlingById(policy.process.id)
    setErrorPolicyModal(null)
    return true
  } catch (error: any) {
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleEditPolicy = async (
  values: IPolicyFormValues,
  currentBehandling: IBehandling | undefined,
  setCurrentBehandling: (value: IBehandling) => void,
  setErrorPolicyModal: (value: string | null) => void,
  getBehandlingById: (id: string) => Promise<void>
) => {
  try {
    const updatedPolicy: IPolicy = await updatePolicy(values)
    if (currentBehandling) {
      setCurrentBehandling({
        ...currentBehandling,
        policies: [
          ...currentBehandling.policies.filter((policy: IPolicy) => policy.id !== updatedPolicy.id),
          updatedPolicy,
        ],
      })
      setErrorPolicyModal(null)
    }
    return true
  } catch (error: any) {
    if (isConflictError(error)) {
      // Optimistisk låsing: opplysningstypen i behandlingen er endret av en annen bruker.
      setErrorPolicyModal(CONFLICT_MESSAGE)
      if (currentBehandling) {
        await getBehandlingById(currentBehandling.id)
      }
      return false
    }
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleDeletePolicy = async (
  policyToDelete: IPolicy,
  currentBehandling: IBehandling | undefined,
  setCurrentBehandling: (value: IBehandling) => void,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!policyToDelete) return false
  try {
    await deletePolicy(policyToDelete.id)
    if (currentBehandling) {
      setCurrentBehandling({
        ...currentBehandling,
        policies: [
          ...currentBehandling.policies.filter(
            (policy: IPolicy) => policy.id !== policyToDelete.id
          ),
        ],
      })
      setErrorPolicyModal(null)
    }
    return true
  } catch (error: any) {
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleDeleteAllPolicies = async (
  behandlingId: string,
  currentBehandling: IBehandling | undefined,
  setCurrentBehandling: (value: IBehandling) => void,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!behandlingId) return false
  try {
    await deletePoliciesByBehandlingId(behandlingId)
    if (currentBehandling) {
      setCurrentBehandling({ ...currentBehandling, policies: [] })
      setErrorPolicyModal(null)
    }
    return true
  } catch (error: any) {
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleAddDocument = async (
  formValues: IAddDocumentToBehandlingFormValues,
  getBehandlingById: (id: string) => Promise<void>,
  setErrorDocumentModal: (value: string | null) => void
): Promise<boolean> => {
  try {
    const policies: IPolicyFormValues[] = formValues.informationTypes.map((infoType) => ({
      subjectCategories: infoType.subjectCategories.map((category) => category.code),
      informationType: infoType.informationType,
      process: { ...formValues.behandling, behandlingsgrunnlag: [] },
      purposes: formValues.behandling.behandlingsaktivitet.map((purpose) => purpose.code),
      legalBases: [],
      legalBasesOpen: false,
      legalBasesUse: ELegalBasesUse.INHERITED_FROM_PROCESS,
      documentIds: !formValues.linkDocumentToPolicies
        ? []
        : [formValues.document ? formValues.document.id : ''],
      otherPolicies: [],
    }))
    await createPolicies(policies)
    await getBehandlingById(formValues.behandling.id)
  } catch (error: any) {
    setErrorDocumentModal(error.message)
    return false
  }
  return true
}

export const genBehandlingPath = (
  section: ESection,
  code: string,
  behandling?: Partial<IBehandling>,
  filter?: EBehandlingsStatus,
  create?: boolean
) => {
  if (behandling && behandling.id) {
    return (
      generatePath(behandlingPath, {
        section,
        // todo multipurpose url
        code:
          section === ESection.purpose && !!behandling?.behandlingsaktivitet
            ? behandling.behandlingsaktivitet[0].code
            : code,
        behandlingId: behandling.id,
      }) +
      '?' +
      queryString.stringify({ filter, create }, { skipNull: true, skipEmptyString: true })
    )
  }

  return (
    generatePath(behandlingPathNoId, {
      section,
      // todo multipurpose url
      code:
        section === ESection.purpose && !!behandling?.behandlingsaktivitet
          ? behandling.behandlingsaktivitet[0].code
          : code,
    }) +
    '?' +
    queryString.stringify({ filter, create }, { skipNull: true, skipEmptyString: true })
  )
}

export const genUnderordnetBehandlingPath = (
  section: ESection,
  code: string,
  overordnetBehandling: IBehandling,
  underordnetBehandling?: Partial<IBehandling>,
  underordnetfilter?: EBehandlingsStatus,
  create?: boolean
) => {
  if (underordnetBehandling && underordnetBehandling.id) {
    return (
      generatePath(behandlingPath, {
        section,
        // todo multipurpose url
        code,
        behandlingId: overordnetBehandling.id,
      }) +
      '?' +
      queryString.stringify(
        { underordnetBehandlingId: underordnetBehandling.id, underordnetfilter, create },
        { skipNull: true, skipEmptyString: true }
      )
    )
  }

  return (
    generatePath(behandlingPath, {
      section,
      code,
      behandlingId: overordnetBehandling.id,
    }) +
    '?' +
    queryString.stringify(
      { underordnetBehandlingId: '', underordnetfilter, create },
      { skipNull: true, skipEmptyString: true }
    )
  )
}

const ignoredBehandlingFields = new Set([
  'id',
  'version',
  'navn',
  'number',
  'changeStamp',
  'status',
  'behandlingsNivaa',
  'overordnetBehandling',
  'underordnetBehandlinger',
  'relasjonsDato',
  'sistGodkjentAvvikFraOverordnetBehandling',
  'avviksBegrunnelse',
  'pvk.behovForPvk',
  'pvk.referanseTilPvk',
  'pvk.begrunnelseForIngenPvk',
  'policies',
])

const normalizePolicy = (policy: IPolicy): string =>
  JSON.stringify({
    informationTypeId: policy.informationType?.id,
    purposes: policy.purposes.map((purpose) => purpose.code).sort(),
    subjectCategories: policy.subjectCategories.map((category) => category.code).sort(),
    legalBasesUse: policy.legalBasesUse,
    legalBases: policy.legalBases
      .map((legalBasis) =>
        JSON.stringify({
          gdpr: legalBasis.gdpr?.code,
          nationalLaw: legalBasis.nationalLaw?.code,
          description: legalBasis.description || undefined,
        })
      )
      .sort(),
    documentIds: [...(policy.documentIds ?? [])].sort(),
  })

const getPoliciesNotIn = (policies: IPolicy[] = [], comparePolicies: IPolicy[] = []): IPolicy[] => {
  const comparePolicyValues = new Set(comparePolicies.map(normalizePolicy))
  return policies.filter((policy) => !comparePolicyValues.has(normalizePolicy(policy)))
}

export const getPolicyAvvik = (
  overordnetPolicies: IPolicy[] = [],
  underordnetPolicies: IPolicy[] = []
): IPolicy[] => getPoliciesNotIn(underordnetPolicies, overordnetPolicies)

export const getMissingPolicies = (
  overordnetPolicies: IPolicy[] = [],
  underordnetPolicies: IPolicy[] = []
): IPolicy[] => getPoliciesNotIn(overordnetPolicies, underordnetPolicies)

const flattenBehandlingValues = (behandling: IBehandling): Map<string, unknown> => {
  const flattenedValues = new Map<string, unknown>()
  const maxDepth = 2

  const addValue = (value: unknown, path: string, depth: number): void => {
    if (depth >= maxDepth) {
      flattenedValues.set(path, value)
      return
    }

    if (Array.isArray(value)) {
      flattenedValues.set(path, value)
      return
    }

    if (value !== null && typeof value === 'object') {
      const entries = Object.entries(value)
      if (entries.length === 0) {
        flattenedValues.set(path, value)
        return
      }

      entries.forEach(([key, nestedValue]) => addValue(nestedValue, `${path}.${key}`, depth + 1))
      return
    }

    flattenedValues.set(path, value)
  }

  Object.entries(behandling).forEach(([field, value]) => {
    if (!ignoredBehandlingFields.has(field)) addValue(value, field, 0)
  })

  return flattenedValues
}

export const checkForAvvikKeys = (
  overordnetBehandling: IBehandling,
  underordnetBehandling: IBehandling
): string[] => {
  const parentValues = flattenBehandlingValues(overordnetBehandling)
  const childValues = flattenBehandlingValues(underordnetBehandling)
  const paths = new Set([...parentValues.keys(), ...childValues.keys()])

  let avvikkKeys = [...paths]
    .filter(
      (path) =>
        parentValues.has(path) !== childValues.has(path) ||
        !isEqual(parentValues.get(path), childValues.get(path))
    )
    .filter((key) => !ignoredBehandlingFields.has(key))

  if (
    [false, null, undefined].includes(
      parentValues.get('kiBruk.benyttesKi') as boolean | null | undefined
    ) &&
    parentValues.get('kiBruk.benyttesKi') === childValues.get('kiBruk.benyttesKi')
  ) {
    avvikkKeys = avvikkKeys.filter((key) => key !== 'kiBruk.rolleBeskrivelse')
  }

  if (
    [false, null, undefined].includes(
      parentValues.get('kiBruk.gjenbrukesPersonopplysninger') as boolean | null | undefined
    ) &&
    parentValues.get('kiBruk.gjenbrukesPersonopplysninger') ===
      childValues.get('kiBruk.gjenbrukesPersonopplysninger')
  ) {
    avvikkKeys = avvikkKeys.filter((key) => key !== 'kiBruk.modellregId')
  }

  if (
    [false, null, undefined].includes(
      parentValues.get('kiBruk.gjenbrukesPersonopplysninger') as boolean | null | undefined
    ) &&
    parentValues.get('kiBruk.gjenbrukesPersonopplysninger') ===
      childValues.get('kiBruk.gjenbrukesPersonopplysninger') &&
    [false, null, undefined].includes(
      parentValues.get('kiBruk.benyttesKi') as boolean | null | undefined
    ) &&
    parentValues.get('kiBruk.benyttesKi') === childValues.get('kiBruk.benyttesKi')
  ) {
    avvikkKeys = avvikkKeys.filter((key) => !['kiBruk.gyldigTil', 'kiBruk.gyldigFra'].includes(key))
  }

  if (
    getPolicyAvvik(overordnetBehandling.policies, underordnetBehandling.policies).length > 0 ||
    getMissingPolicies(overordnetBehandling.policies, underordnetBehandling.policies).length > 0
  ) {
    avvikkKeys.push('policies')
  }

  return avvikkKeys
}

export const checkForAvvik = async (
  overordnetBehandling: IBehandling,
  underordnetBehandling: IBehandlingShort
): Promise<boolean> => {
  const behandling = await getBehandling(underordnetBehandling.id)
  return checkForAvvikKeys(overordnetBehandling, behandling).length > 0
}

export const avvikCheck = (key: string, avvikKeys: string[]) =>
  avvikKeys.length !== 0 && !avvikKeys.includes(key)

export const organiseringAvvikCheck = (avvikKeys: string[]) => {
  if (
    avvikKeys.includes('organisering.nomAvdelingId') ||
    avvikKeys.includes('organisering.seksjoner') ||
    avvikKeys.includes('organisering.linja') ||
    avvikKeys.includes('organisering.team') ||
    avvikKeys.includes('fellesBehandlingsansvarlig')
  ) {
    return true
  } else {
    return false
  }
}
