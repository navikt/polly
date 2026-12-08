import { Textarea } from '@navikt/ds-react'
import { Field, FieldProps } from 'formik'
import { IBehandlingFormValues } from '../../../constants'

const FieldYtterligereBeskrivelse = () => (
  <Field name='ytterligereBeskrivelse'>
    {({ field, form }: FieldProps<string, IBehandlingFormValues>) => (
      <Textarea
        id='ytterligereBeskrivelse'
        className='w-full'
        label=''
        hideLabel
        {...field}
        error={!!form.errors.ytterligereBeskrivelse && form.touched.ytterligereBeskrivelse}
      />
    )}
  </Field>
)

export default FieldYtterligereBeskrivelse
