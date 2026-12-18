'use client'

import {
  Button,
  ErrorMessage,
  ErrorSummary,
  Modal,
  Select,
  TextField,
  Textarea,
} from '@navikt/ds-react'
import {
  Field,
  FieldArray,
  FieldArrayRenderProps,
  FieldProps,
  Form,
  Formik,
  FormikProps,
  getIn,
} from 'formik'
import { KeyboardEvent, useContext, useEffect, useState } from 'react'
import { EListName, ICountryCode } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { getAvdelingOptions } from '../../api/NomApi'
import { IDocument, IUtleveringFormValues, TOption } from '../../constants'
import BoolField from '../Behandling/common/BoolField'
import FieldLegalBasis from '../Behandling/common/FieldLegalBasis'
import { Error, ModalLabel } from '../common/ModalSchema'
import SelectBehandling from '../common/SelectBehandling'
import SelectDocument from '../common/SelectDocument'
import SelectInformationTypes from '../common/SelectInformationTypes'
import { renderTagList } from '../common/TagList'
import FieldProductTeam from '../common/form/FieldProductTeam'
import { utleveringSchema } from '../common/schemaValidation'

type TFormikError = unknown

const pathToAnchorId = (path: string): string => path.replace(/[^a-zA-Z0-9_-]/g, '-')

const ANCHOR_ID_PREFIX = 'thirdparty-'

const errorSummaryFieldOrder: string[] = [
  'mottaker',
  'navn',
  'formal',
  'ytterligereBeskrivelse',
  'processes',
  'informationTypes',
  'document',
  'p360Saksnummer',
  'utenforEuEos.utleveresPersonopplysningerUtenforEuEos',
  'utenforEuEos.land',
  'utenforEuEos.trygdeavtalereferanse',
  'utenforEuEos.trygdeomrade',
  'unntakTaushetspliktVurdert',
  'unntakTaushetspliktBeskrivelse',
  'nomAvdelingId',
  'team',
  'legalBasesOpen',
]

const errorSummaryFieldLabels: Record<string, string> = {
  mottaker: 'Mottaker',
  navn: 'Navn på utlevering',
  formal: 'Formål',
  ytterligereBeskrivelse: 'Ytterligere beskrivelse',
  processes: 'Relaterte behandlinger',
  informationTypes: 'Opplysningstyper',
  document: 'Dokument',
  p360Saksnummer: 'Saksnummer i Public 360',
  'utenforEuEos.utleveresPersonopplysningerUtenforEuEos':
    'Utleveres personopplysningene til land utenfor EU/EØS?',
  'utenforEuEos.land': 'Land',
  'utenforEuEos.trygdeavtalereferanse': 'Oppgi referanse til trygdeavtale',
  'utenforEuEos.trygdeomrade': 'Trygdeområde',
  unntakTaushetspliktVurdert: 'Hjemmel for unntak fra taushetsplikt er vurdert',
  unntakTaushetspliktBeskrivelse: 'Begrunnelse / hjemmel for unntak fra taushetsplikt',
  nomAvdelingId: 'Avdeling',
  team: 'Team (Oppslag i Teamkatalogen)',
  legalBasesOpen: 'Behandlingsgrunnlag for hele behandlingen',
}

const errorSummaryOrderIndex = (path: string): number => {
  const normalizedPath = path.replace(/\[\d+\]/g, '')
  const index = errorSummaryFieldOrder.indexOf(normalizedPath)
  return index === -1 ? Number.MAX_SAFE_INTEGER : index
}

const buildErrorSummaryItems = (
  errors: TFormikError
): Array<{ anchorId: string; message: string }> => {
  const sorted = flattenFormikErrors(errors)
    .filter((e) => e.message && e.path)
    .map((e) => ({
      path: e.path,
      anchorId: fieldId(e.path),
      message: e.message,
    }))
    .sort((a, b) => {
      const aIndex = errorSummaryOrderIndex(a.path)
      const bIndex = errorSummaryOrderIndex(b.path)
      if (aIndex !== bIndex) return aIndex - bIndex
      return a.anchorId.localeCompare(b.anchorId)
    })

  const seen = new Set<string>()
  return sorted
    .filter((e) => {
      if (seen.has(e.anchorId)) return false
      seen.add(e.anchorId)
      return true
    })
    .map(({ anchorId, message, path }) => {
      const normalizedPath = path.replace(/\[\d+\]/g, '')
      const label = errorSummaryFieldLabels[normalizedPath]
      return { anchorId, message: label ? `${label}: ${message}` : message }
    })
}

const flattenFormikErrors = (
  errors: TFormikError,
  basePath = ''
): Array<{ path: string; message: string }> => {
  if (!errors) return []

  if (typeof errors === 'string') {
    return basePath ? [{ path: basePath, message: errors }] : [{ path: '', message: errors }]
  }

  if (Array.isArray(errors)) {
    return errors.flatMap((value, index) => flattenFormikErrors(value, `${basePath}[${index}]`))
  }

  if (typeof errors === 'object') {
    return Object.entries(errors as Record<string, unknown>).flatMap(([key, value]) =>
      flattenFormikErrors(value, basePath ? `${basePath}.${key}` : key)
    )
  }

  return []
}

const focusById = (anchorId: string) => {
  const el = document.getElementById(anchorId)
  if (!el) return

  el.scrollIntoView({ block: 'center' })

  if ('focus' in el && typeof (el as any).focus === 'function') {
    ;(el as any).focus()
  }
}

const fieldId = (fieldName: string) => `${ANCHOR_ID_PREFIX}${pathToAnchorId(fieldName)}`

interface IFieldMottakerProps {
  value?: string
  disabled: boolean | undefined
}

const FieldMottaker = (props: IFieldMottakerProps) => {
  const { value, disabled } = props
  const [mottakerValue, setMottakerValue] = useState<string>(value ? value : '')
  const { utils: codelistUtils } = useContext(CodelistContext)

  return (
    <Field name='mottaker'>
      {({ form }: FieldProps<IUtleveringFormValues>) => (
        <Select
          className='w-full'
          id={fieldId('mottaker')}
          label=''
          hideLabel
          aria-label='Velg mottaker'
          onChange={(event) => {
            setMottakerValue(event.target.value)
            form.setFieldValue('mottaker', event.target.value ? event.target.value : undefined)
          }}
          value={mottakerValue}
          disabled={disabled}
        >
          <option value=''>Velg mottaker</option>
          {codelistUtils.getParsedOptions(EListName.THIRD_PARTY).map((thirdparty) => (
            <option key={thirdparty.id} value={thirdparty.id}>
              {thirdparty.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  )
}

interface IFieldTextareaProps {
  fieldName: string
  fieldValue?: string
  placeholder?: string
}

const FieldTextarea = (props: IFieldTextareaProps) => {
  const { fieldName, fieldValue, placeholder } = props

  return (
    <Field name={fieldName}>
      {({ field, form }: FieldProps<string, IUtleveringFormValues>) => {
        const fieldError = getIn(form.errors, fieldName)
        const message = typeof fieldError === 'string' ? fieldError : undefined
        const showError = !!message && (!!getIn(form.touched, fieldName) || form.submitCount > 0)

        return (
          <Textarea
            {...field}
            className='w-full'
            id={fieldId(fieldName)}
            label=''
            hideLabel
            placeholder={placeholder}
            rows={4}
            error={showError ? message : undefined}
            onKeyDown={(enter: KeyboardEvent<HTMLTextAreaElement>) => {
              if (enter.key === 'Enter') form.setFieldValue(fieldName, fieldValue + '\n')
            }}
          />
        )
      }}
    </Field>
  )
}

interface IFieldInputProps {
  fieldName: string
  fieldValue?: string
}

const FieldInput = (props: IFieldInputProps) => {
  const { fieldName } = props

  return (
    <Field name={fieldName}>
      {({ field, form }: FieldProps<string, IUtleveringFormValues>) => {
        const fieldError = getIn(form.errors, fieldName)
        const message = typeof fieldError === 'string' ? fieldError : undefined
        const showError = !!message && (!!getIn(form.touched, fieldName) || form.submitCount > 0)

        return (
          <TextField
            className='w-full'
            id={fieldId(fieldName)}
            {...field}
            label=''
            hideLabel
            error={showError ? message : undefined}
          />
        )
      }}
    </Field>
  )
}

type TModalThirdPartyProps = {
  title?: string
  isOpen: boolean
  disableMottakerField?: boolean | undefined
  initialValues: IUtleveringFormValues
  errorOnCreate: any | undefined
  submit: (values: IUtleveringFormValues) => void
  onClose: () => void
}

const ModalThirdParty = (props: TModalThirdPartyProps) => {
  const { submit, errorOnCreate, onClose, isOpen, disableMottakerField, initialValues, title } =
    props
  const [alleAvdelingOptions, setAlleAvdelingOptions] = useState<TOption[]>([])
  const { utils: codelistUtils } = useContext(CodelistContext)

  useEffect(() => {
    ;(async () => {
      await getAvdelingOptions().then(setAlleAvdelingOptions)
    })()
  }, [])

  return (
    <Modal onClose={onClose} open={isOpen} header={{ heading: title || '' }} width='1050px'>
      <Formik
        initialValues={initialValues}
        onSubmit={(values) => {
          submit({
            ...values,
            behandlingIder: values.processes.map((behandling) => behandling.id),
          })
        }}
        validationSchema={utleveringSchema()}
      >
        {(formikBag: FormikProps<IUtleveringFormValues>) => (
          <>
            <Modal.Body>
              <div className='w-240 px-8'>
                <Form id='modal-third-party-form'>
                  <div className='w-full mt-4'>
                    <ModalLabel label='Mottaker' fullwidth />
                    <div className='mt-2'>
                      <FieldMottaker
                        value={formikBag.values.mottaker}
                        disabled={disableMottakerField}
                      />
                    </div>
                  </div>

                  <div className='w-full mt-4'>
                    <ModalLabel
                      label='Navn på utlevering'
                      tooltip='Et kort navn som beskriver hva utleveringen går ut på. Eksempel: Utlevering av syke- og uføreopplysninger fra Nav til forsikringsselskap.'
                      fullwidth
                    />
                    <div className='mt-2'>
                      <FieldInput fieldName='navn' fieldValue={formikBag.values.navn} />
                    </div>
                  </div>

                  <div className='w-full mt-4'>
                    <ModalLabel
                      label='Formål'
                      tooltip='Beskriv formålet med utleveringen til mottaker. Eksempel: Formålet er å bidra til at forsikringsselskap kan motta opplysninger fra Nav som er nødvendig for å behandle en forsikringssak.'
                      fullwidth
                    />
                    <div className='mt-2'>
                      <FieldTextarea fieldName='formal' fieldValue={formikBag.values.formal} />
                    </div>
                  </div>

                  <div className='w-full mt-4'>
                    <ModalLabel
                      label='Ytterligere beskrivelse'
                      tooltip='Relevant informasjon som ikke passer inn i andre felt kan beskrives her. For eksempel hva slags type informasjon som utleveres, regelmessighet eller lignende.'
                      fullwidth
                    />
                    <div className='mt-2'>
                      <FieldTextarea
                        fieldName='ytterligereBeskrivelse'
                        fieldValue={formikBag.values.ytterligereBeskrivelse}
                      />
                    </div>
                  </div>
                  <Error fieldName='ytterligereBeskrivelse' fullWidth />

                  <div className='w-full mt-4'>
                    <ModalLabel label='Relaterte behandlinger' fullwidth />
                    <div className='mt-2 w-full'>
                      <SelectBehandling
                        formikBag={formikBag}
                        inputId={fieldId('processes')}
                        hasError={
                          !!getIn(formikBag.errors, 'processes') && formikBag.submitCount > 0
                        }
                      />
                    </div>

                    {(() => {
                      const fieldError = getIn(formikBag.errors, 'processes')
                      const message =
                        typeof fieldError === 'string'
                          ? fieldError
                          : flattenFormikErrors(fieldError, 'processes').find((e) => e.message)
                              ?.message
                      const showError = !!message && formikBag.submitCount > 0

                      if (!showError) return null

                      return (
                        <div className='navds-form-field__error pt-2' aria-live='polite'>
                          <ErrorMessage>{message}</ErrorMessage>
                        </div>
                      )
                    })()}
                  </div>

                  <div className='w-full mt-4'>
                    <ModalLabel label='Opplysningstyper' fullwidth />
                    <div className='mt-2 w-full' id={fieldId('informationTypes')}>
                      <SelectInformationTypes formikBag={formikBag} />
                    </div>
                  </div>

                  <div className='w-full mt-4'>
                    <ModalLabel
                      label='Dokument'
                      tooltip='En samling av opplysningstyper. Sykmelding og inntektsmelding er eksempel på dokumenter som inneholder flere opplysningstyper.'
                      fullwidth
                    />
                    <div className='mt-2' id={fieldId('document')}>
                      <Field name='document'>
                        {({ form }: FieldProps<IUtleveringFormValues>) => (
                          <SelectDocument
                            form={form}
                            handleChange={(document: IDocument | undefined) => {
                              formikBag.setFieldValue('document', document)
                            }}
                          />
                        )}
                      </Field>
                    </div>
                  </div>
                  <Error fieldName='document' fullWidth />

                  <div className='w-full mt-4'>
                    <ModalLabel label='Saksnummer i Public 360' fullwidth />
                    <div className='mt-2'>
                      <FieldInput
                        fieldName='p360Saksnummer'
                        fieldValue={formikBag.values.p360Saksnummer}
                      />
                    </div>
                  </div>
                  <Error fieldName='p360Saksnummer' fullWidth />

                  <div className='w-full mt-4'>
                    <ModalLabel
                      label='Utleveres personopplysningene til land utenfor EU/EØS?'
                      fullwidth
                    />
                    <div
                      className='mt-2'
                      id={fieldId('utenforEuEos.utleveresPersonopplysningerUtenforEuEos')}
                    >
                      <BoolField
                        fieldName='utenforEuEos.utleveresPersonopplysningerUtenforEuEos'
                        value={
                          formikBag.values.utenforEuEos.utleveresPersonopplysningerUtenforEuEos
                        }
                        direction='horizontal'
                        justifyContent='flex-start'
                      />
                    </div>
                  </div>

                  {formikBag.values.utenforEuEos.utleveresPersonopplysningerUtenforEuEos && (
                    <>
                      <div className='w-full mt-4'>
                        <ModalLabel label='Land' fullwidth />
                        <div className='mt-2'>
                          <FieldArray
                            name='utenforEuEos.land'
                            render={(arrayHelpers: FieldArrayRenderProps) => (
                              <div className='w-full'>
                                <div>
                                  <Select
                                    className='w-full'
                                    id={fieldId('utenforEuEos.land')}
                                    label=''
                                    hideLabel
                                    aria-label='Velg land'
                                    onChange={(event) => {
                                      if (event.target.value) {
                                        arrayHelpers.form.setFieldValue('utenforEuEos.land', [
                                          ...formikBag.values.utenforEuEos.land,
                                          event.target.value,
                                        ])
                                      }
                                    }}
                                  >
                                    <option value=''>Velg land</option>
                                    {codelistUtils
                                      .getCountryCodesOutsideEu()
                                      .map((code: ICountryCode) => ({
                                        id: code.code,
                                        label: code.description,
                                      }))
                                      .filter(
                                        (code) =>
                                          !formikBag.values.utenforEuEos.land.includes(code.id)
                                      )
                                      .map((country) => (
                                        <option key={country.id} value={country.id}>
                                          {country.label}
                                        </option>
                                      ))}
                                  </Select>
                                </div>
                                <div className='mt-2 flex flex-wrap gap-2'>
                                  {renderTagList(
                                    formikBag.values.utenforEuEos.land.map((country) =>
                                      codelistUtils.countryName(country)
                                    ),
                                    arrayHelpers
                                  )}
                                </div>
                              </div>
                            )}
                          />
                        </div>
                      </div>

                      <div className='w-full mt-4'>
                        <ModalLabel label='Oppgi referanse til trygdeavtale' fullwidth />
                        <div className='mt-2'>
                          <FieldInput
                            fieldName='utenforEuEos.trygdeavtalereferanse'
                            fieldValue={formikBag.values.utenforEuEos.trygdeavtalereferanse}
                          />
                        </div>
                      </div>

                      <div className='w-full mt-4'>
                        <ModalLabel label='Trygdeområde' fullwidth />
                        <div className='mt-2'>
                          <FieldInput
                            fieldName='utenforEuEos.trygdeomrade'
                            fieldValue={formikBag.values.utenforEuEos.trygdeomrade}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className='w-full mt-4'>
                    <ModalLabel label='Hjemmel for unntak fra taushetsplikt er vurdert' fullwidth />
                    <div className='mt-2'>
                      <BoolField
                        id={fieldId('unntakTaushetspliktVurdert')}
                        fieldName='unntakTaushetspliktVurdert'
                        value={formikBag.values.unntakTaushetspliktVurdert}
                        omitUndefined={true}
                        direction='horizontal'
                        justifyContent='flex-start'
                      />
                    </div>
                  </div>
                  {formikBag.values.unntakTaushetspliktVurdert !== undefined && (
                    <>
                      <div className='w-full mt-4'>
                        <ModalLabel
                          label={
                            formikBag.values.unntakTaushetspliktVurdert
                              ? 'Hjemmel for unntak fra taushetsplikt, og ev. referanse til vurderingen'
                              : 'Begrunnelse for at hjemmel for unntak for taushetsplikt ikke er vurdert'
                          }
                          fullwidth
                        />
                        <div className='mt-2'>
                          <FieldTextarea
                            fieldName='unntakTaushetspliktBeskrivelse'
                            fieldValue={formikBag.values.unntakTaushetspliktBeskrivelse}
                          />
                        </div>
                        <Error fieldName='unntakTaushetspliktBeskrivelse' fullWidth />
                      </div>
                    </>
                  )}

                  <div className='mt-5'>
                    <div className='mb-6'>
                      <h3 className='text-xl font-semibold mb-4'>Organisering</h3>
                      <div className='w-full'>
                        <ModalLabel
                          label='Avdeling'
                          tooltip='Angi hvilken avdeling som har hovedansvar for behandlingen.'
                          fullwidth
                        />

                        <div className='mt-2'>
                          <Select
                            className='w-full'
                            id={fieldId('nomAvdelingId')}
                            label='Velg avdeling'
                            hideLabel
                            aria-label='Velg avdeling'
                            onChange={async (event) => {
                              const selectedValue = event.target.value

                              if (!selectedValue) {
                                await formikBag.setFieldValue('nomAvdelingId', '')
                                await formikBag.setFieldValue('nomAvdelingNavn', '')
                                return
                              }

                              const selected = alleAvdelingOptions.find(
                                (avdeling) => String(avdeling.value) === selectedValue
                              )

                              await formikBag.setFieldValue('nomAvdelingId', selectedValue)
                              await formikBag.setFieldValue(
                                'nomAvdelingNavn',
                                typeof selected?.label === 'string'
                                  ? selected?.label
                                  : String(selected?.label ?? '')
                              )
                            }}
                            value={formikBag.values.nomAvdelingId ?? ''}
                          >
                            <option value=''>Velg avdeling</option>
                            {alleAvdelingOptions.map((department) => (
                              <option key={department.value} value={department.value}>
                                {department.label}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div className='mt-4'>
                          <ModalLabel
                            label='Team (Oppslag i Teamkatalogen)'
                            tooltip='Angi hvilke team som har forvaltningsansvaret for IT-systemene.'
                            fullwidth
                          />
                          <div className='mt-2' id={fieldId('team')}>
                            <FieldProductTeam
                              productTeams={formikBag.values.team || []}
                              fieldName='team'
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className='text-xl font-semibold mb-4' id={fieldId('legalBasesOpen')}>
                        Behandlingsgrunnlag for hele behandlingen
                      </h3>
                      <div className='mt-4'>
                        <FieldLegalBasis
                          formikBag={formikBag}
                          codelistUtils={codelistUtils}
                          layout='vertical'
                        />
                      </div>
                      <Error
                        fieldName='legalBasesOpen'
                        fullWidth={true}
                        messageClassName='!text-(--a-text-danger)'
                      />
                    </div>
                  </div>
                </Form>
              </div>
            </Modal.Body>

            <Modal.Footer>
              <div className='w-full flex flex-col gap-4'>
                {formikBag.submitCount > 0 && Object.keys(formikBag.errors ?? {}).length > 0 && (
                  <div className='max-h-48 overflow-auto'>
                    <ErrorSummary
                      className='polly-error-summary-flush'
                      heading='Du må rette disse feilene før du kan lagre'
                      size='small'
                    >
                      {buildErrorSummaryItems(formikBag.errors).map((e) => (
                        <ErrorSummary.Item
                          key={e.anchorId}
                          href={`#${e.anchorId}`}
                          onClick={(evt) => {
                            evt.preventDefault()
                            focusById(e.anchorId)
                          }}
                        >
                          {e.message}
                        </ErrorSummary.Item>
                      ))}
                    </ErrorSummary>
                  </div>
                )}

                <div className='flex items-end justify-between gap-4'>
                  <div className='self-end'>{errorOnCreate && <p>{errorOnCreate}</p>}</div>
                  <div className='flex justify-end gap-2'>
                    <Button type='button' variant='tertiary' onClick={() => onClose()}>
                      Avbryt
                    </Button>
                    <Button type='submit' form='modal-third-party-form'>
                      Lagre
                    </Button>
                  </div>
                </div>
              </div>
            </Modal.Footer>
          </>
        )}
      </Formik>
    </Modal>
  )
}

export default ModalThirdParty
