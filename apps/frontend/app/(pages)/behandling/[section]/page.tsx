'use client'

import { Loader } from '@navikt/ds-react'
import { useParams, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { getBehandling } from '@/api/GetAllApi'
import { EBehandlingsNivaa } from '@/constants'

const BNummer_RE = /[0-9]*/i
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const Page = () => {
  const router = useRouter()
  const { section } = useParams<{ section: string }>()

  useEffect(() => {
    if (!section || (!UUID_RE.test(section) && !BNummer_RE.test(section))) return
    getBehandling(section).then((behandling) => {
      if (behandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET) {
        router.replace(
          `/behandling/purpose/${behandling.behandlingsaktivitet[0].code}/${behandling.overordnetBehandling?.id}?underordnetBehandlingId=${behandling.id}`
        )
      } else {
        router.replace(
          `/behandling/purpose/${behandling.behandlingsaktivitet[0].code}/${behandling.id}`
        )
      }
    })
  }, [section, router])

  return <Loader />
}

export default Page
