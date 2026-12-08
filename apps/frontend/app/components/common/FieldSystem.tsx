import { UNSAFE_Combobox as Combobox } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { EListName } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import {
  IBehandlingFormValues,
  IDpProcessFormValues,
  IOrganiseringFormValues,
} from '../../constants'

type TFieldProductsProps = {
  formikBag: FormikProps<IBehandlingFormValues> | FormikProps<IDpProcessFormValues>
  /** 'organisering' for behandling, 'affiliation' for DpProcess */
  fieldName?: 'organisering' | 'affiliation'
  codelistUtils: ICodelistProps
}

const FieldSystem = (props: TFieldProductsProps) => {
  const { formikBag, codelistUtils } = props
  const fieldName = props.fieldName ?? 'organisering'
  const organisering = (formikBag.values as unknown as Record<string, IOrganiseringFormValues>)[
    fieldName
  ]

  return (
    <FieldArray
      name={`${fieldName}.system`}
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <div className='w-full'>
          <Combobox
            label=''
            hideLabel
            isMultiSelect
            options={codelistUtils
              .getParsedOptions(EListName.SYSTEM)
              .map((code) => ({ label: code.label, value: code.id }))}
            selectedOptions={organisering.system.map((product: string) => ({
              label: codelistUtils.getShortname(EListName.SYSTEM, product),
              value: product,
            }))}
            onToggleSelected={(option, isSelected) => {
              if (isSelected) {
                arrayHelpers.form.setFieldValue(`${fieldName}.system`, [
                  ...organisering.system,
                  option,
                ])
              } else {
                arrayHelpers.form.setFieldValue(
                  `${fieldName}.system`,
                  organisering.system.filter((product: string) => product !== option)
                )
              }
            }}
          />
        </div>
      )}
    />
  )
}

export default FieldSystem
