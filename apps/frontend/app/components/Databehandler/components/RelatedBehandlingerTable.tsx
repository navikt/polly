import { Link, SortState, Table } from '@navikt/ds-react'
import { useState } from 'react'
import { IBehandling } from '../../../constants'
import { handleSort, sortTableData } from '../../../util/handleTableSort'

type TRelatedBehandlingerTableProps = {
  relatedBehandlinger: IBehandling[]
}

const RelatedBehandlingerTable = ({ relatedBehandlinger }: TRelatedBehandlingerTableProps) => {
  const [sort, setSort] = useState<SortState>()

  const comparator = (a: IBehandling, b: IBehandling, orderBy: string): number => {
    switch (orderBy) {
      case 'purposes':
        return a.behandlingsaktivitet[0].shortName.localeCompare(
          b.behandlingsaktivitet[0].shortName
        )
      case 'name':
        return (a.navn || '').localeCompare(b.navn || '')
      case 'affiliation':
        return (a.organisering.nomAvdelingNavn || '').localeCompare(
          b.organisering.nomAvdelingNavn || ''
        )
      default:
        return 0
    }
  }

  const sortedData: IBehandling[] = sortTableData(relatedBehandlinger, comparator, 'purposes', sort)

  return (
    <Table
      size='large'
      zebraStripes
      sort={sort}
      onSortChange={(sortKey) => handleSort(sort, setSort, sortKey)}
    >
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader sortKey='purposes' className='w-1/5' sortable>
            behandlingsaktivitet
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='name' className='w-2/5' sortable>
            {' '}
            Behandling
          </Table.ColumnHeader>
          <Table.ColumnHeader sortKey='affiliation' className='w-1/5' sortable>
            Avdeling
          </Table.ColumnHeader>
          <Table.ColumnHeader>System</Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {sortedData.map((row: IBehandling, index: number) => (
          <Table.Row key={index}>
            <Table.DataCell>
              <Link href={`/behandling/purpose/${row.behandlingsaktivitet[0].code}`}>
                {row.behandlingsaktivitet[0].shortName}
              </Link>
            </Table.DataCell>
            <Table.DataCell>
              <Link href={`/behandling/${row.id}`}>{row.navn}</Link>
            </Table.DataCell>
            <Table.DataCell>
              <Link href={`/behandling/department/${row.organisering.nomAvdelingId}`}>
                {row.organisering.nomAvdelingNavn}
              </Link>
            </Table.DataCell>
            <Table.DataCell>
              {' '}
              {row.organisering.system.map((product, index) => (
                <div className='' key={index}>
                  <Link href={`/behandling/system/${product.code}`}>{product.shortName}</Link>
                </div>
              ))}
            </Table.DataCell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )
}

export default RelatedBehandlingerTable
