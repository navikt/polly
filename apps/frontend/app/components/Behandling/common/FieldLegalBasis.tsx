'use client'

import { PlusIcon } from '@navikt/aksel-icons'
import { Button, Tooltip } from '@navikt/ds-react'
import { FieldArray, FieldArrayRenderProps, FormikProps } from 'formik'
import { useEffect, useRef, useState } from 'react'
import { ESensitivityLevel } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import {
  IBehandlingFormValues,
  ILegalBasisFormValues,
  IPolicyFormValues,
  IUtleveringFormValues,
} from '../../../constants'
import { ListLegalBases } from '../../common/LegalBasis'
import CardLegalBasis from '../Accordion/CardLegalBasis'

type TFieldLegalBasisProps = {
  formikBag:
    | FormikProps<IBehandlingFormValues>
    | FormikProps<IPolicyFormValues>
    | FormikProps<IUtleveringFormValues>
  openArt6OnEmpty?: boolean
  codelistUtils: ICodelistProps
  layout?: 'horizontal' | 'vertical'
  /** Feltnavn i skjemaet: behandling bruker 'behandlingsgrunnlag', øvrige 'legalBases' */
  fieldName?: 'legalBases' | 'behandlingsgrunnlag'
}

const FieldLegalBasis = (props: TFieldLegalBasisProps) => {
  const { formikBag, codelistUtils } = props
  const fieldName = props.fieldName ?? 'legalBases'
  const openFieldName = `${fieldName}Open`
  const formValues = formikBag.values as unknown as Record<string, unknown>
  const legalBases = (formValues[fieldName] ?? []) as ILegalBasisFormValues[]
  const legalBasesOpen = !!formValues[openFieldName]

  const [selectedLegalBasis, setSelectedLegalBasis] = useState<ILegalBasisFormValues>()
  const [selectedLegalBasisIndex, setSelectedLegalBasisIndex] = useState<number>()
  const [sensitivityLevel, setSensitivityLevel] = useState<ESensitivityLevel>(
    ESensitivityLevel.ART6
  )
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (legalBasesOpen && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [legalBasesOpen])

  // Open legalBases if this field is rendered and no legalBases exist.
  useEffect(() => {
    if (legalBases.length == 0 && props.openArt6OnEmpty) {
      formikBag.setFieldValue(openFieldName, true)
    } else {
      formikBag.setFieldValue(openFieldName, false)
    }
  }, [])

  return (
    <FieldArray
      name={fieldName}
      render={(arrayHelpers: FieldArrayRenderProps) => (
        <>
          {legalBasesOpen && (
            <div ref={cardRef}>
              <CardLegalBasis
                codelistUtils={codelistUtils}
                titleSubmitButton={selectedLegalBasis ? 'Oppdater' : 'Legg til'}
                initValue={selectedLegalBasis || {}}
                hideCard={() => {
                  formikBag.setFieldValue(openFieldName, false)
                  setSelectedLegalBasis(undefined)
                }}
                submit={(values: ILegalBasisFormValues) => {
                  if (!values) return
                  if (selectedLegalBasis && selectedLegalBasisIndex !== undefined) {
                    arrayHelpers.replace(selectedLegalBasisIndex, values)
                    setSelectedLegalBasis(undefined)
                  } else {
                    arrayHelpers.push(values)
                  }
                  formikBag.setFieldValue(openFieldName, false)
                }}
                sensitivityLevel={sensitivityLevel}
              />
            </div>
          )}
          {!legalBasesOpen && (
            <div
              className={
                props.layout === 'vertical'
                  ? 'flex w-full flex-col gap-4'
                  : 'flex w-full flex-col gap-4'
              }
            >
              <div className='w-full'>
                <Tooltip content='Alle behandlinger av personopplysninger krever et behandlingsgrunnlag iht. personopplysningsloven artikkel 6.'>
                  <div>
                    <Button
                      size='xsmall'
                      type='button'
                      variant='tertiary'
                      onClick={() => {
                        formikBag.setFieldValue(openFieldName, true)
                        setSensitivityLevel(ESensitivityLevel.ART6)
                      }}
                      icon={
                        <div className='flex justify-center'>
                          <PlusIcon aria-hidden />
                        </div>
                      }
                    >
                      Behandlingsgrunnlag
                    </Button>
                  </div>
                </Tooltip>

                <div>
                  <ListLegalBases
                    codelistUtils={codelistUtils}
                    sensitivityLevel={ESensitivityLevel.ART6}
                    legalBases={legalBases}
                    onRemove={(index: number) => arrayHelpers.remove(index)}
                    onEdit={(index: number) => {
                      setSensitivityLevel(ESensitivityLevel.ART6)
                      setSelectedLegalBasis(legalBases[index])
                      setSelectedLegalBasisIndex(index)
                      formikBag.setFieldValue(openFieldName, true)
                    }}
                  />
                </div>
              </div>

              <div className='w-full'>
                <Tooltip content='Alle behandlinger av særlige kategorier (sensitive) av personopplysninger krever i tillegg et behandlingsgrunnlag iht personopplysningsloven artikkel 9.'>
                  <Button
                    size='xsmall'
                    type='button'
                    variant='tertiary'
                    onClick={() => {
                      formikBag.setFieldValue(openFieldName, true)
                      setSensitivityLevel(ESensitivityLevel.ART9)
                    }}
                    icon={
                      <div className='flex justify-center'>
                        <PlusIcon aria-hidden />
                      </div>
                    }
                  >
                    Behandlingsgrunnlag for særlige kategorier
                  </Button>
                </Tooltip>
                <div>
                  <ListLegalBases
                    codelistUtils={codelistUtils}
                    sensitivityLevel={ESensitivityLevel.ART9}
                    legalBases={legalBases}
                    onRemove={(index: number) => {
                      arrayHelpers.remove(index)
                    }}
                    onEdit={(index) => {
                      setSensitivityLevel(ESensitivityLevel.ART9)
                      setSelectedLegalBasis(legalBases[index])
                      setSelectedLegalBasisIndex(index)
                      formikBag.setFieldValue(openFieldName, true)
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    />
  )
}

export default FieldLegalBasis
