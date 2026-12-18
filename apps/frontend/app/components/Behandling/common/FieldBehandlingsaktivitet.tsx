import { Select } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps, getIn } from 'formik'
import { useEffect, useState } from 'react'
import { EListName } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { EBehandlingsNivaa, IBehandlingFormValues } from '../../../constants'

const FieldBehandlingsaktivitet = (props: {
  formikBag: FormikProps<IBehandlingFormValues>
  codelistUtils: ICodelistProps
}) => {
  const { formikBag, codelistUtils } = props
  const [selectedValue, setSelectedValue] = useState<string>(
    formikBag.values.behandlingsaktivitet && formikBag.values.behandlingsaktivitet.length > 0
      ? formikBag.values.behandlingsaktivitet[0]
      : ''
  )

  const purposesErrorValue = getIn(formikBag.errors, 'behandlingsaktivitet')
  const purposesError =
    typeof purposesErrorValue === 'string'
      ? purposesErrorValue
      : (getIn(formikBag.errors, 'behandlingsaktivitet[0]') as string | undefined)
  const purposesTouched =
    !!getIn(formikBag.touched, 'behandlingsaktivitet[0]') ||
    !!getIn(formikBag.touched, 'behandlingsaktivitet')
  const showError = !!purposesError && (purposesTouched || formikBag.submitCount > 0)

  useEffect(() => {
    ;(async () => {
      setSelectedValue(formikBag.values.behandlingsaktivitet[0])
    })()
  }, [formikBag])

  return (
    <FieldArray
      name='behandlingsaktivitet'
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <div className='flex-1 min-w-0'>
          <Select
            readOnly={
              formikBag.values.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET &&
              formikBag.values.overordnetBehandling !== undefined
            }
            className='w-full'
            id='behandlingsaktivitet'
            label='Velg behandlingsaktivitet'
            hideLabel
            value={selectedValue}
            error={showError ? purposesError : undefined}
            onChange={(event) => {
              setSelectedValue(event.target.value)
              arrayHelpers.form.setFieldValue('behandlingsaktivitet', [event.target.value])
              arrayHelpers.form.setFieldTouched('behandlingsaktivitet', true, false)
              arrayHelpers.form.setFieldTouched('behandlingsaktivitet[0]', true, false)
            }}
          >
            <option value=''>Velg behandlingsaktivitet</option>
            {codelistUtils.getParsedOptions(EListName.PURPOSE).map((codeList, index) => (
              <option key={index + '_' + codeList.id} value={codeList.id}>
                {codeList.label}
              </option>
            ))}
          </Select>
        </div>
      )}
    />
  )
}

export default FieldBehandlingsaktivitet
