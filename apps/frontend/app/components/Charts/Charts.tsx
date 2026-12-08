import { InformationSquareIcon } from '@navikt/aksel-icons'
import { BodyLong, InfoCard } from '@navikt/ds-react'
import { TNavigateFunction, useNavigate } from '@/util/router'
import {
  EBehandlingField,
  EBehandlingState,
  EBehandlingsStatusFilter,
  IAllDashCount,
  IDepartmentDashCount,
  IProductAreaDashCount,
  ISeksjonDashCount,
} from '../../constants'
import { clickOnPieChartSlice } from '../../util/dashboard'
import { chartColor } from '../../util/theme'
import { useIsDark } from '../../util/themeMode'
import RouteLink from '../common/RouteLink'
import { ESection } from '../mainPages/BehandlingPage'
import { Chart } from './Chart'
import TriChart from './TriChart'

const chartSize = 80

type TChartsProps = {
  chartData: IProductAreaDashCount | IDepartmentDashCount | IAllDashCount | ISeksjonDashCount
  behandlingStatus: EBehandlingsStatusFilter
  type?: ESection
  departmentCode?: string
  productAreaId?: string
  seksjonId?: string
}

const Charts = (props: TChartsProps) => {
  const { chartData, behandlingStatus, type, departmentCode, productAreaId, seksjonId } = props
  const navigate: TNavigateFunction = useNavigate()
  const isDark = useIsDark()

  const link = (
    behandlingField: EBehandlingField,
    behandlingState: EBehandlingState = EBehandlingState.UNKNOWN
  ): string => {
    if (!type) return `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}`
    else if (type === ESection.department)
      return departmentCode
        ? `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?department=${departmentCode}`
        : `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?noDepartment=true`
    else if (type === ESection.seksjon)
      return `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?seksjon=${seksjonId}${departmentCode ? `&department=${departmentCode}` : ''}`
    else
      return `/dashboard/${behandlingField}/${behandlingState}/${behandlingStatus}?productarea=${productAreaId}`
  }

  const handleClickPieChartSlice = (
    behandlingField: EBehandlingField,
    behandlingState: EBehandlingState,
    behandlingStatus: EBehandlingsStatusFilter
  ) => {
    if (!type)
      return clickOnPieChartSlice({
        behandlingField,
        behandlingState,
        behandlingStatus,
        navigate,
      })
    else if (type === ESection.department)
      return departmentCode
        ? clickOnPieChartSlice({
            behandlingField,
            behandlingState,
            behandlingStatus,
            navigate,
            type,
            id: departmentCode,
          })
        : clickOnPieChartSlice({
            behandlingField,
            behandlingState,
            behandlingStatus,
            navigate,
            noDepartment: true,
          })
    else if (type === ESection.seksjon)
      return clickOnPieChartSlice({
        behandlingField,
        behandlingState,
        behandlingStatus,
        navigate,
        type,
        id: seksjonId,
        departmentCode,
      })
    else
      return clickOnPieChartSlice({
        behandlingField,
        behandlingState,
        behandlingStatus,
        navigate,
        type,
        id: productAreaId,
      })
  }

  const all = chartData as IAllDashCount
  const chartCardStyle = `p-4 rounded-lg shadow-[0px_0px_6px_3px_rgba(0,0,0,0.08)] ${isDark ? 'bg-[#1e2433]' : 'bg-white'}`

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 w-full gap-4 ml-4'>
      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.dpia}
          title='Behov for PVK'
          behandlingStatus={behandlingStatus}
          behandlingField={EBehandlingField.PVK}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
        <BodyLong size='small'>
          Ref. til PVK ikke angitt:{' '}
          <RouteLink href={link(EBehandlingField.PVK_REFERANSE_MISSING, EBehandlingState.YES)}>
            {chartData.dpiaReferenceMissing}
          </RouteLink>
        </BodyLong>
      </div>

      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.profiling}
          title='Profilering'
          behandlingStatus={behandlingStatus}
          behandlingField={EBehandlingField.BENYTTES_PROFILERING}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
      </div>

      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.automation}
          title='Helautomatisk behandling'
          behandlingStatus={behandlingStatus}
          behandlingField={EBehandlingField.HELAUTOMATISK_BEHANDLING}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
      </div>

      <div className={chartCardStyle}>
        <Chart
          chartTitle='Ufullstendig behandlingsgrunnlag'
          size={chartSize}
          hidePercent
          type='bar'
          data={[
            {
              label: 'Rettslig grunnlag uavklart',
              size: chartData.processesMissingLegalBases,
              color: chartColor.generalRed,
              onClick: handleClickPieChartSlice(
                EBehandlingField.MISSING_LEGAL_BASIS,
                EBehandlingState.YES,
                behandlingStatus
              ),
            },
            {
              label: 'Artikkel 6 mangler',
              size: chartData.processesMissingArt6,
              color: chartColor.generalMustard,
              onClick: handleClickPieChartSlice(
                EBehandlingField.MISSING_ARTICLE_6,
                EBehandlingState.YES,
                behandlingStatus
              ),
            },
            {
              label: 'Artikkel 9 mangler',
              size: chartData.processesMissingArt9,
              color: chartColor.generalBlue,
              onClick: handleClickPieChartSlice(
                EBehandlingField.MISSING_ARTICLE_9,
                EBehandlingState.YES,
                behandlingStatus
              ),
            },
          ]}
        />
      </div>

      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.retention}
          behandlingStatus={behandlingStatus}
          title='Omfattes av NAVs bevarings- og kassasjonsvedtak'
          behandlingField={EBehandlingField.LAGRINGSBEHOV}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
        <BodyLong>
          Behandlinger omfattet av NAVs bevarings- og kassasjonsvedtak uten registrert lagringstid:{' '}
          <RouteLink href={link(EBehandlingField.LAGRINGSBEHOV_LAGRINGSTID_MISSING)}>
            {chartData.retentionDataIncomplete}
          </RouteLink>
        </BodyLong>
      </div>

      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.dataProcessor}
          behandlingStatus={behandlingStatus}
          title='Benyttes databehandler(e)?'
          behandlingField={EBehandlingField.BENYTTES_DATABEHANDLER}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
      </div>

      <div className={chartCardStyle}>
        <TriChart
          counter={chartData.aiUsage}
          behandlingStatus={behandlingStatus}
          title='KI systemer benyttes'
          behandlingField={EBehandlingField.BENYTTES_KI}
          onClickPieChartSlice={handleClickPieChartSlice}
        />
      </div>

      {all.disclosures !== undefined && (
        <div className={chartCardStyle}>
          <Chart
            chartTitle='Utleveringer behandlingsgrunnlag'
            data={[
              {
                label: 'Utfylt',
                size: all.disclosures - all.disclosuresIncomplete, // TODO: utleveringer, utleveringerIncomplete
                color: chartColor.generalBlue,
                onClick: () => navigate('/utlevering?filter=legalbases'), // TODO: behandlingsgrunnlag
              },
              {
                label: 'Ufullstendig',
                size: all.disclosuresIncomplete, // TODO: utleveringerIncomplete
                color: chartColor.generalRed,
                onClick: () => navigate('/utlevering?filter=emptylegalbases'), // TODO: ingenBehandlingsgrunnlag
              },
            ]}
            size={chartSize}
          />
          <BodyLong size='small'>
            Utleveringer: <RouteLink href={'/utlevering'}>{all.disclosures}</RouteLink>
          </BodyLong>
        </div>
      )}

      <InfoCard data-color='info' className='h-full'>
        <InfoCard.Header icon={<InformationSquareIcon aria-hidden />}>
          <InfoCard.Title as='h3'>Annen informasjon</InfoCard.Title>
        </InfoCard.Header>
        <InfoCard.Content>
          <BodyLong size='small' className='text-lg'>
            Behandlinger hvor NAV er felles behandlingsansvarlig med ekstern part:{' '}
            <RouteLink
              href={link(EBehandlingField.FELLES_BEHANDLINGSANSVARLIG, EBehandlingState.YES)}
            >
              {chartData.commonExternalProcessResponsible}
            </RouteLink>
          </BodyLong>
          <BodyLong size='small' className='text-lg'>
            Behandlinger hvor Nav er databehandler:{' '}
            <RouteLink href={'/dpprocess'}>{chartData.dpProcesses}</RouteLink>
          </BodyLong>
        </InfoCard.Content>
      </InfoCard>
    </div>
  )
}

export default Charts
