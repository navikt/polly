import { Select } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { EListName } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import {
  IBehandlingFormValues,
  IDpProcessFormValues,
  IOrganiseringFormValues,
} from '../../constants'
import { renderTagList } from './TagList'

type TFieldDispatcherProps = {
  formikBag: FormikProps<IBehandlingFormValues> | FormikProps<IDpProcessFormValues>
  /** 'organisering' for behandling, 'affiliation' for DpProcess */
  fieldName?: 'organisering' | 'affiliation'
  codelistUtils: ICodelistProps
}

const FieldAvsender = (props: TFieldDispatcherProps) => {
  const { formikBag, codelistUtils } = props
  const fieldName = props.fieldName ?? 'organisering'
  const organisering = (formikBag.values as unknown as Record<string, IOrganiseringFormValues>)[
    fieldName
  ]

  return (
    <FieldArray
      name={`${fieldName}.avsender`}
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <>
          <div className='w-full'>
            <div className='w-full'>
              <Select
                label='Velg avsender'
                hideLabel
                onChange={(event) => {
                  if (event.target.value) {
                    arrayHelpers.form.setFieldValue(`${fieldName}.avsender`, [
                      ...organisering.avsender,
                      event.target.value,
                    ])
                  }
                }}
              >
                <option value=''>Velg avsender</option>
                {codelistUtils
                  .getParsedOptions(EListName.SYSTEM)
                  .filter((option) => !organisering.avsender.includes(option.id))
                  .map((avsender) => (
                    <option key={avsender.id} value={avsender.id}>
                      {avsender.label}
                    </option>
                  ))}
              </Select>
            </div>
            <div className='mt-2 flex flex-wrap gap-2'>
              {renderTagList(
                organisering.avsender.map((disclosureDispatcher) =>
                  codelistUtils.getShortname(EListName.SYSTEM, disclosureDispatcher)
                ),
                arrayHelpers
              )}
            </div>
          </div>
        </>
      )}
    />
  )
}

export default FieldAvsender
