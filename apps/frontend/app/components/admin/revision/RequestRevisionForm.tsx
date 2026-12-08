import { Alert, Button, Heading, Loader, Textarea } from '@navikt/ds-react'
import axios from 'axios'
import { Form, Formik } from 'formik'
import { useState } from 'react'
import * as yup from 'yup'
import { EBehandlingSelection, IBehandlingRevisionRequest } from '../../../constants'
import { env } from '../../../util/env'

const initialValues: IBehandlingRevisionRequest = {
  behandlingSelection: EBehandlingSelection.ONE,
  behandlingId: '',
  department: '',
  productAreaId: '',
  revisjonsBegrunnelse: '',
  ferdigOnly: false,
}

const schema: () => yup.ObjectSchema<IBehandlingRevisionRequest> = () => {
  const requiredString = yup.string().required('Feltet er påkrevd')
  return yup.object({
    behandlingSelection: yup
      .mixed<EBehandlingSelection>()
      .oneOf(Object.values(EBehandlingSelection))
      .required(),
    behandlingId: yup
      .string()
      .when('behandlingSelection', { is: EBehandlingSelection.ONE, then: () => requiredString }),
    department: yup.string().when('behandlingSelection', {
      is: EBehandlingSelection.DEPARTMENT,
      then: () => requiredString,
    }),
    productAreaId: yup.string().when('behandlingSelection', {
      is: EBehandlingSelection.PRODUCT_AREA,
      then: () => requiredString,
    }),
    revisjonsBegrunnelse: requiredString,
    ferdigOnly: yup.boolean().required(),
  })
}

const requestRevision = async (request: IBehandlingRevisionRequest) => {
  await axios.post(`${env.pollyBaseUrl}/behandling/revision`, request)
}

interface IRequestRevisionPageProps {
  close: () => void
  behandlingId?: string
}

export const RequestRevisionForm = (props: IRequestRevisionPageProps) => {
  const { close, behandlingId } = props

  const [error, setError] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  const getErrorMessage = (err: any): string => {
    const responseData = err?.response?.data

    if (typeof responseData === 'string' && responseData.trim().length > 0) {
      return responseData
    }

    const responseMessage = responseData?.message
    if (typeof responseMessage === 'string' && responseMessage.trim().length > 0) {
      return responseMessage
    }

    if (typeof err?.message === 'string' && err.message.trim().length > 0) {
      return err.message
    }

    return 'Kunne ikke sende anmodning om revidering.'
  }

  const save = async (request: IBehandlingRevisionRequest) => {
    setLoading(true)
    setError(undefined)
    setDone(false)
    try {
      await requestRevision(request)
      setDone(true)
    } catch (err: any) {
      console.debug(err)
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      {loading && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}

      {error && <Alert variant={'error'}>{error}</Alert>}

      <Formik
        initialValues={{
          ...initialValues,
          behandlingId: behandlingId || '',
        }}
        validationSchema={schema()}
        onSubmit={save}
        validateOnBlur={false}
        validateOnChange={false}
      >
        {(formikBag) => (
          <Form>
            <Heading level='1' size='large'>
              Send anmodning om revidering
            </Heading>

            {done && (
              <div className='mt-4'>
                <Alert variant='success'>Revidering etterspurt</Alert>
              </div>
            )}

            <Textarea
              className='w-full mt-4'
              name='revisjonsBegrunnelse'
              label='Revideringstekst'
              value={formikBag.values.revisjonsBegrunnelse}
              onChange={(event) => {
                formikBag.setFieldValue('revisjonsBegrunnelse', event.target.value)
              }}
              minRows={6}
              error={formikBag.errors.revisjonsBegrunnelse}
              disabled={loading || done}
            />
            <div className='flex justify-end mt-6 gap-4'>
              {done ? (
                <Button type='button' onClick={close}>
                  Lukk
                </Button>
              ) : (
                <>
                  <Button type='button' variant='secondary' onClick={close}>
                    Avbryt
                  </Button>
                  <Button type='submit' disabled={loading}>
                    Send
                  </Button>
                </>
              )}
            </div>
          </Form>
        )}
      </Formik>
    </div>
  )
}
