import { Select } from '@navikt/ds-react'
import {
  Field,
  FieldArray,
  FieldArrayRenderProps,
  FieldProps,
  getIn,
  useFormikContext,
} from 'formik'
import { useEffect, useState } from 'react'
import { getAvdelingOptions, getSeksjonOptions } from '../../../api/NomApi'
import { IBehandlingFormValues, INomSeksjon, TOption } from '../../../constants'
import { ModalLabel } from '../../common/ModalSchema'
import { renderTagList } from '../../common/TagList'

interface IFieldDepartmentProps {
  department?: string
}

const FieldAvdeling = (props: IFieldDepartmentProps) => {
  const { department } = props
  const { errors, touched, submitCount, values, setFieldValue } =
    useFormikContext<IBehandlingFormValues>()
  const [alleAvdelingOptions, setAlleAvdelingOptions] = useState<TOption[]>([])
  const [value, setValue] = useState<string>(department ? department : '')
  const [seksjonForAvdeling, setSeksjonForAvdeling] = useState<TOption[]>([])

  const departmentHasError = !!getIn(errors, 'organisering.nomAvdelingId')
  const departmentTouched = !!getIn(touched, 'organisering.nomAvdelingId')
  const showDepartmentError = departmentHasError && (departmentTouched || submitCount > 0)

  const seksjonerHasError = !!getIn(errors, 'organisering.seksjoner')
  const seksjonerTouched = !!getIn(touched, 'organisering.seksjoner')
  const showSeksjonerError = seksjonerHasError && (seksjonerTouched || submitCount > 0)

  useEffect(() => {
    const current = values.organisering?.seksjoner ?? []
    const cleaned = current.filter((s) => !!s?.nomSeksjonId && !!s?.nomSeksjonName)

    if (cleaned.length !== current.length) {
      setFieldValue('organisering.seksjoner', cleaned, false)
    }
  }, [setFieldValue, values.organisering?.seksjoner])

  useEffect(() => {
    ;(async () => {
      await getAvdelingOptions().then(setAlleAvdelingOptions)
    })()
  }, [])

  useEffect(() => {
    ;(async () => {
      if (value !== '' && value !== undefined) {
        await getSeksjonOptions(value).then(setSeksjonForAvdeling)
      }
    })()
  }, [value])

  return (
    <div>
      <Field name='organisering.nomAvdelingId'>
        {(fieldProps: FieldProps) => (
          <div className='w-full'>
            <Select
              id='organisering-nomAvdelingId'
              label='Velg avdeling'
              hideLabel
              error={showDepartmentError}
              value={value}
              onChange={async (event) => {
                setValue(event.target.value)

                if (event.target.value !== fieldProps.form.values.organisering.nomAvdelingId) {
                  await fieldProps.form.setFieldValue('organisering.seksjoner', [])
                }

                await fieldProps.form.setFieldValue(
                  'organisering.nomAvdelingId',
                  event.target.value
                )
                await fieldProps.form.setFieldValue(
                  'organisering.nomAvdelingNavn',
                  alleAvdelingOptions.filter((avdeling) => avdeling.value === event.target.value)[0]
                    .label
                )
              }}
            >
              <option value=''>Velg avdeling</option>
              {alleAvdelingOptions.map((department) => (
                <option key={department.value} value={department.value}>
                  {department.label}
                </option>
              ))}
            </Select>
          </div>
        )}
      </Field>

      {value !== '' && value !== undefined && (
        <div className='mt-3'>
          <ModalLabel
            label='Seksjon'
            tooltip='Angi hvilken seksjon som har hovedansvar for behandlingen.'
          />
          <FieldArray name='organisering.seksjoner'>
            {(FieldArrayRenderProps: FieldArrayRenderProps) => (
              <div className='w-full'>
                <div className='w-full'>
                  <Select
                    id='organisering-seksjoner-nomSeksjonId'
                    label='Velg seksjon'
                    hideLabel
                    error={showSeksjonerError}
                    onChange={async (event) => {
                      if (event.target.value) {
                        const seksjon = seksjonForAvdeling.filter(
                          (seksjon) => seksjon.value === event.target.value
                        )[0]

                        const ikkeFinnesAlleredeIListe =
                          FieldArrayRenderProps.form.values.organisering.seksjoner.filter(
                            (seksjon: INomSeksjon) => seksjon.nomSeksjonId === event.target.value
                          ).length === 0

                        if (ikkeFinnesAlleredeIListe) {
                          FieldArrayRenderProps.form.setFieldValue('organisering.seksjoner', [
                            ...FieldArrayRenderProps.form.values.organisering.seksjoner,
                            { nomSeksjonId: seksjon.value, nomSeksjonName: seksjon.label },
                          ])
                        }
                      }
                    }}
                  >
                    <option value=''>Velg seksjon</option>
                    {seksjonForAvdeling.map((seksjon) => (
                      <option key={seksjon.value} value={seksjon.value}>
                        {seksjon.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className='mt-2 flex flex-wrap gap-2'>
                  {renderTagList(
                    FieldArrayRenderProps.form.values.organisering.seksjoner.map(
                      (seksjon: INomSeksjon) => seksjon.nomSeksjonName
                    ),
                    FieldArrayRenderProps
                  )}
                </div>
              </div>
            )}
          </FieldArray>
        </div>
      )}
    </div>
  )
}

export default FieldAvdeling
