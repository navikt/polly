import { Textarea } from '@navikt/ds-react'
import { Field, FieldProps } from 'formik'
import { IBehandlingFormValues } from '../../../constants'

const FieldFormal = () => (
  <Field name='formal'>
    {({ field, form }: FieldProps<string, IBehandlingFormValues>) => (
      <Textarea
        id='formal'
        className='w-full'
        label=''
        hideLabel
        {...field}
        error={!!form.errors.formal && form.touched.formal}
      />
    )}
  </Field>
)

export default FieldFormal
