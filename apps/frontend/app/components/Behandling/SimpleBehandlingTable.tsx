'use client'

import { FileExcelIcon } from '@navikt/aksel-icons'
import { Button, Link, Loader, SortState, Table } from '@navikt/ds-react'
import { useEffect, useState } from 'react'
import { getResourceById } from '../../api/TeamApi'
import { IBehandlingShort, IBehandlingShortWithEmail } from '../../constants'
import handleExcelExport from '../../util/excelExport'
import { handleSort, sortTableData } from '../../util/handleTableSort'
import { behandlingStatusText } from './Accordion/BehandlingData'

interface IProps {
  behandlinger: IBehandlingShort[]
  title: string
  showCommonExternalBehandlingResponsible?: boolean
}

const behandlingLabel = (
  behandling: Pick<IBehandlingShort, 'behandlingsaktivitet' | 'navn'>
): string =>
  behandling.behandlingsaktivitet.map((purpose) => purpose.shortName).join(', ') +
  ': ' +
  behandling.navn

export const SimpleBehandlingTable = (props: IProps) => {
  const { behandlinger, showCommonExternalBehandlingResponsible, title } = props
  const [behandlingerWithEmail, setBehandlingerWithEmail] = useState<IBehandlingShortWithEmail[]>(
    []
  )
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [sort, setSort] = useState<SortState>()

  useEffect(() => {
    let isActive = true

    ;(async () => {
      setIsLoading(true)

      const enrichedBehandlinger: IBehandlingShortWithEmail[] = await Promise.all(
        (behandlinger ?? []).map(async (behandling: IBehandlingShort) => {
          const userIdent: string = behandling.changeStamp.lastModifiedBy.split(' ')[0]
          if (userIdent === 'migration') return { ...behandling }

          try {
            const result = await getResourceById(userIdent)
            return { ...behandling, lastModifiedEmail: result.email }
          } catch {
            return { ...behandling }
          }
        })
      )

      if (!isActive) return
      setBehandlingerWithEmail(enrichedBehandlinger)
      setIsLoading(false)
    })()

    return () => {
      isActive = false
    }
  }, [behandlinger])

  const comparator = (
    a: IBehandlingShortWithEmail,
    b: IBehandlingShortWithEmail,
    orderBy: string
  ): number => {
    switch (orderBy) {
      case 'navn':
        return behandlingLabel(a).localeCompare(behandlingLabel(b))
      case 'organisering':
        return (a.organisering.nomAvdelingNavn || '').localeCompare(
          b.organisering.nomAvdelingNavn || ''
        )
      case 'seksjon':
        return (a.organisering.seksjoner?.[0]?.nomSeksjonName || '').localeCompare(
          b.organisering.seksjoner?.[0]?.nomSeksjonName || ''
        )
      case 'fellesBehandlingsansvarlig':
        return (a.fellesBehandlingsansvarlig?.shortName || '').localeCompare(
          b.fellesBehandlingsansvarlig?.shortName || ''
        )
      case 'status':
        return (a.status || '').localeCompare(b.status || '')
      case 'lastModifiedEmail':
        return (a.lastModifiedEmail || '').localeCompare(b.lastModifiedEmail || '')
      default:
        return 0
    }
  }

  const sortedData: IBehandlingShortWithEmail[] = sortTableData(
    behandlingerWithEmail,
    comparator,
    'navn',
    sort
  )

  if (isLoading) {
    return (
      <div className='flex w-full justify-center'>
        <Loader size='3xlarge' />
      </div>
    )
  }

  return (
    <div>
      <div className='flex justify-end'>
        <Button
          variant='tertiary'
          size='xsmall'
          icon={<FileExcelIcon />}
          onClick={() => handleExcelExport(behandlingerWithEmail, title)}
        >
          Eksportér
        </Button>
      </div>

      <Table
        size='small'
        sort={sort}
        onSortChange={(sortKey) => handleSort(sort, setSort, sortKey)}
      >
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader sortKey='navn' sortable>
              Behandling
            </Table.ColumnHeader>
            <Table.ColumnHeader sortKey='organisering' sortable>
              Avdeling
            </Table.ColumnHeader>
            <Table.ColumnHeader sortKey='seksjon' sortable>
              Seksjon
            </Table.ColumnHeader>
            {showCommonExternalBehandlingResponsible && (
              <Table.ColumnHeader sortKey='fellesBehandlingsansvarlig' sortable>
                Felles behandlingsansvarlig
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader sortKey='status' sortable>
              Status
            </Table.ColumnHeader>
            <Table.ColumnHeader sortKey='lastModifiedEmail' sortable>
              Sist endret av
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {sortedData.length === 0 ? (
            <Table.Row>
              <Table.DataCell colSpan={showCommonExternalBehandlingResponsible ? 6 : 5}>
                Ingen behandlinger
              </Table.DataCell>
            </Table.Row>
          ) : (
            sortedData.map((behandling: IBehandlingShortWithEmail) => (
              <Table.Row key={behandling.id}>
                <Table.DataCell textSize='small'>
                  <Link
                    href={`/behandling/purpose/${behandling.behandlingsaktivitet[0].code}/${behandling.id}`}
                  >
                    {behandlingLabel(behandling)}
                  </Link>
                </Table.DataCell>
                <Table.DataCell textSize='small'>
                  {behandling.organisering.nomAvdelingId === null ? (
                    ''
                  ) : (
                    <Link href={`/behandling/department/${behandling.organisering.nomAvdelingId}`}>
                      {behandling.organisering.nomAvdelingNavn}
                    </Link>
                  )}
                </Table.DataCell>
                <Table.DataCell textSize='small'>
                  {behandling.organisering.seksjoner?.length > 0
                    ? behandling.organisering.seksjoner.map((s) => s.nomSeksjonName).join(', ')
                    : ''}
                </Table.DataCell>
                {showCommonExternalBehandlingResponsible && (
                  <Table.DataCell textSize='small'>
                    {behandling.fellesBehandlingsansvarlig === null ? (
                      ''
                    ) : (
                      <Link href={`/thirdparty/${behandling.fellesBehandlingsansvarlig?.code}`}>
                        {behandling.fellesBehandlingsansvarlig?.shortName}
                      </Link>
                    )}
                  </Table.DataCell>
                )}
                <Table.DataCell textSize='small'>
                  {behandlingStatusText(behandling.status)}
                </Table.DataCell>
                <Table.DataCell textSize='small'>
                  <Link href={'mailto: ' + behandling.lastModifiedEmail}>
                    {behandling.lastModifiedEmail}
                  </Link>
                </Table.DataCell>
              </Table.Row>
            ))
          )}
        </Table.Body>
      </Table>
    </div>
  )
}
