'use client'

import { BodyLong, InlineMessage, Link, Loader, SortState, Table } from '@navikt/ds-react'
import { useEffect, useState } from 'react'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { getAlertForUtlevering } from '../../api/AlertApi'
import { IUtlevering, IUtleveringAlert } from '../../constants'
import { handleSort, sortTableData } from '../../util/handleTableSort'
import { ListLegalBasesInTable } from './LegalBasis'

type TTableUtleveringProps = {
  list: Array<IUtlevering>
  codelistUtils: ICodelistProps
}

type TAlerts = { [k: string]: IUtleveringAlert }

const TableUtlevering = ({ list, codelistUtils }: TTableUtleveringProps) => {
  const [alerts, setAlerts] = useState<TAlerts>({})
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [sort, setSort] = useState<SortState>()

  const comparator = (a: IUtlevering, b: IUtlevering, orderBy: string): number => {
    switch (orderBy) {
      case 'mottaker':
        return a.mottaker.shortName.localeCompare(b.mottaker.shortName)
      case 'navn':
        return a.navn.localeCompare(b.navn)
      case 'dokument':
        return (a.dokument?.name || '').localeCompare(b.dokument?.name || '')
      case 'formal':
        return a.formal.localeCompare(b.formal)
      case 'ytterligereBeskrivelse':
        return (a.ytterligereBeskrivelse || '').localeCompare(b.ytterligereBeskrivelse || '')
      case 'behandlingsgrunnlag':
        return (a.behandlingsgrunnlag[0].description || '').localeCompare(
          b.behandlingsgrunnlag[0].description || ''
        )
      default:
        return 0
    }
  }

  const sortedData: IUtlevering[] = sortTableData(list, comparator, 'mottaker', sort)

  useEffect(() => {
    let isActive = true

    ;(async () => {
      setIsLoading(true)

      try {
        const alertMap: TAlerts = (
          await Promise.all(
            list.map((utlevering: IUtlevering) => getAlertForUtlevering(utlevering.id))
          )
        ).reduce((acc: TAlerts, alert: IUtleveringAlert) => {
          acc[alert.disclosureId] = alert // TODO: utleveringId
          return acc
        }, {} as TAlerts)

        if (!isActive) return
        setAlerts(alertMap)
      } finally {
        if (isActive) setIsLoading(false)
      }
    })()

    return () => {
      isActive = false
    }
  }, [list])

  if (isLoading) {
    return (
      <div className='flex w-full justify-center'>
        <Loader size='3xlarge' />
      </div>
    )
  }

  return (
    <Table size='small' sort={sort} onSortChange={(sortKey) => handleSort(sort, setSort, sortKey)}>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader sortKey='mottaker' className='w-1/6' sortable>
            Mottaker
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='navn' className='w-1/6' sortable>
            Navn på utlevering
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='dokument' className='w-1/6' sortable>
            Dokument
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='formal' className='w-1/6' sortable>
            Formål
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='ytterligereBeskrivelse' className='w-1/6' sortable>
            Ytterligere beskrivelse
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='behandlingsgrunnlag' className='w-1/6' sortable>
            Behandlingsgrunnlag for hele behandlingen
          </Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {sortedData.length === 0 ? (
          <BodyLong>Ingen utleveringer</BodyLong>
        ) : (
          sortedData.map((row: IUtlevering, index: number) => (
            <Table.Row key={index}>
              <Table.DataCell textSize='small'>
                <Link href={`/thirdparty/${row.mottaker.code}`}>{row.mottaker.shortName}</Link>
              </Table.DataCell>
              <Table.DataCell textSize='small'>{row.navn}</Table.DataCell>
              <Table.DataCell textSize='small'>
                <Link href={`/document/${row.dokumentId}`}>{row.dokument?.name}</Link>
              </Table.DataCell>
              <Table.DataCell textSize='small'>{row.formal}</Table.DataCell>
              <Table.DataCell textSize='small' className='break-all'>
                {row.ytterligereBeskrivelse}
              </Table.DataCell>
              <Table.DataCell textSize='small'>
                {row.behandlingsgrunnlag && (
                  <ListLegalBasesInTable
                    legalBases={row.behandlingsgrunnlag}
                    codelistUtils={codelistUtils}
                  />
                )}
                {alerts[row.id] && alerts[row.id].missingArt6 && (
                  <InlineMessage size='small' status='warning'>
                    <Link href={`/alert/events/utlevering/${row.id}`}>
                      Behandlingsgrunnlag for artikkel 6 mangler
                    </Link>
                  </InlineMessage>
                )}
              </Table.DataCell>
            </Table.Row>
          ))
        )}
      </Table.Body>
    </Table>
  )
}

export default TableUtlevering
