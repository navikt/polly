'use client'
import { Loader } from '@navikt/ds-react'
import { useParams, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { getUtlevering } from '@/api/UtleveringApi'

const Page = () => {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()

  useEffect(() => {
    getUtlevering(id).then((utlevering) => {
      router.replace(`/thirdparty/${utlevering.mottaker.code}/utlevering/${id}`)
    })
  }, [id, router])

  return <Loader />
}

export default Page
