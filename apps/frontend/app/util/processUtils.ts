'use client'

import { isEqual } from 'lodash'
import queryString from 'query-string'
import { Dispatch, SetStateAction } from 'react'
import {
  createPolicies,
  createPolicy,
  deletePoliciesByProcessId,
  deletePolicy,
  updatePolicy,
} from '@/api/PolicyApi'
import { deleteProcess, getProcess, updateProcess } from '@/api/ProcessApi'
import {
  convertUtleveringToFormValues,
  getUtleveringerByBehandlingId,
  updateUtlevering,
} from '@/api/UtleveringApi'
import { ESection } from '@/components/mainPages/ProcessPage'
import {
  EBehandlingsNivaa,
  ELegalBasesUse,
  EProcessStatus,
  IAddDocumentToProcessFormValues,
  IPolicy,
  IPolicyFormValues,
  IProcess,
  IProcessFormValues,
  IProcessShort,
} from '@/constants'
import { CONFLICT_MESSAGE, isConflictError } from './optimisticLocking'
import { generatePath } from './router'

export const processPath = '/process/:section/:code/:processId'
export const processPathNoId = '/process/:section/:code/'

export const sortProcess = (list: IProcessShort[]) =>
  list.sort((p1, p2) => p1.name.localeCompare(p2.name, 'nb'))

export const handleDeleteProcess = async (
  processToDelete: IProcess,
  processList: IProcessShort[],
  setProcessList: (value: IProcessShort[]) => void,
  setErrorProcessModal: (value: string) => void
): Promise<boolean> => {
  try {
    await deleteProcess(processToDelete.id)
    setProcessList(
      sortProcess(processList.filter((process: IProcessShort) => process.id !== processToDelete.id))
    )
    setErrorProcessModal('')
    return true
  } catch (error: any) {
    if (error.response.data.message.includes('utlevering(er)')) {
      setErrorProcessModal('Du kan ikke slette behandlinger med eksisterende utleveringer.')
      return false
    }
    setErrorProcessModal(error.response.data.message)
    return false
  }
}

export const handleEditProcess = async (
  values: IProcessFormValues,
  currentProcess: IProcess | undefined,
  setCurrentProcess: Dispatch<SetStateAction<IProcess | undefined>>,
  processList: IProcessShort[],
  setProcessList: (value: IProcessShort[]) => void,
  getProcessById: (id: string) => Promise<void>,
  setErrorProcessModal: (value: string) => void,
  code: string,
  setMovedBehandlingLink: (value: string) => void,
  setMovedBehandlingNavn: (value: string) => void,
  overordnetOgVanligBehandlingList?: IProcessShort[],
  setOverordnetOgVanligBehandlingList?: (value: IProcessShort[]) => void
): Promise<boolean> => {
  try {
    const updatedProcess = await updateProcess(values)
    if (
      code !== updatedProcess.purposes[0].code ||
      (currentProcess?.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET &&
        updatedProcess.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET) ||
      (currentProcess?.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
        updatedProcess.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET)
    ) {
      setMovedBehandlingLink(`/process/${updatedProcess.id}`)
      setMovedBehandlingNavn(
        `${updatedProcess.purposes[0].shortName}: B${updatedProcess.number} ${updatedProcess.name}`
      )
      setProcessList(processList.filter((process) => process.id !== updatedProcess.id))
      setCurrentProcess(undefined)
      const url = new URL(window.location.href)
      if (updatedProcess.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET) {
        url.searchParams.delete('underordnetBehandlingId')
        window.history.replaceState(null, '', url)
      } else {
        const pathSegments = url.pathname.split('/').filter(Boolean)
        if (pathSegments.at(-1) === updatedProcess.id) {
          pathSegments.pop()
          url.pathname = `/${pathSegments.join('/')}/`
          window.history.replaceState(null, '', url)
        }
      }

      if (
        code === updatedProcess.purposes[0].code &&
        currentProcess?.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
        updatedProcess.behandlingsNivaa !== EBehandlingsNivaa.UNDERORDNET &&
        overordnetOgVanligBehandlingList &&
        setOverordnetOgVanligBehandlingList
      ) {
        setOverordnetOgVanligBehandlingList([
          ...overordnetOgVanligBehandlingList,
          updatedProcess as IProcessShort,
        ])
      }
    } else {
      const utleveringer = await getUtleveringerByBehandlingId(updatedProcess.id)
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
              ...utlevering.behandlingIder.filter((process) => process !== updatedProcess.id),
            ],
          })
        )
      )
      addedUtleveringer.forEach((utlevering) =>
        updateUtlevering(
          convertUtleveringToFormValues({
            ...utlevering,
            behandlingIder: [...utlevering.behandlingIder, updatedProcess.id],
          })
        )
      )
      setCurrentProcess(updatedProcess)
      setProcessList(
        sortProcess([
          ...processList.filter((process) => process.id !== updatedProcess.id),
          updatedProcess,
        ])
      )
    }

    return true
  } catch (error: any) {
    console.debug(error)
    if (isConflictError(error)) {
      // Optimistisk låsing: behandlingen er endret av en annen bruker.
      // Ikke overskriv i stillhet - vis melding og hent inn gjeldende data på nytt.
      setErrorProcessModal(CONFLICT_MESSAGE)
      if (values.id) {
        await getProcessById(values.id)
      }
    }
    return false
  }
}

export const handleCreatePolicy = async (
  values: IPolicyFormValues,
  currentProcess: IProcess | undefined,
  getProcessById: (id: string) => Promise<void>,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!values || !currentProcess) return false

  try {
    const policy: IPolicy = await createPolicy(values)
    await getProcessById(policy.process.id)
    setErrorPolicyModal(null)
    return true
  } catch (error: any) {
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleEditPolicy = async (
  values: IPolicyFormValues,
  currentProcess: IProcess | undefined,
  setCurrentProcess: (value: IProcess) => void,
  setErrorPolicyModal: (value: string | null) => void,
  getProcessById: (id: string) => Promise<void>
) => {
  try {
    const updatedPolicy: IPolicy = await updatePolicy(values)
    if (currentProcess) {
      setCurrentProcess({
        ...currentProcess,
        policies: [
          ...currentProcess.policies.filter((policy: IPolicy) => policy.id !== updatedPolicy.id),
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
      if (currentProcess) {
        await getProcessById(currentProcess.id)
      }
      return false
    }
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleDeletePolicy = async (
  policyToDelete: IPolicy,
  currentProcess: IProcess | undefined,
  setCurrentProcess: (value: IProcess) => void,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!policyToDelete) return false
  try {
    await deletePolicy(policyToDelete.id)
    if (currentProcess) {
      setCurrentProcess({
        ...currentProcess,
        policies: [
          ...currentProcess.policies.filter((policy: IPolicy) => policy.id !== policyToDelete.id),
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
  processId: string,
  currentProcess: IProcess | undefined,
  setCurrentProcess: (value: IProcess) => void,
  setErrorPolicyModal: (value: string | null) => void
): Promise<boolean> => {
  if (!processId) return false
  try {
    await deletePoliciesByProcessId(processId)
    if (currentProcess) {
      setCurrentProcess({ ...currentProcess, policies: [] })
      setErrorPolicyModal(null)
    }
    return true
  } catch (error: any) {
    setErrorPolicyModal(error.message)
    return false
  }
}

export const handleAddDocument = async (
  formValues: IAddDocumentToProcessFormValues,
  getProcessById: (id: string) => Promise<void>,
  setErrorDocumentModal: (value: string | null) => void
): Promise<boolean> => {
  try {
    const policies: IPolicyFormValues[] = formValues.informationTypes.map((infoType) => ({
      subjectCategories: infoType.subjectCategories.map((category) => category.code),
      informationType: infoType.informationType,
      process: { ...formValues.process, legalBases: [] },
      purposes: formValues.process.purposes.map((purpose) => purpose.code),
      legalBases: [],
      legalBasesOpen: false,
      legalBasesUse: ELegalBasesUse.INHERITED_FROM_PROCESS,
      documentIds: !formValues.linkDocumentToPolicies
        ? []
        : [formValues.document ? formValues.document.id : ''],
      otherPolicies: [],
    }))
    await createPolicies(policies)
    await getProcessById(formValues.process.id)
  } catch (error: any) {
    setErrorDocumentModal(error.message)
    return false
  }
  return true
}

export const genProcessPath = (
  section: ESection,
  code: string,
  process?: Partial<IProcess>,
  filter?: EProcessStatus,
  create?: boolean
) => {
  if (process && process.id) {
    return (
      generatePath(processPath, {
        section,
        // todo multipurpose url
        code: section === ESection.purpose && !!process?.purposes ? process.purposes[0].code : code,
        processId: process.id,
      }) +
      '?' +
      queryString.stringify({ filter, create }, { skipNull: true, skipEmptyString: true })
    )
  }

  return (
    generatePath(processPathNoId, {
      section,
      // todo multipurpose url
      code: section === ESection.purpose && !!process?.purposes ? process.purposes[0].code : code,
    }) +
    '?' +
    queryString.stringify({ filter, create }, { skipNull: true, skipEmptyString: true })
  )
}

export const genUnderordnetProcessPath = (
  section: ESection,
  code: string,
  overordnetBehandling: IProcess,
  underordnetBehandling?: Partial<IProcess>,
  underordnetfilter?: EProcessStatus,
  create?: boolean
) => {
  if (underordnetBehandling && underordnetBehandling.id) {
    return (
      generatePath(processPath, {
        section,
        // todo multipurpose url
        code: code,
        processId: overordnetBehandling.id,
      }) +
      '?' +
      queryString.stringify(
        { underordnetBehandlingId: underordnetBehandling.id, underordnetfilter, create },
        { skipNull: true, skipEmptyString: true }
      )
    )
  }

  return (
    generatePath(processPath, {
      section,
      code: code,
      processId: overordnetBehandling.id,
    }) +
    '?' +
    queryString.stringify(
      { underordnetBehandlingId: '', underordnetfilter, create },
      { skipNull: true, skipEmptyString: true }
    )
  )
}

const ignoredProcessFields = new Set([
  'id',
  'version',
  'name',
  'number',
  'changeStamp',
  'status',
  'behandlingsNivaa',
  'overordnetBehandling',
  'underordnetBehandlinger',
  'relasjonsDato',
  'sistGodkjentAvvikFraOverordnetBehandling',
  'avviksBegrunnelse',
  'dpia.needForDpia',
  'dpia.refToDpia',
  'dpia.noDpiaReasons',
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

const flattenProcessValues = (process: IProcess): Map<string, unknown> => {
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

  Object.entries(process).forEach(([field, value]) => {
    if (!ignoredProcessFields.has(field)) addValue(value, field, 0)
  })

  return flattenedValues
}

export const checkForAvvikKeys = (
  overordnetBehandling: IProcess,
  underordnetBehandling: IProcess
): string[] => {
  const parentValues = flattenProcessValues(overordnetBehandling)
  const childValues = flattenProcessValues(underordnetBehandling)
  const paths = new Set([...parentValues.keys(), ...childValues.keys()])

  let avvikkKeys = [...paths]
    .filter(
      (path) =>
        parentValues.has(path) !== childValues.has(path) ||
        !isEqual(parentValues.get(path), childValues.get(path))
    )
    .filter((key) => !ignoredProcessFields.has(key))

  if (
    [false, null, undefined].includes(
      parentValues.get('aiUsageDescription.aiUsage') as boolean | null | undefined
    ) &&
    parentValues.get('aiUsageDescription.aiUsage') === childValues.get('aiUsageDescription.aiUsage')
  ) {
    avvikkKeys = avvikkKeys.filter((key) => key !== 'aiUsageDescription.description')
  }

  if (
    [false, null, undefined].includes(
      parentValues.get('aiUsageDescription.reusingPersonalInformation') as
        boolean | null | undefined
    ) &&
    parentValues.get('aiUsageDescription.reusingPersonalInformation') ===
      childValues.get('aiUsageDescription.reusingPersonalInformation')
  ) {
    avvikkKeys = avvikkKeys.filter((key) => key !== 'aiUsageDescription.registryNumber')
  }

  if (
    [false, null, undefined].includes(
      parentValues.get('aiUsageDescription.reusingPersonalInformation') as
        boolean | null | undefined
    ) &&
    parentValues.get('aiUsageDescription.reusingPersonalInformation') ===
      childValues.get('aiUsageDescription.reusingPersonalInformation') &&
    [false, null, undefined].includes(
      parentValues.get('aiUsageDescription.aiUsage') as boolean | null | undefined
    ) &&
    parentValues.get('aiUsageDescription.aiUsage') === childValues.get('aiUsageDescription.aiUsage')
  ) {
    avvikkKeys = avvikkKeys.filter(
      (key) => !['aiUsageDescription.endDate', 'aiUsageDescription.startDate'].includes(key)
    )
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
  overordnetBehandling: IProcess,
  underordnetBehandling: IProcessShort
): Promise<boolean> => {
  const process = await getProcess(underordnetBehandling.id)
  return checkForAvvikKeys(overordnetBehandling, process).length > 0
}

export const avvikCheck = (key: string, avvikKeys: string[]) =>
  avvikKeys.length !== 0 && !avvikKeys.includes(key)

export const organiseringAvvikCheck = (avvikKeys: string[]) => {
  if (
    avvikKeys.includes('affiliation.nomDepartmentId') ||
    avvikKeys.includes('affiliation.seksjoner') ||
    avvikKeys.includes('affiliation.subDepartments') ||
    avvikKeys.includes('affiliation.productTeams') ||
    avvikKeys.includes('commonExternalProcessResponsible')
  ) {
    return true
  } else {
    return false
  }
}
