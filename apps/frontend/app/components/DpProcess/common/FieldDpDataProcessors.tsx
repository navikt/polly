import { Select } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { useEffect, useState } from 'react'
import { getDatabehandlereByIds } from '../../../api/DatabehandlerApi'
import { IDpProcessFormValues } from '../../../constants'
import { renderTagList } from '../../common/TagList'

// TODO: databehandler (TProcessorOption, FieldDpDataProcessors)
type TProcessorOption = {
  id: string
  label: string
}

type TFieldDpDataProcessorsProps = {
  formikBag: FormikProps<IDpProcessFormValues>
  subDataProcessors?: Map<string, string>
  options: TProcessorOption[]
}

const FieldDpDataProcessors = (props: TFieldDpDataProcessorsProps) => {
  const { formikBag, options } = props
  const [subDataProcessors, setSubDataProcessors] = useState(
    props.subDataProcessors ? props.subDataProcessors : new Map<string, string>()
  )

  useEffect(() => {
    ;(async () => {
      // TODO: databehandler
      if (formikBag.values.subDataProcessing.databehandlere?.length) {
        const response = await getDatabehandlereByIds(
          formikBag.values.subDataProcessing.databehandlere
        )
        const resDataProcessors = new Map<string, string>()
        response.forEach((behandling) => resDataProcessors.set(behandling.id, behandling.navn))
        setSubDataProcessors(resDataProcessors)
      }
    })()
  }, [])

  return (
    <FieldArray
      name='subDataProcessing.databehandlere'
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <>
          <div className='w-full'>
            <div className='w-full'>
              <Select
                label='test'
                hideLabel
                onChange={(event) => {
                  if (event.target.value) {
                    subDataProcessors.set(event.target.id.toString(), event.target.value.toString())
                  }
                  arrayHelpers.form.setFieldValue('subDataProcessing.databehandlere', [
                    ...(formikBag.values.subDataProcessing.databehandlere || []),
                    event.target.value,
                  ])
                }}
              >
                <option value=''>Velg system</option>
                {options
                  .filter(
                    (option) => !formikBag.values.affiliation.system.includes(option.id as string)
                  )
                  .map((code) => (
                    <option key={code.id} value={code.id}>
                      {code.label}
                    </option>
                  ))}
              </Select>
            </div>
            <div className='mt-2 flex flex-wrap gap-2'>
              {formikBag.values.subDataProcessing.databehandlere &&
                renderTagList(
                  formikBag.values.subDataProcessing.databehandlere.map(
                    (dataProcessing: string) => {
                      let subDataProcessorName = ''
                      if (dataProcessing) {
                        if (subDataProcessors.has(dataProcessing)) {
                          subDataProcessorName = subDataProcessors.get(dataProcessing) || ''
                        }
                      }
                      return subDataProcessorName
                    }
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

export default FieldDpDataProcessors
