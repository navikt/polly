'use client'

import { Select } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { useEffect, useState } from 'react'
import { EListName } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { getFylkerOptions, searchNavKontorOptions } from '../../api/NomApi'
import {
  IBehandlingFormValues,
  IDpProcessFormValues,
  INomData,
  IOrganiseringFormValues,
  TOption,
} from '../../constants'
import CustomSearchSelect from './AsyncSelectComponents'
import { ModalLabel } from './ModalSchema'
import { renderTagList } from './TagList'

interface IFieldSubDepartmentsProps {
  formikBag: FormikProps<IBehandlingFormValues> | FormikProps<IDpProcessFormValues>
  /** 'organisering' for behandling, 'affiliation' for DpProcess */
  fieldName?: 'organisering' | 'affiliation'
  codelistUtils: ICodelistProps
}

const FieldLinja = (props: IFieldSubDepartmentsProps) => {
  const { formikBag, codelistUtils } = props
  const fieldName = props.fieldName ?? 'organisering'
  const organisering = (formikBag.values as unknown as Record<string, IOrganiseringFormValues>)[
    fieldName
  ]

  const [alleFylker, setAlleFylker] = useState<TOption[]>([])

  useEffect(() => {
    ;(async () => {
      await getFylkerOptions().then(setAlleFylker)
    })()
  }, [])

  return (
    <div>
      <FieldArray
        name={`${fieldName}.linja`}
        render={(arrayHelpers: FieldArrayRenderProps) => (
          <div className='w-full'>
            <div className='w-full'>
              <Select
                label=''
                hideLabel
                onChange={(event) => {
                  if (event.target.value) {
                    arrayHelpers.form.setFieldValue(`${fieldName}.linja`, [
                      ...organisering.linja,
                      event.target.value,
                    ])
                  }
                }}
              >
                <option value=''>Velg linje</option>
                {codelistUtils
                  .getParsedOptions(EListName.SUB_DEPARTMENT)
                  .filter((code) => !organisering.linja.includes(code.id))
                  .map((code) => (
                    <option key={code.id} value={code.id}>
                      {code.label}
                    </option>
                  ))}
              </Select>
            </div>
            <div className='mt-2 flex flex-wrap gap-2'>
              {renderTagList(
                organisering.linja.map((subDepartment: string) =>
                  codelistUtils.getShortname(EListName.SUB_DEPARTMENT, subDepartment)
                ),
                arrayHelpers
              )}
            </div>
          </div>
        )}
      />

      {organisering.linja.includes('NAVFYLKE') && (
        <div className='mt-3'>
          <ModalLabel label='Fylke' tooltip='Angi fylke.' />

          <FieldArray name={`${fieldName}.fylker`}>
            {(FieldArrayRenderProps: FieldArrayRenderProps) => (
              <div className='w-full'>
                <div className='w-full'>
                  <Select
                    label='Velg fylke'
                    hideLabel
                    onChange={async (event) => {
                      if (event.target.value) {
                        const selectedFylke = alleFylker.filter(
                          (fylke) => fylke.value === event.target.value
                        )[0]

                        const ikkeFinnesAlleredeIListe =
                          organisering.fylker.filter(
                            (fylke: INomData) => fylke.nomId === event.target.value
                          ).length === 0

                        if (ikkeFinnesAlleredeIListe) {
                          FieldArrayRenderProps.form.setFieldValue(`${fieldName}.fylker`, [
                            ...organisering.fylker,
                            {
                              nomId: selectedFylke.value,
                              nomName: selectedFylke.label,
                            },
                          ])
                        }
                      }
                    }}
                  >
                    <option value=''>Velg Fylke</option>
                    {alleFylker.map((fylke, index) => (
                      <option key={`${fylke.value}_${index}`} value={fylke.value}>
                        {fylke.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className='mt-2 flex flex-wrap gap-2'>
                  {renderTagList(
                    organisering.fylker.map((fylke: INomData) => fylke.nomName),
                    FieldArrayRenderProps
                  )}
                </div>
              </div>
            )}
          </FieldArray>
        </div>
      )}

      {organisering.linja.includes('NAVKONTORSTAT') && (
        <div className='mt-3'>
          <ModalLabel label='Kontor' tooltip='Angi Nav kontor.' />

          <FieldArray name={`${fieldName}.navKontorer`}>
            {(fieldArrayRenderProps: FieldArrayRenderProps) => (
              <div className='w-full'>
                <div className='w-full'>
                  <CustomSearchSelect
                    ariaLabel='Søk etter Nav kontor'
                    placeholder='Søk etter Nav kontor'
                    loadOptions={searchNavKontorOptions}
                    onChange={async (event: any) => {
                      if (event) {
                        const ikkeFinnesAlleredeIListe =
                          organisering.navKontorer.filter(
                            (navKontor: INomData) => navKontor.nomId === event.value
                          ).length === 0

                        if (ikkeFinnesAlleredeIListe) {
                          fieldArrayRenderProps.form.setFieldValue(`${fieldName}.navKontorer`, [
                            ...organisering.navKontorer,
                            {
                              nomId: event.value,
                              nomName: event.label,
                            },
                          ])
                        }
                      }
                    }}
                  />
                </div>
                <div className='mt-2 flex flex-wrap gap-2'>
                  {renderTagList(
                    organisering.navKontorer.map((navKontor: INomData) => navKontor.nomName),
                    fieldArrayRenderProps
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

export default FieldLinja
