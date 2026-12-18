import { TextField } from '@navikt/ds-react'
import { Field, FormikProps } from 'formik'
import { useEffect, useState } from 'react'
import { LabelWithDescription } from '@/components/common/LabelWithTooltip'
import { IBehandlingFormValues } from '../../../constants'
import { Error } from '../../common/ModalSchema'
import AvvikTag from './AvvikTag'
import BoolField from './BoolField'
import FieldInput from './FieldInput'

interface IProps {
  formikBag: FormikProps<IBehandlingFormValues>
  avvikKeys?: string[]
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

const LagringsbehovItems = (props: IProps) => {
  const { formikBag } = props

  const [retention, setRetention] = useState(formikBag.values.lagringsbehov.lagringstidMnd || 0)
  const retentionYears = Math.floor(retention / 12)
  const retentionMonths = retention - retentionYears * 12

  useEffect(() => {
    ;(() =>
      formikBag.setFieldValue(
        'lagringsbehov.lagringstidMnd',
        retention === 0 ? undefined : retention
      ))()
  }, [retention])

  return (
    <>
      <div className='w-full mt-0'>
        <LabelWithDescription
          label='Omfattes av Navs bevarings- og kassasjonsvedtak?'
          icon={
            props.avvikKeys &&
            props.avvikKeys.includes('lagringsbehov.omfattesAvLagringsVedtak') && <AvvikTag />
          }
        />
        <div className='mt-2'>
          <BoolField
            fieldName='lagringsbehov.omfattesAvLagringsVedtak'
            value={formikBag.values.lagringsbehov.omfattesAvLagringsVedtak}
            direction='horizontal'
          />
        </div>
      </div>

      {
        <>
          <div className='w-full mt-4'>
            <LabelWithDescription
              label='Lagringsbehov for Nav'
              description='Det er hvor lenge Nav har behov for tilgang til opplysningene vi ønsker svar på her. Når den tiden nås skal opplysningene enten kasseres eller gjøres klar for avlevering til Arkivverket.'
              icon={
                props.avvikKeys &&
                props.avvikKeys.includes('lagringsbehov.lagringstidMnd') && <AvvikTag />
              }
            />
            <Field name='lagringsbehov.lagringstidMnd'>
              {() => (
                <div className='mt-2 flex gap-6'>
                  <div className='w-1/2'>
                    <TextField
                      label='År'
                      size='small'
                      type='number'
                      value={retentionYears}
                      min={0}
                      max={100}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        const years = Number.isNaN(raw) ? 0 : clamp(raw, 0, 100)
                        setRetention(years * 12 + retentionMonths)
                      }}
                    />
                  </div>
                  <div className='w-1/2'>
                    <TextField
                      label='Måneder'
                      size='small'
                      type='number'
                      value={retentionMonths}
                      min={0}
                      max={11}
                      onChange={(e) => {
                        const raw = Number(e.target.value)
                        const months = Number.isNaN(raw) ? 0 : clamp(raw, 0, 11)
                        setRetention(months + retentionYears * 12)
                      }}
                    />
                  </div>
                </div>
              )}
            </Field>
          </div>
          <Error fieldName='lagringsbehov.lagringstidMnd' fullWidth={true} />

          <div className='w-full mt-4'>
            <LabelWithDescription
              label='Lagringsbehovet beregnes fra følgende tidspunkt eller hendelse'
              description='Oppgi når lagringstiden begynner å løpe. Dette er tidspunktet vi regner lagringsbehovet fra. For eksempel begynner lagringstiden for opplysninger i flere HR-behandlinger å løpe fra ansettelsesforholdets avslutning. Andre eksempler for bruk av personopplysninger om etatens brukere kan være fra søknad mottatt, fødsel, død, søknadens virkningstidspunkt o.l.'
              icon={
                props.avvikKeys &&
                props.avvikKeys.includes('lagringsbehov.lagresFra') && <AvvikTag />
              }
            />
            <div className='mt-2 w-full'>
              <FieldInput
                fieldName='lagringsbehov.lagresFra'
                fieldValue={formikBag.values.lagringsbehov.lagresFra}
              />
            </div>
          </div>
          <Error fieldName='lagringsbehov.lagresFra' fullWidth={true} />
        </>
      }
      <div className='w-full mt-4'>
        <LabelWithDescription
          label='Referanse til relevant dokumentasjon'
          icon={
            props.avvikKeys && props.avvikKeys.includes('lagringsbehov.referanse') && <AvvikTag />
          }
        />
        <div className='mt-2'>
          <FieldInput
            fieldName='lagringsbehov.referanse'
            fieldValue={formikBag.values.lagringsbehov.referanse}
            placeHolder='(f.eks. lenke til Public 360, Confluence e.l.)'
          />
        </div>
      </div>
      <Error fieldName='lagringsbehov.referanse' fullWidth={true} />
    </>
  )
}

export default LagringsbehovItems
