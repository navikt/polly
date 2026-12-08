import { EListName, ICode } from './constants/codelistConstant'
import { ICodelistProps } from './provider/kodeverkProvider'
import { TColumnCompares } from './util/hooks'

export enum ELegalBasesUse {
  INHERITED_FROM_PROCESS = 'INHERITED_FROM_PROCESS',
  EXCESS_INFO = 'EXCESS_INFO',
  UNRESOLVED = 'UNRESOLVED',
  DEDICATED_LEGAL_BASES = 'DEDICATED_LEGAL_BASES',
}

export enum EAlertEventType {
  MISSING_LEGAL_BASIS = 'MISSING_LEGAL_BASIS',
  EXCESS_INFO = 'EXCESS_INFO',
  MISSING_ARTICLE_6 = 'MISSING_ARTICLE_6',
  MISSING_ARTICLE_9 = 'MISSING_ARTICLE_9',
  USES_ALL_INFO_TYPE = 'USES_ALL_INFO_TYPE',
}

export enum EAlertEventLevel {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
}

export enum EAuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

export enum EObjectType {
  INFORMATION_TYPE = 'INFORMATION_TYPE',
  POLICY = 'POLICY',
  BEHANDLING = 'BEHANDLING',
  DATABEHANDLER = 'DATABEHANDLER',
  DP_PROCESS = 'DP_PROCESS',
  UTLEVERING = 'UTLEVERING',
  DOCUMENT = 'DOCUMENT',
  CODELIST = 'CODELIST',
  GENERIC_STORAGE = 'GENERIC_STORAGE',
}

export enum EBehandlingField {
  PVK = 'PVK',
  PVK_REFERANSE_MISSING = 'PVK_REFERANSE_MISSING',
  BENYTTES_PROFILERING = 'BENYTTES_PROFILERING',
  BENYTTES_KI = 'BENYTTES_KI',
  HELAUTOMATISK_BEHANDLING = 'HELAUTOMATISK_BEHANDLING',
  LAGRINGSBEHOV = 'LAGRINGSBEHOV',
  LAGRINGSBEHOV_LAGRINGSTID_MISSING = 'LAGRINGSBEHOV_LAGRINGSTID_MISSING',
  BENYTTES_DATABEHANDLER = 'BENYTTES_DATABEHANDLER',
  EXCESS_INFO = 'EXCESS_INFO',
  USES_ALL_INFO_TYPE = 'USES_ALL_INFO_TYPE',
  MISSING_LEGAL_BASIS = 'MISSING_LEGAL_BASIS',
  MISSING_ARTICLE_6 = 'MISSING_ARTICLE_6',
  MISSING_ARTICLE_9 = 'MISSING_ARTICLE_9',
  FELLES_BEHANDLINGSANSVARLIG = 'FELLES_BEHANDLINGSANSVARLIG',
}

export type TSearchType =
  | 'all'
  | 'purpose'
  | 'process'
  | 'dpprocess'
  | 'team'
  | 'seksjon'
  | 'department'
  | 'subDepartment'
  | 'nationalLaw'
  | 'gdprArticle'
  | 'informationType'
  | 'thirdParty'
  | 'system'
  | 'document'

export enum EBehandlingState {
  YES = 'YES',
  NO = 'NO',
  UNKNOWN = 'UNKNOWN',
}

export type TNavigableItem =
  | EObjectType
  | EListName.CATEGORY
  | EListName.PURPOSE
  | EListName.DEPARTMENT
  | EListName.SUB_DEPARTMENT
  | EListName.THIRD_PARTY
  | EListName.SYSTEM
  | EListName.GDPR_ARTICLE
  | EListName.NATIONAL_LAW
  | 'team'
  | 'productarea'
  | 'seksjon'

export enum EBehandlingsStatusFilter {
  All = 'ALL',
  FERDIG = 'FERDIG',
  UNDER_ARBEID = 'UNDER_ARBEID',
  TRENGER_REVISJON = 'TRENGER_REVISJON',
}

export enum EBehandlingsStatus {
  FERDIG = 'FERDIG',
  UNDER_ARBEID = 'UNDER_ARBEID',
  TRENGER_REVISJON = 'TRENGER_REVISJON',
}

export enum EIngenPvkArsak {
  INGEN_SAERLIGE_KATEGORI = 'INGEN_SAERLIGE_KATEGORI',
  SMA_SKALA_BEHANDLING = 'SMA_SKALA_BEHANDLING',
  INGEN_SAMMENSTILLING_AV_DATASET = 'INGEN_SAMMENSTILLING_AV_DATASET',
  INGEN_NY_TEKNOLOGI = 'INGEN_NY_TEKNOLOGI',
  IKKE_PROFILERING_AUTOMATISERING = 'IKKE_PROFILERING_AUTOMATISERING',
  ANNET = 'ANNET',
}
export enum EBehandlingSelection {
  ONE = 'ONE',
  ALL = 'ALL',
  DEPARTMENT = 'DEPARTMENT',
  PRODUCT_AREA = 'PRODUCT_AREA',
}

export interface IBehandlingRevisionRequest {
  behandlingSelection: EBehandlingSelection
  behandlingId?: string
  department?: string
  productAreaId?: string
  revisjonsBegrunnelse: string
  ferdigOnly: boolean
}

export const TRANSFER_GROUNDS_OUTSIDE_EU_OTHER = 'OTHER'

export interface IInformationtypeFormValues {
  id?: string
  term?: string
  name?: string
  description?: string
  orgMaster?: string
  productTeams: string[]
  sensitivity?: string
  categories: string[]
  sources: string[]
  keywords: string[]
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IPolicyFormValues {
  id?: string
  purposes: string[]
  informationType?: IInformationTypeShort
  process: { id: string; navn: string; behandlingsgrunnlag: ILegalBasis[] } // TODO: behandling
  subjectCategories: string[]
  legalBasesUse: ELegalBasesUse
  legalBases: Array<ILegalBasisFormValues>
  legalBasesOpen: boolean
  documentIds: string[]
  otherPolicies: IPolicy[]
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IBehandlingFormValues {
  id?: string
  behandlingsaktivitet: string[]
  navn?: string
  formal?: string
  ytterligereBeskrivelse?: string
  organisering: IOrganiseringFormValues
  fellesBehandlingsansvarlig?: string
  behandlingsgrunnlag: Array<ILegalBasisFormValues>
  behandlingsgrunnlagOpen: boolean
  gyldigTil?: string
  gyldigFra?: string
  pvk: IPvk
  status?: EBehandlingsStatus
  brukerAlleOpplysningstyper?: boolean
  helautomatiskBehandling?: boolean
  kiBruk: IKiBruk
  benyttesProfilering?: boolean
  databehandling: IDatabehandlingFormValues
  lagringsbehov: ILagringsbehov
  disclosures: IUtlevering[] // TODO: utleveringer
  behandlingsNivaa: EBehandlingsNivaa
  overordnetBehandling?: IBehandlingShort
  underordnetBehandlinger?: IBehandlingShort[]
  relasjonsDato?: string
  sistGodkjentAvvikFraOverordnetBehandling?: string
  avviksBegrunnelse?: string
  version?: number
}

export interface IOrganiseringFormValues {
  department?: string // TODO: Skal slettes
  nomAvdelingId?: string
  nomAvdelingNavn?: string
  seksjoner: INomSeksjon[]
  fylker: INomData[]
  navKontorer: INomData[]
  linja: string[]
  team: string[]
  system: string[]
  avsender: string[]
}

export interface INomData {
  nomId: string
  nomName: string
}

export interface INomSeksjon {
  nomSeksjonId: string
  nomSeksjonName: string
}

export interface IOrganisering {
  department?: ICode // TODO: Skal slettes
  nomAvdelingId?: string
  nomAvdelingNavn?: string
  seksjoner: INomSeksjon[]
  fylker: INomData[]
  navKontorer: INomData[]
  linja: ICode[]
  team: string[]
  system: ICode[]
  avsender: ICode[]
}

export interface IPvk {
  annenBegrunnelse?: string
  behovForPvk?: boolean
  innfortINav: boolean
  referanseTilPvk?: string
  risikoeier?: string
  risikoeierAnsvar?: string
  begrunnelseForIngenPvk: string[]
}

export interface IDatabehandlingFormValues {
  benyttesDatabehandler?: boolean
  databehandlere: string[]
}

export interface IDatabehandling {
  benyttesDatabehandler?: boolean
  databehandlere: string[]
}

export interface ILagringsbehov {
  omfattesAvLagringsVedtak?: boolean
  lagringstidMnd?: number
  lagresFra?: string
  referanse?: string
}

export interface IAaregAvtale {
  avtalenummer: string
  organisasjonsnummer: string
  virksomhet: string
  integrert_oppslag_api: boolean
  uttrekk: boolean
  web_oppslag: boolean
  opprettet: string
  status: string
  databehandler_navn: string
  databehandler_organisasjonsnummer: string
  virksomhetskategori: string
  hjemmel_behandlingsgrunnlag_formal: string
  hendelser: boolean
}

export interface IDpRetention {
  retentionMonths?: number
  retentionStart?: string
}

export interface ILegalBasisFormValues {
  gdpr?: string
  nationalLaw?: string
  description?: string
  key?: string
}

export interface ITerm {
  id: string
  name: string
  description: string
}

export interface ILegalBasis {
  gdpr: ICode
  nationalLaw?: ICode
  description?: string
}

export interface IInformationType {
  id: string
  name: string
  term?: string
  description?: string
  sensitivity: ICode
  orgMaster?: ICode
  productTeams: string[]
  keywords: string[]
  sources: ICode[]
  categories: ICode[]
  changeStamp: IChangeStamp
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export interface IPolicy {
  id: string
  informationType: IInformationTypeShort
  process: IBehandling // TODO: behandling
  purposes: ICode[]
  subjectCategories: ICode[]
  legalBasesUse: ELegalBasesUse
  legalBases: ILegalBasis[]
  documentIds?: string[]
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export const getPolicySort = (codelistUtils: ICodelistProps): TColumnCompares<IPolicy> => {
  return {
    purposes: (a, b) =>
      codelistUtils &&
      codelistUtils
        .getShortnameForCode(a.purposes[0])
        .localeCompare(codelistUtils.getShortnameForCode(b.purposes[0]), 'nb'),
    informationType: (a, b) => a.informationType.name.localeCompare(b.informationType.name),
    process: (a, b) => (a.process?.navn || '').localeCompare(b.process?.navn || ''),
    subjectCategories: (a, b) =>
      codelistUtils &&
      codelistUtils
        .getShortnameForCode(a.subjectCategories[0])
        .localeCompare(codelistUtils.getShortnameForCode(b.subjectCategories[0]), 'nb'),
    legalBases: (a, b) => a.legalBases.length - b.legalBases.length,
  }
}

export const utleveringSort: TColumnCompares<IUtlevering> = {
  navn: (a, b) => (a.navn || '').localeCompare(b.navn || ''),
  mottaker: (a, b) => a.mottaker.shortName.localeCompare(b.mottaker.shortName),
  formal: (a, b) => a.formal.localeCompare(b.formal),
  dokument: (a, b) => (a.dokument?.name || '').localeCompare(b.dokument?.name || ''),
  ytterligereBeskrivelse: (a, b) =>
    a.ytterligereBeskrivelse.localeCompare(b.ytterligereBeskrivelse),
  behandlingsgrunnlag: (a, b) => a.behandlingsgrunnlag.length - b.behandlingsgrunnlag.length,
}

export const informationTypeSort: TColumnCompares<IInformationType> = {
  name: (a, b) => (a.name || '').localeCompare(b.name || ''),
  description: (a, b) => (a.description || '').localeCompare(b.description || ''),
  orgMaster: (a, b) => (a.orgMaster?.shortName || '').localeCompare(b.orgMaster?.shortName || ''),
  term: (a, b) => (a.term || '').localeCompare(b.term || ''),
}

export const documentSort: TColumnCompares<IDocumentInfoTypeUse> = {
  informationType: (a, b) => a.informationType.name.localeCompare(b.informationType.name),
  subjectCategories: (a, b) => a.subjectCategories.length - b.subjectCategories.length,
}

export const getBehandlingSort = (codelistUtils: ICodelistProps): TColumnCompares<IBehandling> => {
  return {
    navn: (a, b) => a.navn.localeCompare(b.navn),
    behandlingsaktivitet: (a, b) =>
      codelistUtils
        .getShortnameForCode(a.behandlingsaktivitet[0])
        .localeCompare(codelistUtils.getShortnameForCode(b.behandlingsaktivitet[0]), 'nb'),
    organisering: (a) =>
      (a.organisering.department?.shortName || '').localeCompare(
        a.organisering.department?.shortName || ''
      ),
  }
}

export const dpProcessSort: TColumnCompares<IDpProcess> = {
  name: (a, b) => a.name.localeCompare(b.name),
  externalProcessResponsible: (a, b) =>
    (a.externalProcessResponsible?.shortName || '').localeCompare(
      b.externalProcessResponsible?.shortName || ''
    ),
  affiliation: (a) =>
    (a.affiliation.department?.shortName || '').localeCompare(
      a.affiliation.department?.shortName || ''
    ),
  description: (a, b) => (a.description || '').localeCompare(b.description || ''),
  changeStamp: (a, b) =>
    (a.changeStamp.lastModifiedBy || '').localeCompare(b.changeStamp.lastModifiedBy || ''),
}

export interface IInformationTypeShort {
  id: string
  name: string
  sensitivity: ICode
}

export interface IBehandlingShort {
  id: string
  navn: string
  behandlingsnummer: number
  formal?: string
  behandlingsaktivitet: ICode[]
  organisering: IOrganisering
  status?: EBehandlingsStatus
  gyldigTil: string
  fellesBehandlingsansvarlig?: ICode
  changeStamp: IChangeStamp
  behandlingsNivaa: EBehandlingsNivaa
}

export interface IBehandlingShortWithEmail {
  id: string
  navn: string
  behandlingsnummer: number
  formal?: string
  behandlingsaktivitet: ICode[]
  organisering: IOrganisering
  status?: EBehandlingsStatus
  fellesBehandlingsansvarlig?: ICode
  changeStamp: IChangeStamp
  lastModifiedEmail?: string
}

export interface IDpProcessShort {
  id: string
  name: string
  affiliation: IOrganisering // TODO: organisering
}

export interface IBehandling {
  id: string
  active: boolean
  gyldigFra: string
  gyldigTil: string
  navn: string
  behandlingsnummer: number
  formal?: string
  ytterligereBeskrivelse?: string
  behandlingsgrunnlag: ILegalBasis[]
  organisering: IOrganisering
  fellesBehandlingsansvarlig: ICode
  policies: IPolicy[] // TODO: Opplysningstyper
  behandlingsaktivitet: ICode[]
  changeStamp: IChangeStamp
  pvk: IPvk
  status?: EBehandlingsStatus
  brukerAlleOpplysningstyper: boolean
  helautomatiskBehandling?: boolean
  benyttesProfilering?: boolean
  kiBruk: IKiBruk
  databehandling: IDatabehandling
  lagringsbehov: ILagringsbehov
  revisjonsBegrunnelse?: string
  behandlingsNivaa: EBehandlingsNivaa
  overordnetBehandling?: IBehandlingShort
  underordnetBehandlinger?: IBehandlingShort[]
  relasjonsDato?: string
  sistGodkjentAvvikFraOverordnetBehandling?: string
  avviksBegrunnelse?: string
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export enum EBehandlingsNivaa {
  VANLIG = 'VANLIG',
  OVERORDNET = 'OVERORDNET',
  UNDERORDNET = 'UNDERORDNET',
}
export interface IKiBruk {
  benyttesKi?: boolean
  rolleBeskrivelse?: string
  gjenbrukesPersonopplysninger?: boolean
  gyldigFra?: string
  gyldigTil?: string
  modellregId?: string
}

export interface IDpProcess extends IDurationed {
  id: string
  name: string
  dpProcessNumber: number
  description?: string
  purposeDescription?: string
  affiliation: IOrganisering // TODO: organisering
  externalProcessResponsible?: ICode
  dataProcessingAgreements: string[]
  subDataProcessing: IDatabehandling // TODO: databehandling
  changeStamp: IChangeStamp
  art9?: boolean
  art10?: boolean
  retention: IDpRetention
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export interface IDpProcessWithEmail extends IDurationed {
  id: string
  name: string
  dpProcessNumber: number
  description?: string
  purposeDescription?: string
  affiliation: IOrganisering // TODO: organisering
  externalProcessResponsible?: ICode
  dataProcessingAgreements: string[]
  subDataProcessing: IDatabehandling // TODO: databehandling
  changeStamp: IChangeStamp
  art9?: boolean
  art10?: boolean
  retention: IDpRetention
  lastModifiedEmail?: string
}

export interface IDpProcessFormValues {
  id?: string
  name: string
  description?: string
  purposeDescription?: string
  affiliation: IOrganiseringFormValues // TODO: organisering
  externalProcessResponsible?: string
  dataProcessingAgreements: string[]
  subDataProcessing: IDatabehandlingFormValues // TODO: databehandling
  art9?: boolean
  art10?: boolean
  retention: IDpRetention
  start?: string
  end?: string
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IChangeStamp {
  lastModifiedBy: string
  lastModifiedDate: string
}

export interface ITeamResource {
  navIdent: string
  givenName: string
  familyName: string
  fullName: string
  email: string
  resourceType: string
}

export interface IBehandlingCount {
  counts: { [code: string]: number }
}

export interface IUserInfo {
  loggedIn: boolean
  groups: string[]
  ident?: string
  name?: string
  givenName?: string
  familyName?: string
  email?: string
}

export interface IPageResponse<T> {
  pageNumber: number
  pageSize: number
  pages: number
  numberOfElements: number
  totalElements: number
  content: T[]
}

export interface IDurationed {
  active: boolean
  start: string
  end: string
}

export interface ICountryCode {
  code: string
  description: string
  validFrom: string
  validTo: string
}

export interface IGetParsedOptionsForListProps {
  id: string
  label: string
}

export interface IGetParsedOptionsFilterOutSelectedProps {
  id: string
  label: string
}

export interface ICodeListFormValues {
  list: string
  code: string
  shortName?: string
  description?: string
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface ITeam {
  id: string
  name: string
  description: string
  productAreaId?: string
  slackChannel?: string
  tags: string[]
  members: IMember[]
}

export interface IProductArea {
  id: string
  name: string
  description: string
  tags: string[]
  members: IMember[]
}

export interface IMember {
  name?: string
  email?: string
}

export interface ICodeListFormValues {
  list: string
  code: string
  shortName?: string
  description?: string
}

export interface IUtleveringFormValues {
  id?: string
  navn?: string
  mottaker?: string
  formal?: string
  ytterligereBeskrivelse?: string
  dokumentId?: string
  // Skjematilstand: valgt dokument, relaterte behandlinger og opplysningstyper som objekter.
  // legalBases/legalBasesOpen deles med Process/Policy via FieldLegalBasis, og mappes til behandlingsgrunnlag mot API-et.
  document?: IDocumentFormValues // TODO: dokument
  legalBases: ILegalBasisFormValues[] // TODO: behandlingsgrunnlag
  legalBasesOpen: boolean // TODO: behandlingsgrunnlagApen?
  gyldigTil?: string // TODO: Skal fjernes
  gyldigFra?: string // TODO: Skal fjernes
  processes: IBehandlingShort[] // TODO: behandlinger
  informationTypes?: IInformationTypeShort[] // TODO: opplysningstyper
  utenforEuEos: IUtleveringUtenforEuEos
  p360Saksnummer?: string
  thirdCountryReceiver?: boolean // TODO: Skal fjernes
  behandlingIder: string[]
  unntakTaushetspliktVurdert?: boolean
  unntakTaushetspliktBeskrivelse?: string
  team?: string[]
  avdeling?: string
  nomAvdelingId?: string
  nomAvdelingNavn?: string
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IUtleveringUtenforEuEos {
  utleveresPersonopplysningerUtenforEuEos?: boolean
  land: string[]
  trygdeavtalereferanse?: string
  trygdeomrade?: string
}

export interface IUtlevering {
  id: string
  navn: string
  mottaker: ICode
  formal: string
  ytterligereBeskrivelse: string
  active: boolean
  gyldigFra: string // TODO: Skal fjernes
  gyldigTil: string // TODO: Skal fjernes
  dokumentId?: string
  behandlingsgrunnlag: ILegalBasis[]
  behandlingIder: string[]
  opplysningstypIder?: string[]
  dokument?: IDocument
  behandlinger: IBehandlingShort[]
  opplysningstyper?: IInformationTypeShort[]
  utenforEuEos: IUtleveringUtenforEuEos
  p360Saksnummer?: string
  thirdCountryReceiver?: boolean // TODO: Skal fjernes
  unntakTaushetspliktVurdert?: boolean
  unntakTaushetspliktBeskrivelse?: string
  team?: string[]
  avdeling?: ICode
  nomAvdelingId?: string
  nomAvdelingNavn?: string

  changeStamp: IChangeStamp
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export interface IDocumentFormValues {
  id?: string
  name: string
  description: string
  informationTypes: IDocumentInfoTypeUse[]
  dataAccessClass?: string
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IDocument {
  id: string
  name: string
  description: string
  informationTypes: IDocumentInfoTypeUse[]
  dataAccessClass: ICode
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export interface IDocumentInfoTypeUse {
  informationTypeId: string
  informationType: IInformationTypeShort
  subjectCategories: ICode[]
}

export interface IAddDocumentToBehandlingFormValues {
  document?: IDocument
  informationTypes: IDocumentInfoTypeUse[]
  linkDocumentToPolicies: boolean
  behandling: ICustomizedBehandling
}

export interface ICustomizedBehandling {
  id: string
  navn: string
  behandlingsaktivitet: ICode[]
}

export interface ICreateDocumentFormValues {
  name: string
  description: string
  informationTypes: IDocumentInformationTypes[]
  dataAccessClass?: string
}

export interface IDocumentInformationTypes {
  id?: string
  informationTypeId: string
  subjectCategories: string[]
}

export interface IDatabehandler {
  id: string
  navn: string
  avtalereferanse?: string
  avtaleeier?: string
  fagansvarlig: string[]
  merknad?: string
  behandlingUtenforEuEos?: boolean
  overforingsgrunnlagUtenforEuEos?: ICode
  overforingsgrunnlagUtenforEuEosAnnet?: string
  landDataOverforesTil?: string[]
  changeStamp?: IChangeStamp
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. */
  version?: number
}

export interface IDatabehandlerFormValues {
  id?: string
  navn: string
  avtalereferanse?: string
  avtaleeier?: string
  fagansvarlig: string[]
  merknad?: string
  behandlingUtenforEuEos?: boolean
  overforingsgrunnlagUtenforEuEos?: string
  overforingsgrunnlagUtenforEuEosAnnet?: string
  landDataOverforesTil: string[]
  /** Optimistisk låsing: versjonen som sist ble lest fra backend. Sendes tilbake ved oppdatering. */
  version?: number
}

export interface IAuditItem {
  action: EAuditAction
  id: string
  table: EObjectType
  tableId: string
  time: string
  user: string
  data: object
}

export type TEvent = Omit<IAuditItem, 'user' | 'data'> & { name: string }

export interface IAuditLog {
  id: string
  audits: IAuditItem[]
}

export interface ICodeUsage {
  listName: EListName
  code: string
  inUse: boolean
  disclosures: [IUse] // TODO: utleveringer
  documents: [IUse]
  informationTypes: [IUse]
  policies: [IUseWithPurpose]
  processes: [IBehandlingShort] // TODO: behandlinger
  processors: [IUse] // TODO: databehandler
  dpProcesses: [IDpProcessShort]
}

export interface IRecentEdits {
  time: string
  behandling: IBehandlingShort
}

export interface IUse {
  id: string
  name: string
}

export interface IUseWithPurpose {
  id: string
  processId: string
  name: string
  purposes: string[]
}

export interface ICategoryUsage {
  listName: string
  codesInUse: ICodeUsage[]
}

export interface ISettings {
  defaultProcessDocument: string
  frontpageMessage: string
}

export interface IInformationTypeAlert {
  informationTypeId: string
  processes: IBehandlingAlert[]
}

export interface IBehandlingAlert {
  processId: string
  policies: IPolicyAlert[]
}

export interface IPolicyAlert {
  policyId: string
  missingLegalBasis: boolean
  excessInfo: boolean
  missingArt6: boolean
  missingArt9: boolean
}

export interface IUtleveringAlert {
  disclosureId: string // TODO: utleveringId
  missingArt6: boolean
}

export interface IAlertEvent {
  id: string
  process?: IBehandlingShort // TODO: behandling
  informationType?: IInformationTypeShort
  disclosure?: IUtlevering // TODO: utlevering
  type: EAlertEventType
  level: EAlertEventLevel
  changeStamp: IChangeStamp
}

export type TRecursivePartial<T> = {
  [P in keyof T]?: T[P] extends (infer U)[]
    ? TRecursivePartial<U>[]
    : T[P] extends object
      ? TRecursivePartial<T[P]>
      : T[P]
}

export interface IDashboardData {
  all: IAllDashCount
  departments: IDepartmentDashCount[]
  productAreas: IProductAreaDashCount[]
  seksjoner: ISeksjonDashCount[]
}

interface IDashCount {
  processes: number
  dpProcesses: number
  processesCompleted: number
  processesInProgress: number
  processesNeedsRevision: number
  processesMissingLegalBases: number
  processesUsingAllInfoTypes: number
  processesMissingArt6: number
  processesMissingArt9: number
  dpia: ICounter
  aiUsage: ICounter
  profiling: ICounter
  automation: ICounter
  retention: ICounter
  retentionDataIncomplete: number
  dataProcessor: ICounter // TODO: databehandlerBenyttes
  dataProcessorAgreementMissing: number // TODO: databehandler
  dataProcessorOutsideEU: ICounter // TODO: databehandler
  commonExternalProcessResponsible: number
  dpiaReferenceMissing: number
}

export interface IAllDashCount extends IDashCount {
  disclosures: number // TODO: utleveringer
  disclosuresIncomplete: number // TODO: utleveringerIncomplete
}

export interface IDepartmentDashCount extends IDashCount {
  department: string
}

export interface IProductAreaDashCount extends IDashCount {
  productAreaId: string
}

export interface ISeksjonDashCount extends IDashCount {
  seksjonId: string
  seksjonName: string
  department?: string
}

export interface ICounter {
  yes: number
  no: number
  unknown: number
}

export interface IOrgEnhet {
  id: string
  navn: string
  orgEnhetsType: EOrgEnhetsType
  nomNivaa: ENomNivaa
}

export enum EOrgEnhetsType {
  ARBEIDSLIVSSENTER = 'ARBEIDSLIVSSENTER',
  NAV_ARBEID_OG_YTELSER = 'NAV_ARBEID_OG_YTELSER',
  ARBEIDSRAADGIVNING = 'ARBEIDSRAADGIVNING',
  DIREKTORAT = 'DIREKTORAT',
  DIR = 'DIR',
  FYLKE = 'FYLKE',
  NAV_FAMILIE_OG_PENSJONSYTELSER = 'NAV_FAMILIE_OG_PENSJONSYTELSER',
  HJELPEMIDLER_OG_TILRETTELEGGING = 'HJELPEMIDLER_OG_TILRETTELEGGING',
  KLAGEINSTANS = 'KLAGEINSTANS',
  NAV_KONTAKTSENTER = 'NAV_KONTAKTSENTER',
  KONTROLL_KONTROLLENHET = 'KONTROLL_KONTROLLENHET',
  NAV_KONTOR = 'NAV_KONTOR',
  TILTAK = 'TILTAK',
  NAV_OKONOMITJENESTE = 'NAV_OKONOMITJENESTE',
}

export enum ENomNivaa {
  LINJEENHET = 'LINJEENHET',
  DRIFTSENHET = 'DRIFTSENHET',
  ARBEIDSOMRAADE = 'ARBEIDSOMRAADE',
}

export type TOption = Readonly<{
  value?: string | number
  label?: React.ReactNode
  index?: number
}>

export type TSearchItem = {
  id: string
  sortKey: string
  typeName: string
  tagColor?: string
  label: string
  type: TNavigableItem
  number?: number
}

// etterlevelse data

export interface IPvkDokumentShort {
  etterlevelseDokumentasjonId: string
  etterlevelseNummer: number
  title: string
  etterlevelseDokumentVersjon: number

  pvkDokumentId: string
  pvkVurdering: EPvkVurdering
  status: EPvkDokumentStatus
  ytterligereEgenskaper: IEtterlevelseCodeListResponse[]
  hasPvkDocumentationStarted: boolean
}

export interface IEtterlevelseCodeListResponse {
  list: EEtterlevelseListName
  code: string
  shortName: string
  description: string
}

export enum EPvkVurdering {
  SKAL_IKKE_UTFORE = 'SKAL_IKKE_UTFORE',
  SKAL_UTFORE = 'SKAL_UTFORE',
  ALLEREDE_UTFORT = 'ALLEREDE_UTFORT',

  //Brukes for å nullstille feltet på frontend
  UNDEFINED = 'UNDEFINED',
}

export enum EPvkDokumentStatus {
  UNDERARBEID = 'UNDERARBEID',
  SENDT_TIL_PVO = 'SENDT_TIL_PVO',
  PVO_UNDERARBEID = 'PVO_UNDERARBEID',
  VURDERT_AV_PVO = 'VURDERT_AV_PVO',
  VURDERT_AV_PVO_TRENGER_MER_ARBEID = 'VURDERT_AV_PVO_TRENGER_MER_ARBEID',
  SENDT_TIL_PVO_FOR_REVURDERING = 'SENDT_TIL_PVO_FOR_REVURDERING',
  TRENGER_GODKJENNING = 'TRENGER_GODKJENNING',
  GODKJENT_AV_RISIKOEIER = 'GODKJENT_AV_RISIKOEIER',
}

export enum EEtterlevelseListName {
  RELEVANS = 'RELEVANS',
  AVDELING = 'AVDELING',
  UNDERAVDELING = 'UNDERAVDELING',
  LOV = 'LOV',
  TEMA = 'TEMA',
  YTTERLIGERE_EGENSKAPER = 'YTTERLIGERE_EGENSKAPER',
  PVO_VURDERING = 'PVO_VURDERING',
}
