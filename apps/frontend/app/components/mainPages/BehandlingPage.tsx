'use client'

import { Heading, LocalAlert, Select } from '@navikt/ds-react'
import { useParams, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getDashboard } from '@/api/DashboardApi'
import { getDpProcessByDepartment } from '@/api/DpProcessApi'
import { getAvdelingByNomId, getSeksjonerForNomAvdeling } from '@/api/NomApi'
import { getUtleveringByAvdeling } from '@/api/UtleveringApi'
import {
  EBehandlingsStatus,
  EBehandlingsStatusFilter,
  IDashboardData,
  IDepartmentDashCount,
  IDpProcess,
  IOrgEnhet,
  ISeksjonDashCount,
  IUtlevering,
} from '@/constants'
import { EListName } from '@/constants/codelistConstant'
import BehandlingList from '../Behandling/BehandlingList'
import Charts from '../Charts/Charts'
import BehandlingUtleveringTabs from '../Dashboard/BehandlingUtleveringTabs'
import DashboardBreadcrumbs from '../Dashboard/DashboardBreadcrumbs'
import Seksjoner from '../Dashboard/Seksjoner'
import { PageHeader } from '../common/PageHeader'

export enum ESection {
  purpose = 'purpose',
  system = 'system',
  department = 'department',
  subdepartment = 'subdepartment',
  team = 'team',
  productarea = 'productarea',
  thirdparty = 'thirdparty',
  processor = 'processor', // TODO: databehandler
  seksjon = 'seksjon',
}

export const listNameForSection = (section: ESection) => {
  if (section === ESection.subdepartment) return EListName.SUB_DEPARTMENT
  else if (section === ESection.department) return EListName.DEPARTMENT
  else if (section === ESection.purpose) return EListName.PURPOSE
  else if (section === ESection.system) return EListName.SYSTEM
  else if (section === ESection.thirdparty) return EListName.THIRD_PARTY
  return undefined
}

export type TPathParams = {
  section: ESection
  code: string
  behandlingId?: string
}

const BehandlingPage = () => {
  const [isLoading, setIsLoading] = useState(true)
  const [chartData, setChartData] = useState<IDepartmentDashCount>()
  const [dashboardData, setDashboardData] = useState<IDashboardData>()
  const [departmentSeksjoner, setDepartmentSeksjoner] = useState<IOrgEnhet[]>([])
  const [selectedSeksjonId, setSelectedSeksjonId] = useState<string>('')
  const [seksjonChartData, setSeksjonChartData] = useState<ISeksjonDashCount>()
  const [siblingSeksjoner, setSiblingSeksjoner] = useState<ISeksjonDashCount[]>([])
  const [seksjonAvdelingId, setSeksjonAvdelingId] = useState<string>('')
  const [seksjonAvdelingName, setSeksjonAvdelingName] = useState<string>('')
  const [utleveringData, setUtleveringData] = useState<IUtlevering[]>([])
  const [dpProcessData, setDpProcessData] = useState<IDpProcess[]>([])
  const searchParams = useSearchParams()
  const filter = (searchParams.get('filter') as EBehandlingsStatus) || undefined
  const tab = searchParams.get('tab') || undefined
  const avdeling = searchParams.get('avdeling') || undefined
  const params = useParams<TPathParams>()
  const { section, code, behandlingId } = params
  const isNoDepartment = section === ESection.department && code === 'Ingen avdeling'
  const departmentCode = isNoDepartment ? '' : (code ?? '')

  useEffect(() => {
    if (section === ESection.department) {
      ;(async () => {
        setIsLoading(true)
        const res = await getDashboard(EBehandlingsStatusFilter.All)
        if (res) {
          setChartData(res.departments.find((d) => d.department === departmentCode))
          setDashboardData(res)
        }

        if (departmentCode) {
          const [seksjonerForAvdeling, utleveringResponse, dpProcessResponse, avdelingData] =
            await Promise.all([
              getSeksjonerForNomAvdeling(departmentCode),
              getUtleveringByAvdeling(departmentCode),
              getDpProcessByDepartment(departmentCode),
              getAvdelingByNomId(departmentCode),
            ])
          const avdelingNavn = avdelingData?.navn
          setDepartmentSeksjoner(
            avdelingNavn
              ? seksjonerForAvdeling.filter((s) => s.navn !== avdelingNavn)
              : seksjonerForAvdeling
          )
          if (utleveringResponse) setUtleveringData(utleveringResponse.content)
          if (dpProcessResponse) setDpProcessData(dpProcessResponse.content)
        }

        setIsLoading(false)
      })()
    }

    if (section === ESection.seksjon && avdeling) {
      ;(async () => {
        setIsLoading(true)
        const [res, seksjonerForAvdeling, avdelingData] = await Promise.all([
          getDashboard(EBehandlingsStatusFilter.All),
          getSeksjonerForNomAvdeling(avdeling),
          getAvdelingByNomId(avdeling),
        ])
        if (res) {
          const allSeksjoner = res.seksjoner ?? []
          setSeksjonChartData(allSeksjoner.find((s) => s.seksjonId === code))
          const seksjonIds = seksjonerForAvdeling.map((s) => s.id)
          setSiblingSeksjoner(allSeksjoner.filter((s) => seksjonIds.includes(s.seksjonId)))
        }
        setSeksjonAvdelingId(avdeling)
        if (avdelingData) setSeksjonAvdelingName(avdelingData.navn)
        setIsLoading(false)
      })()
    }
  }, [section, code])

  return (
    <>
      <div role='main'>
        {section === ESection.department && code && (
          <DashboardBreadcrumbs
            departmentId={isNoDepartment ? undefined : code}
            noDepartment={isNoDepartment}
          />
        )}
        {section === ESection.seksjon && code && (
          <DashboardBreadcrumbs departmentId={seksjonAvdelingId || undefined} seksjonId={code} />
        )}
        {section && code && (
          <PageHeader section={section} code={code} noDepartment={isNoDepartment} />
        )}
        {isNoDepartment && (
          <LocalAlert status='warning' className='mb-4'>
            <LocalAlert.Header>
              <LocalAlert.Title as='h3'>Disse behandlingene mangler avdeling</LocalAlert.Title>
            </LocalAlert.Header>
            <LocalAlert.Content>
              Det er viktig at alle oppdaterer informasjon om avdeling i behandlingene sine.
            </LocalAlert.Content>
          </LocalAlert>
        )}
        {section && code && (
          <div>
            {section !== ESection.department && (
              <BehandlingList
                code={code}
                listName={listNameForSection(section)}
                behandlingId={behandlingId}
                filter={filter}
                section={section}
                isEditable={true}
              />
            )}

            {!isLoading && section === ESection.department && (
              <>
                {(departmentSeksjoner.length > 0 ||
                  dashboardData?.seksjoner?.some(
                    (s) => s.seksjonId === '__INGEN_SEKSJON__' && s.department === departmentCode
                  )) && (
                  <div className='flex items-center gap-4 mb-4 mt-2'>
                    <Select
                      label='Filtrer på seksjon'
                      hideLabel={false}
                      value={selectedSeksjonId}
                      onChange={(e) => setSelectedSeksjonId(e.target.value)}
                      style={{ minWidth: '30rem' }}
                    >
                      <option value=''>Alle seksjoner</option>
                      {[...departmentSeksjoner]
                        .sort((a, b) => a.navn.localeCompare(b.navn))
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.navn}
                          </option>
                        ))}
                      {dashboardData?.seksjoner?.some(
                        (s) =>
                          s.seksjonId === '__INGEN_SEKSJON__' && s.department === departmentCode
                      ) && <option value='__INGEN_SEKSJON__'>Ikke valgt seksjon</option>}
                    </Select>
                  </div>
                )}
                {selectedSeksjonId === '__INGEN_SEKSJON__' && (
                  <LocalAlert status='warning' className='mb-4'>
                    <LocalAlert.Header>
                      <LocalAlert.Title as='h3'>
                        Disse behandlingene mangler seksjon
                      </LocalAlert.Title>
                    </LocalAlert.Header>
                    <LocalAlert.Content>
                      Det er viktig at alle oppdaterer informasjon om seksjon i behandlingene sine.
                    </LocalAlert.Content>
                  </LocalAlert>
                )}
                <BehandlingUtleveringTabs
                  utleveringData={utleveringData}
                  setUtleveringData={setUtleveringData}
                  dpProcessData={dpProcessData}
                  code={departmentCode}
                  listName={listNameForSection(section)}
                  behandlingId={behandlingId}
                  filter={filter}
                  section={section}
                  isEditable={true}
                  thirdTabTitle='Dashboard'
                  defaultTab={tab ?? undefined}
                  seksjonFilter={selectedSeksjonId || undefined}
                  thirdTabContent={
                    <div className='mt-4 mb-12'>
                      {selectedSeksjonId
                        ? dashboardData &&
                          (() => {
                            const seksjonChart = dashboardData.seksjoner?.find(
                              (s) =>
                                s.seksjonId === selectedSeksjonId &&
                                (selectedSeksjonId !== '__INGEN_SEKSJON__' ||
                                  s.department === departmentCode)
                            )
                            return seksjonChart ? (
                              <Charts
                                chartData={seksjonChart}
                                behandlingStatus={EBehandlingsStatusFilter.All}
                                type={ESection.seksjon}
                                seksjonId={selectedSeksjonId}
                                departmentCode={departmentCode}
                              />
                            ) : null
                          })()
                        : chartData && (
                            <Charts
                              chartData={chartData}
                              behandlingStatus={EBehandlingsStatusFilter.All}
                              departmentCode={departmentCode}
                              type={ESection.department}
                            />
                          )}
                    </div>
                  }
                />
              </>
            )}

            {!isLoading && section === ESection.seksjon && (
              <div className='mb-12'>
                <Heading size='small' level='2' className='mt-4'>
                  Oversikt for {seksjonChartData?.seksjonName || code}
                </Heading>
                {seksjonChartData && (
                  <Charts
                    chartData={seksjonChartData}
                    behandlingStatus={EBehandlingsStatusFilter.All}
                    type={ESection.seksjon}
                    seksjonId={code}
                  />
                )}
                {siblingSeksjoner.length > 0 && (
                  <>
                    <Heading size='small' level='2' className='mt-6'>
                      Andre seksjoner i {seksjonAvdelingName || seksjonAvdelingId}
                    </Heading>
                    <Seksjoner
                      data={{
                        all: { ...seksjonChartData!, disclosures: 0, disclosuresIncomplete: 0 }, // TODO: utleveringer, utleveringerIncomplete
                        departments: [],
                        productAreas: [],
                        seksjoner: siblingSeksjoner,
                      }}
                      activeSeksjonId={code}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}

export default BehandlingPage
