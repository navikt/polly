import { TextField } from '@navikt/ds-react'
import { Field, FieldProps } from 'formik'
import { IBehandlingFormValues } from '../../../constants'

const FieldNavn = () => (
  <Field name='navn'>
    {({ field, form }: FieldProps<string, IBehandlingFormValues>) =>
      (() => {
        const nameError = form.errors.navn
        const showError = !!nameError && (!!form.touched.navn || form.submitCount > 0)

        return (
          <TextField
            id='navn'
            type='text'
            className='w-full'
            {...field}
            label='Navn'
            description='Velg et kort navn, for eksempel Saksbehandling, Håndtering av brukerhenvendelser, eller Rekruttering.'
            error={showError ? nameError : undefined}
          />
        )
      })()
    }
  </Field>
)

export default FieldNavn
