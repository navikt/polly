import { Select } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { useEffect, useState } from 'react'
import { getDatabehandlereByIds } from '../../../api/DatabehandlerApi'
import { IBehandlingFormValues } from '../../../constants'
import { renderTagList } from '../../common/TagList'

type TDatabehandlerOption = {
  id: string
  label: string
}

type TFieldDataProcessorsProps = {
  formikBag: FormikProps<IBehandlingFormValues>
  dataProcessors?: Map<string, string>
  options: TDatabehandlerOption[]
}

const FieldDatabehandlere = (props: TFieldDataProcessorsProps) => {
  const { formikBag, options } = props
  const [dataProcessors] = useState(
    props.dataProcessors ? props.dataProcessors : new Map<string, string>()
  )

  useEffect(() => {
    ;(async () => {
      // TODO: databehandler
      if (formikBag.values.databehandling.databehandlere?.length) {
        const response = await getDatabehandlereByIds(
          formikBag.values.databehandling.databehandlere
        )
        response.forEach((response) => dataProcessors.set(response.id, response.navn))
      }
    })()
  }, [])

  return (
    <FieldArray
      name='databehandling.databehandlere'
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <>
          <div className='w-full'>
            <div className='w-full'>
              <Select
                label='Velg databehandler'
                hideLabel
                onChange={(event) => {
                  if (event.target.value) {
                    dataProcessors.set(
                      event.target.value,
                      options.filter((option) => option.id === event.target.value)[0].label
                    )

                    arrayHelpers.form.setFieldValue('databehandling.databehandlere', [
                      ...(formikBag.values.databehandling.databehandlere || []),
                      event.target.value,
                    ])
                  }
                }}
              >
                <option value=''>Velg databehandler</option>
                {options
                  .sort((a, b) =>
                    (a.label || '').toLocaleString().localeCompare((b.label || '').toLocaleString())
                  )
                  .filter(
                    (dataProcessing) =>
                      !formikBag.values.databehandling.databehandlere.includes(
                        dataProcessing.id ? dataProcessing.id.toString() : ''
                      )
                  )
                  .map((databehandler) => (
                    <option key={databehandler.id} value={databehandler.id}>
                      {databehandler.label}
                    </option>
                  ))}
              </Select>
            </div>
            <div className='mt-2 flex flex-wrap gap-2'>
              {formikBag.values.databehandling.databehandlere &&
                renderTagList(
                  formikBag.values.databehandling.databehandlere.map((processor) => {
                    let dataProcessorName = ''
                    if (processor) {
                      if (dataProcessors.has(processor)) {
                        dataProcessorName = dataProcessors.get(processor) || ''
                      }
                    }
                    return dataProcessorName
                  }),
                  arrayHelpers
                )}
            </div>
          </div>
        </>
      )}
    />
  )
}

export default FieldDatabehandlere
