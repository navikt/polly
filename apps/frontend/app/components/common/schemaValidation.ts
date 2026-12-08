import * as yup from 'yup'
import {
  ARTICLE_6_PREFIX,
  ARTICLE_9_PREFIX,
  DESCRIPTION_GDPR_ARTICLES,
  EListName,
  ESensitivityLevel,
  ICode,
  NATIONAL_LAW_GDPR_ARTICLES,
} from '@/constants/codelistConstant'
import {
  EBehandlingsNivaa,
  EBehandlingsStatus,
  ELegalBasesUse,
  IAddDocumentToBehandlingFormValues,
  IBehandlingFormValues,
  IBehandlingShort,
  ICreateDocumentFormValues,
  ICustomizedBehandling,
  IDatabehandlerFormValues,
  IDatabehandlingFormValues,
  IDocumentInfoTypeUse,
  IDpProcessFormValues,
  IInformationTypeShort,
  IInformationtypeFormValues,
  ILegalBasis,
  ILegalBasisFormValues,
  IOrganiseringFormValues,
  IPolicy,
  IPolicyFormValues,
  IUtlevering,
  IUtleveringFormValues,
  IUtleveringUtenforEuEos,
  TRANSFER_GROUNDS_OUTSIDE_EU_OTHER,
} from '../../constants'
import { subjectCategoryExistsGen } from './schema'

const DATE_REGEX = /\d{4}-\d{2}-\d{2}/
const max = 150

const maxError = () => `Maks ${max} tegn`
const requiredMessage = 'Feltet er påkrevd'
const incorrectDateMessage = 'Feil dato format, eksempel: 2018-08-22'
const legalBasesOpenMessage =
  'Du har en pågående redigering av behandlingsgrunnlag. Klikk «Legg til»/«Oppdater» eller Avbryt redigeringen før du lagrer.'

const overforingsgrunnlagUtenforEuEosMissing = (values: IDatabehandlerFormValues) => {
  return !!values.behandlingUtenforEuEos && !values.overforingsgrunnlagUtenforEuEos
}

const landDataOverforesTilMissing = (values: IDatabehandlerFormValues) => {
  return !!values.behandlingUtenforEuEos && !values.landDataOverforesTil?.length
}

const overforingsgrunnlagUtenforEuEosAnnetMissing = (values: IDatabehandlerFormValues) => {
  return (
    // TODO: overforingsgrunnlagUtenforEuEos (kodelisten TRANSFER_GROUNDS_OUTSIDE_EU)
    values.overforingsgrunnlagUtenforEuEos === TRANSFER_GROUNDS_OUTSIDE_EU_OTHER &&
    !values.overforingsgrunnlagUtenforEuEosAnnet
  )
}

function ignore<T>(): yup.Schema<T> {
  return yup.object() as any as yup.Schema<T>
}

export const infoTypeSchema: () => yup.ObjectSchema<IInformationtypeFormValues> = () =>
  yup.object({
    id: yup.string(),
    name: yup.string().required(requiredMessage).max(max, maxError()),
    term: yup.string(),
    sensitivity: yup.string().required(requiredMessage),
    categories: yup.array().of(yup.string().required()).min(1, requiredMessage).required(),
    sources: yup.array().of(yup.string().required()).required(),
    productTeams: yup.array().of(yup.string().required()).required(),
    keywords: yup.array().of(yup.string().required()).required(),
    orgMaster: yup.string(),
    description: yup.string(),
    version: yup.number(),
  })

const dpDataProcessingSchema: () => yup.ObjectSchema<IDatabehandlingFormValues> = () =>
  yup.object({
    benyttesDatabehandler: yup.boolean(),
    databehandlere: yup.array().of(yup.string().required()).required(),
  })

export const databehandlerSchema: () => yup.ObjectSchema<IDatabehandlerFormValues> = () =>
  yup.object({
    id: yup.string(),
    navn: yup.string().max(max, maxError()).required('Databehandler må ha et navn'),
    avtaleeier: yup.string(),
    fagansvarlig: yup.array().of(yup.string().required()).required(),
    merknad: yup.string(),
    avtalereferanse: yup.string(),
    behandlingUtenforEuEos: yup.boolean(),
    version: yup.number(),
    overforingsgrunnlagUtenforEuEos: yup.string().test({
      name: 'overforingsgrunnlag',
      message: 'Du må velge et behandlingsgrunnlag',
      test: function () {
        const { parent } = this
        return !overforingsgrunnlagUtenforEuEosMissing(parent)
      },
    }),
    overforingsgrunnlagUtenforEuEosAnnet: yup.string().test({
      name: 'overforingsgrunnlagAnnet',
      message: 'Du må spesifisere overføringsgrunnlaget',
      test: function () {
        const { parent } = this
        return !overforingsgrunnlagUtenforEuEosAnnetMissing(parent)
      },
    }),
    landDataOverforesTil: yup
      .array()
      .of(yup.string().required())
      .required()
      .test({
        name: 'landDataOverforesTil',
        test: function () {
          const { parent } = this
          const error: boolean = landDataOverforesTilMissing(parent)
          if (!error) return true
          return this.createError({
            path: 'landDataOverforesTil',
            message: 'Du må angi hvilke(t) land',
          })
        },
      }),
  })

const databehandlingSchema: () => yup.ObjectSchema<IDatabehandlingFormValues> = () =>
  yup.object({
    benyttesDatabehandler: yup.boolean(),
    databehandlere: yup.array().of(yup.string().required()).required(),
  })

const missingArt9LegalBasisForSensitiveInfoType = (
  informationType: IInformationTypeShort,
  policy: IPolicyFormValues
) => {
  const ownLegalBasis: boolean =
    policy.legalBasesUse === ELegalBasesUse.DEDICATED_LEGAL_BASES ||
    policy.legalBasesUse === ELegalBasesUse.INHERITED_FROM_PROCESS
  const reqArt9: boolean =
    informationType && informationType.sensitivity.code === ESensitivityLevel.ART9
  const missingArt9 = !policy.legalBases.filter((legalBase: ILegalBasisFormValues) =>
    legalBase && legalBase.gdpr ? legalBase.gdpr.startsWith(ARTICLE_9_PREFIX) : undefined
  ).length
  const behandlingMissingArt9 = !policy.process.behandlingsgrunnlag?.filter(
    (legalBase: ILegalBasis) =>
      legalBase.gdpr.code ? legalBase.gdpr.code.startsWith(ARTICLE_9_PREFIX) : undefined
  ).length
  return ownLegalBasis && reqArt9 && missingArt9 && behandlingMissingArt9
}

const missingLegalBasisForDedicated = (policy: IPolicyFormValues) => {
  return policy.legalBasesUse === ELegalBasesUse.DEDICATED_LEGAL_BASES && !policy.legalBases.length
}

const missingArt6LegalBasisForInfoType = (policy: IPolicyFormValues) => {
  const ownLegalBasis: boolean =
    policy.legalBasesUse === ELegalBasesUse.DEDICATED_LEGAL_BASES ||
    policy.legalBasesUse === ELegalBasesUse.INHERITED_FROM_PROCESS
  const missingArt6 = !policy.legalBases.filter((legalBase: ILegalBasisFormValues) =>
    legalBase && legalBase.gdpr ? legalBase.gdpr.startsWith(ARTICLE_6_PREFIX) : undefined
  ).length
  const behandlingMissingArt6 = !policy.process.behandlingsgrunnlag?.filter(
    (legalBase: ILegalBasis) =>
      legalBase.gdpr.code ? legalBase.gdpr.code.startsWith(ARTICLE_6_PREFIX) : undefined
  ).length
  return ownLegalBasis && missingArt6 && behandlingMissingArt6
}

const subjectCategoryExists = (
  path: string,
  policy: IPolicyFormValues,
  context: yup.TestContext<any>,
  subjectCategoryList: ICode[]
) => {
  return subjectCategoryExistsGen(
    policy.informationType as IInformationTypeShort,
    policy.subjectCategories,
    path,
    context,
    policy.otherPolicies,
    subjectCategoryList
  )
}

const subjectCategoryExistsBatch = (
  path: string,
  otherPolicies: IPolicy[],
  it: IDocumentInfoTypeUse,
  context: yup.TestContext<any>,
  subjectCategoryList: ICode[]
) => {
  return subjectCategoryExistsGen(
    it.informationType,
    it.subjectCategories.map((subjectCategory) => subjectCategory.code),
    path,
    context,
    otherPolicies,
    subjectCategoryList
  )
}

const organiseringSchema: () => yup.ObjectSchema<IOrganiseringFormValues> = () =>
  yup.object({
    department: yup.string(), // TODO: Skal slettes
    nomAvdelingId: yup.string(),
    nomAvdelingNavn: yup.string(),
    seksjoner: yup
      .array()
      .of(
        yup.object({
          nomSeksjonId: yup.string().required(),
          nomSeksjonName: yup.string().required(),
        })
      )
      .required(),
    fylker: yup
      .array()
      .of(
        yup.object({
          nomId: yup.string().required(),
          nomName: yup.string().required(),
        })
      )
      .required(),
    navKontorer: yup
      .array()
      .of(
        yup.object({
          nomId: yup.string().required(),
          nomName: yup.string().required(),
        })
      )
      .required(),
    linja: yup.array().of(yup.string().required()).required(),
    team: yup.array().of(yup.string().required()).required(),
    system: yup.array().of(yup.string().required()).required(),
    avsender: yup.array().of(yup.string().required()).required(),
  })

export const dpProcessSchema: () => yup.ObjectSchema<IDpProcessFormValues> = () =>
  yup.object({
    affiliation: organiseringSchema().required(),
    art10: yup.boolean(),
    art9: yup.boolean(),
    dataProcessingAgreements: yup.array().of(yup.string().required()).required(),
    description: yup.string(),
    end: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    externalProcessResponsible: yup.string(),
    id: yup.string(),
    name: yup.string().required(requiredMessage),
    purposeDescription: yup.string(),
    retention: yup.object({
      retentionMonths: yup.number(),
      retentionStart: yup.string(),
    }),
    start: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    subDataProcessing: dpDataProcessingSchema(),
    version: yup.number(),
  })

export const createDocumentSchema: () => yup.ObjectSchema<ICreateDocumentFormValues> = () =>
  yup.object({
    name: yup.string().required(requiredMessage),
    description: yup.string().required(requiredMessage),
    dataAccessClass: yup.string().required(requiredMessage),
    informationTypes: yup
      .array()
      .of(
        yup.object({
          id: yup.string(),
          informationTypeId: yup.string().required(requiredMessage),
          subjectCategories: yup
            .array()
            .of(yup.string().required())
            .min(1, requiredMessage)
            .required(),
        })
      )
      .min(1, requiredMessage)
      .required(),
  })

export const legalBasisSchema: () => yup.ObjectSchema<ILegalBasisFormValues> = () =>
  yup.object({
    gdpr: yup.string().required(requiredMessage),
    nationalLaw: yup.string().when('gdpr', {
      is: (gdpr?: string) => NATIONAL_LAW_GDPR_ARTICLES.indexOf(gdpr || '') >= 0,
      then: () => yup.string().required('Artikkelen krever nasjonal lov'),
      otherwise: () => yup.string(),
    }),
    description: yup.string().when('gdpr', {
      is: (gdpr?: string) => DESCRIPTION_GDPR_ARTICLES.indexOf(gdpr || '') >= 0,
      then: () => yup.string().required('Artikkelen krever ytterligere beskrivelse'),
      otherwise: () => yup.string(),
    }),
    key: yup.string(),
  })

export const codeListSchema: () => yup.ObjectSchema<ICode> = () =>
  yup.object({
    list: yup.mixed<EListName>().required(requiredMessage),
    code: yup
      .string()
      .matches(/^[A-Z_]+$/, 'Der er ikke tilatt med små bokstaver, mellomrom, æ, ø og å i code.')
      .required(requiredMessage),
    shortName: yup.string().required(requiredMessage),
    description: yup.string().required(requiredMessage),
    invalidCode: yup.boolean(),
    version: yup.number(),
  })

const utleveringUtenforEuEosSchema: () => yup.ObjectSchema<IUtleveringUtenforEuEos> = () =>
  yup.object({
    utleveresPersonopplysningerUtenforEuEos: yup.boolean(),
    land: yup.array().of(yup.string().required()).required(),
    trygdeavtalereferanse: yup.string(),
    trygdeomrade: yup.string(),
  })

export const utleveringSchema: () => yup.ObjectSchema<IUtleveringFormValues> = () =>
  yup.object({
    id: yup.string(),
    mottaker: yup.string(),
    navn: yup.string().required(requiredMessage),
    formal: yup.string().required(requiredMessage),
    ytterligereBeskrivelse: yup.string(),
    dokumentId: yup.string(),
    document: ignore().nullable(), // TODO: dokument
    legalBases: yup.array().of(legalBasisSchema().required()).required(), // TODO: behandlingsgrunnlag
    legalBasesOpen: yup.boolean().oneOf([false], legalBasesOpenMessage).required(), // TODO: behandlingsgrunnlagApen?
    gyldigFra: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    gyldigTil: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    processes: yup.array<any>().min(1, requiredMessage).required(requiredMessage), // TODO: behandlinger
    utenforEuEos: utleveringUtenforEuEosSchema().required(),
    behandlingIder: yup.array().of(yup.string().required()).default([]).required(),
    informationTypes: yup.array<IInformationTypeShort>(), // TODO: opplysningstyper
    p360Saksnummer: yup.string(),
    thirdCountryReceiver: yup.boolean(),
    unntakTaushetspliktVurdert: yup.boolean().required(requiredMessage),
    unntakTaushetspliktBeskrivelse: yup.string().when('unntakTaushetspliktVurdert', {
      is: (value: unknown) => value === true || value === false,
      then: () => yup.string().required(requiredMessage),
      otherwise: () => yup.string(),
    }),
    avdeling: yup.string(),
    nomAvdelingId: yup.string(),
    nomAvdelingNavn: yup.string(),
    team: yup.array<any>(),
    version: yup.number(),
  })

export const addDocumentToBehandlingSchema: () => yup.ObjectSchema<IAddDocumentToBehandlingFormValues> =
  () =>
    yup.object({
      document: yup.mixed<any>().required(requiredMessage),
      informationTypes: yup.array<any>().required().min(1, requiredMessage),
      behandling: yup.mixed<ICustomizedBehandling>().required(requiredMessage),
      linkDocumentToPolicies: yup.boolean().required(),
    })

const addBatchInfoTypeUseSchema: () => yup.ObjectSchema<IDocumentInfoTypeUse> = () =>
  yup.object({
    informationTypeId: yup.string().required(),
    informationType: yup.mixed<IInformationTypeShort>().required(requiredMessage),
    subjectCategories: yup.array<any>().required(requiredMessage).min(1, requiredMessage),
  })

export const behandlingSchema: (purposeList: ICode[]) => yup.ObjectSchema<IBehandlingFormValues> = (
  purposeList: ICode[]
) =>
  yup.object({
    id: yup.string(),
    navn: yup.string().max(max, maxError()).required(requiredMessage),
    behandlingsaktivitet: yup
      .array()
      .of(
        yup
          .string()
          .oneOf(
            purposeList.map((p) => p.code),
            requiredMessage
          )
          .required(requiredMessage)
      )
      .min(1, requiredMessage)
      .required(requiredMessage),
    formal: yup.string(),
    version: yup.number(),
    ytterligereBeskrivelse: yup.string(),
    behandlingsNivaa: yup
      .mixed<EBehandlingsNivaa>()
      .oneOf(Object.values(EBehandlingsNivaa))
      .required(requiredMessage),
    overordnetBehandling: yup.mixed<IBehandlingShort>().when('behandlingsNivaa', {
      is: EBehandlingsNivaa.UNDERORDNET,
      then: (schema) =>
        schema.required('Du må velge hvilken behandling som skal være den overordnede'),
      otherwise: (schema) => schema,
    }),
    underordnetBehandlinger: yup.array().of(yup.mixed<IBehandlingShort>().nonNullable().required()),
    relasjonsDato: yup.string(),
    sistGodkjentAvvikFraOverordnetBehandling: yup.string(),
    avviksBegrunnelse: yup.string(),
    organisering: yup.object({
      department: yup.string(), // TODO: Skal slettes
      nomAvdelingId: yup.string(),
      nomAvdelingNavn: yup.string(),
      seksjoner: yup
        .array()
        .of(
          yup.object({
            nomSeksjonId: yup.string().required(),
            nomSeksjonName: yup.string().required(),
          })
        )
        .required(),
      fylker: yup
        .array()
        .of(
          yup.object({
            nomId: yup.string().required(),
            nomName: yup.string().required(),
          })
        )
        .required(),
      navKontorer: yup
        .array()
        .of(
          yup.object({
            nomId: yup.string().required(),
            nomName: yup.string().required(),
          })
        )
        .required(),
      linja: yup.array().of(yup.string().required()).required(),
      team: yup.array().of(yup.string().required()).required(),
      system: yup.array().of(yup.string().required()).required(),
      avsender: yup.array().of(yup.string().required()).required(),
    }),
    fellesBehandlingsansvarlig: yup.string(),
    behandlingsgrunnlag: yup.array().of(legalBasisSchema().required()).required(),
    behandlingsgrunnlagOpen: yup.boolean().oneOf([false], legalBasesOpenMessage).required(),
    gyldigFra: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    gyldigTil: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
    helautomatiskBehandling: yup.boolean(),
    brukerAlleOpplysningstyper: yup.boolean(),
    benyttesProfilering: yup.boolean(),
    kiBruk: yup.object({
      benyttesKi: yup.boolean(),
      rolleBeskrivelse: yup.string().test({
        name: 'rolleBeskrivelseTest',
        message: 'Feltet er påkrevd',
        test: function (rolleBeskrivelse) {
          const { parent } = this
          if (parent.benyttesKi && (rolleBeskrivelse === '' || rolleBeskrivelse === undefined)) {
            return false
          }
          return true
        },
      }),
      gjenbrukesPersonopplysninger: yup.boolean(),
      gyldigFra: yup.string().test({
        name: 'gyldigFraTest',
        message: incorrectDateMessage,
        test: function (gyldigFra) {
          const { parent } = this
          if (parent.benyttesKi || parent.gjenbrukesPersonopplysninger) {
            if (gyldigFra && gyldigFra.match(DATE_REGEX)) {
              return true
            } else {
              return false
            }
          } else {
            return true
          }
        },
      }),
      gyldigTil: yup.string().matches(DATE_REGEX, { message: incorrectDateMessage }),
      modellregId: yup.string().test({
        name: 'modellregIdTest',
        message: 'Feltet er påkrevd',
        test: function (modellregId) {
          const { parent } = this
          if (
            parent.gjenbrukesPersonopplysninger &&
            (modellregId === '' || modellregId === undefined)
          ) {
            return false
          }
          return true
        },
      }),
    }),
    databehandling: databehandlingSchema(),
    lagringsbehov: yup.object({
      omfattesAvLagringsVedtak: yup.boolean(),
      lagringstidMnd: yup.number(),
      lagresFra: yup.string(),
      referanse: yup.string(),
    }),
    status: yup.mixed<EBehandlingsStatus>().oneOf(Object.values(EBehandlingsStatus)),
    pvk: yup.object({
      annenBegrunnelse: yup.string(),
      behovForPvk: yup.boolean(),
      innfortINav: yup.boolean().required(),
      referanseTilPvk: yup.string(),
      risikoeier: yup.string(),
      risikoeierAnsvar: yup.string(),
      begrunnelseForIngenPvk: yup.array().of(yup.string().required()).required(),
    }),
    disclosures: yup.array<IUtlevering>().required(), // TODO: utleveringer
  })

export const policySchema: (subjectCategoryList: ICode[]) => yup.ObjectSchema<IPolicyFormValues> = (
  subjectCategoryList
) =>
  yup.object({
    informationType: yup
      .mixed<IInformationTypeShort>()
      .required(requiredMessage)
      .test({
        name: 'policyHasArt9',
        message: 'Opplysningstypen krever et behandlingsgrunnlag med artikkel 9',
        test: function (informationType: IInformationTypeShort) {
          const { parent } = this
          return !missingArt9LegalBasisForSensitiveInfoType(informationType, parent)
        },
      })
      .test({
        name: 'policyHasArt6',
        message: 'Opplysningstypen krever et behandlingsgrunnlag med artikkel 6',
        test: function () {
          const { parent } = this
          return !missingArt6LegalBasisForInfoType(parent)
        },
      }),
    subjectCategories: yup
      .array()
      .of(yup.string().required())
      .required(requiredMessage)
      .min(1, requiredMessage)
      .test({
        name: 'duplicateSubjectCategory',
        message: 'placeholder',
        test: function (_val: string[], context: yup.TestContext<yup.AnyObject>) {
          const { parent, path } = this
          return subjectCategoryExists(path, parent, context, subjectCategoryList)
        },
      }),
    legalBasesUse: yup
      .mixed<ELegalBasesUse>()
      .oneOf(Object.values(ELegalBasesUse))
      .required(requiredMessage)
      .test({
        name: 'policyHasLegalBasisIfDedicated',
        message: 'Ingen behandlingsgrunnlag valgt',
        test: function () {
          const { parent } = this
          return !missingLegalBasisForDedicated(parent)
        },
      }),
    legalBases: yup.array().of(legalBasisSchema().required()).required(),
    legalBasesOpen: yup.boolean().oneOf([false], legalBasesOpenMessage).required(),
    process: yup.object({
      // TODO: behandling
      id: yup.string().required(),
      navn: yup.string().required(),
      behandlingsgrunnlag: yup.array<ILegalBasis>().required(),
    }),
    purposes: yup.array().of(yup.string().required()).required(),
    id: yup.string(),
    documentIds: yup.array().of(yup.string().required()).required(),
    otherPolicies: yup.array<any>().default([]), // only used for validations
    version: yup.number(),
  })

export const addBatchInfoTypesToBehandlingSchema: (
  otherPolicies: IPolicy[],
  subjectCategoryList: ICode[]
) => yup.ObjectSchema<IAddDocumentToBehandlingFormValues> = (otherPolicies, subjectCategoryList) =>
  yup.object({
    informationTypes: yup
      .array()
      .of(
        addBatchInfoTypeUseSchema()
          .required()
          .test({
            name: 'duplicateSubjectCategory',
            message: 'placeholder',
            test: function (
              informationTypeUse: IDocumentInfoTypeUse,
              context: yup.TestContext<any>
            ) {
              const { path } = this
              return subjectCategoryExistsBatch(
                path,
                otherPolicies,
                informationTypeUse,
                context,
                subjectCategoryList
              )
            },
          })
      )
      .min(1, requiredMessage)
      .required(requiredMessage),
    linkDocumentToPolicies: yup.boolean().default(false).oneOf([false]),
    behandling: yup.mixed<ICustomizedBehandling>().required(requiredMessage),
    document: ignore().nullable(),
  })
