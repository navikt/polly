import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { useContext } from 'react'
import { EListName, ICode } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { getBehandlingerByBehandlingsaktivitet, searchBehandling } from '../../api/GetAllApi'
import { IBehandling, IBehandlingShort, IUtleveringFormValues } from '../../constants'
import CustomSearchSelect from './AsyncSelectComponents'
import { renderTagList } from './TagList'

type TSelectBehandlingProps = {
  formikBag: FormikProps<IUtleveringFormValues>
  inputId?: string
  hasError?: boolean
}

const SelectBehandling = (props: TSelectBehandlingProps) => {
  const { formikBag, inputId, hasError } = props
  const { utils: codelistUtils } = useContext(CodelistContext)

  const useSearchBehandlingOptions = async (searchParam: string): Promise<IBehandling[]> => {
    if (searchParam && searchParam.length > 2) {
      const behandlinger: IBehandling[] = (await searchBehandling(searchParam)).content

      const purposes: ICode[] = codelistUtils
        .getCodes(EListName.PURPOSE)
        .filter(
          (code: ICode) => code.shortName.toLowerCase().indexOf(searchParam.toLowerCase()) >= 0
        )

      const behandlingerPromise: Promise<any>[] = []

      for (let i = 0; i < purposes.length; i++) {
        behandlingerPromise.push(getBehandlingerByBehandlingsaktivitet(purposes[i].code))
      }

      let searchResult: IBehandling[] = [
        ...behandlinger,
        ...(await Promise.all(behandlingerPromise))
          .map((value) => value.content)
          .flatMap((value) => value),
      ]

      searchResult = searchResult
        .filter(
          (p1: IBehandling, index: number, self) =>
            index === self.findIndex((p2) => p2.id === p1.id)
        )
        .filter(
          (p1: IBehandling) =>
            !formikBag.values.processes.map((value: IBehandlingShort) => value.id).includes(p1.id)
        )

      const OptionList = searchResult.map((behandling) => {
        return {
          ...behandling,
          value: behandling.id,
          label:
            'B' +
            behandling.behandlingsnummer +
            ' ' +
            (behandling.behandlingsaktivitet !== undefined
              ? behandling.behandlingsaktivitet[0].shortName
              : '') +
            ': ' +
            behandling.navn,
        }
      })

      return OptionList
    }

    return []
  }

  return (
    <FieldArray
      name='processes'
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <div className='w-full'>
          <div className='w-full'>
            <CustomSearchSelect
              ariaLabel='Søk etter behandlinger'
              placeholder=''
              inputId={inputId}
              instanceId={inputId}
              hasError={hasError}
              loadOptions={useSearchBehandlingOptions}
              onChange={(value: any) => {
                if (value) {
                  arrayHelpers.form.setFieldValue('processes', [
                    ...formikBag.values.processes,
                    value,
                  ])
                }
              }}
            />
          </div>

          {formikBag.values.processes.length > 0 && (
            <div className='mt-2 flex flex-wrap gap-2'>
              {renderTagList(
                formikBag.values.processes.map(
                  (behandling: IBehandlingShort) =>
                    'B' +
                    behandling.behandlingsnummer +
                    ' ' +
                    behandling.behandlingsaktivitet[0].shortName +
                    ': ' +
                    behandling.navn
                ),
                arrayHelpers
              )}
            </div>
          )}
        </div>
      )}
    />
  )
}

export default SelectBehandling
