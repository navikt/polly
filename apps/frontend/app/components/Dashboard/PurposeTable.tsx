'use client'

import { Heading, Loader } from '@navikt/ds-react'
import { useParams, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  getBehandlingerByStateAndStatus,
  getBehandlingerByStateAndStatusForDepartment,
  getBehandlingerByStateAndStatusForNoDepartment,
  getBehandlingerByStateAndStatusForProductArea,
  getBehandlingerByStateAndStatusForSeksjon,
} from '../../api/GetAllApi'
import {
  EBehandlingField,
  EBehandlingState,
  EBehandlingsStatusFilter,
  IBehandlingShort,
} from '../../constants'
import { SimpleBehandlingTable } from '../Behandling/SimpleBehandlingTable'
import DashboardBreadcrumbs from './DashboardBreadcrumbs'

type TPathProps = {
  filterName: EBehandlingField
  filterValue: EBehandlingState
  filterStatus: EBehandlingsStatusFilter
}

const PurposeTable = () => {
  const [loading, setLoading] = useState<boolean>(false)
  const [filtered, setFiltered] = useState<IBehandlingShort[]>([])
  const [title, setTitle] = useState('')
  const { filterName, filterValue, filterStatus } = useParams<TPathProps>()
  const searchParams = useSearchParams()
  const department = searchParams.get('department') || undefined
  const productareaId = searchParams.get('productarea') || undefined
  const seksjonId = searchParams.get('seksjon') || undefined
  const noDepartment = searchParams.get('noDepartment') || undefined

  const changeTitle = () => {
    if (filterName === EBehandlingField.PVK && filterValue) {
      setTitle(`Behov for PVK: ${translateToNorwegian(filterValue)}`)
    } else if (filterName === EBehandlingField.MISSING_LEGAL_BASIS) {
      setTitle('Behandlinger med rettslig grunnlag uavklart')
    } else if (filterName === EBehandlingField.MISSING_ARTICLE_6) {
      setTitle('Behandlinger med rettslig grunnlag artikkel 6 mangler')
    } else if (filterName === EBehandlingField.MISSING_ARTICLE_9) {
      setTitle('Behandlinger med rettslig grunnlag artikkel 9 mangler')
    } else if (filterName === EBehandlingField.LAGRINGSBEHOV_LAGRINGSTID_MISSING) {
      setTitle(
        'Behandlinger omfattet av NAVs bevarings- og kassasjonsvedtak uten registrert lagringstid'
      )
    } else if (filterName === EBehandlingField.LAGRINGSBEHOV) {
      switch (filterValue) {
        case EBehandlingState.YES:
          return setTitle('Omfattes av NAVs bevarings- og kassasjonsvedtak')
        case EBehandlingState.NO:
          return setTitle('Omfattes ikke av NAVs bevarings- og kassasjonsvedtak')
        case EBehandlingState.UNKNOWN:
          return setTitle('Uavklart om omfattes av NAVs bevarings- og kassasjonsvedtak')
      }
    } else if (filterName === EBehandlingField.BENYTTES_PROFILERING && filterValue) {
      setTitle(`Profilering: ${translateToNorwegian(filterValue)} `)
    } else if (filterName === EBehandlingField.HELAUTOMATISK_BEHANDLING && filterValue) {
      setTitle(`Helautomatisk behandling: ${translateToNorwegian(filterValue)} `)
    } else if (filterName === EBehandlingField.BENYTTES_DATABEHANDLER && filterValue) {
      setTitle(`Databehandler: ${translateToNorwegian(filterValue)} `)
    } else if (filterName === EBehandlingField.FELLES_BEHANDLINGSANSVARLIG) {
      setTitle('Behandlinger hvor NAV er felles behandlingsansvarlig med ekstern part')
    } else if (filterName === EBehandlingField.BENYTTES_KI && filterValue) {
      setTitle(`KI systemer benyttes: ${translateToNorwegian(filterValue)} `)
    } else if (filterName === EBehandlingField.PVK_REFERANSE_MISSING) {
      setTitle('Ref. til PVK ikke angitt')
    }
  }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [filterName, filterValue, filterStatus, department, productareaId, seksjonId, noDepartment])

  useEffect(() => {
    ;(async () => {
      setLoading(true)
      changeTitle()
      if (filterName && filterValue) {
        if (seksjonId) {
          const response: IBehandlingShort[] = await getBehandlingerByStateAndStatusForSeksjon(
            filterName,
            filterValue,
            filterStatus,
            seksjonId
          )
          setFiltered(response)
        } else if (department) {
          const response: IBehandlingShort[] = await getBehandlingerByStateAndStatusForDepartment(
            filterName,
            filterValue,
            filterStatus,
            department
          )
          setFiltered(response)
        } else if (noDepartment === 'true') {
          const response: IBehandlingShort[] = await getBehandlingerByStateAndStatusForNoDepartment(
            filterName,
            filterValue,
            filterStatus
          )
          setFiltered(response)
        } else if (productareaId) {
          const response: IBehandlingShort[] = await getBehandlingerByStateAndStatusForProductArea(
            filterName,
            filterValue,
            filterStatus,
            productareaId
          )
          setFiltered(response)
        } else {
          const response: IBehandlingShort[] = await getBehandlingerByStateAndStatus(
            filterName,
            filterValue,
            filterStatus
          )
          setFiltered(response)
        }
      }
      setLoading(false)
    })()
  }, [filterName, filterValue, filterStatus, department, seksjonId, noDepartment])

  return (
    <>
      <DashboardBreadcrumbs
        departmentId={department}
        seksjonId={seksjonId}
        currentPageTitle={title}
        noDepartment={noDepartment === 'true'}
      />
      <Heading size='large'>{title}</Heading>
      {loading && (
        <div className='flex w-full justify-center'>
          <Loader size='3xlarge' />
        </div>
      )}
      {!loading && (
        <SimpleBehandlingTable
          behandlinger={filtered}
          title={title}
          showCommonExternalBehandlingResponsible={
            filterName === EBehandlingField.FELLES_BEHANDLINGSANSVARLIG
          }
        />
      )}
    </>
  )
}

const translateToNorwegian = (filtervalue: string) => {
  switch (filtervalue) {
    case 'YES':
      return 'Ja'
    case 'NO':
      return 'Nei'
    case 'UNKNOWN':
      return 'Uavklart'
    default:
      return ''
  }
}

export default PurposeTable
