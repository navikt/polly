import { useContext, useState } from 'react'
import { ICode } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { IBehandling } from '../../../constants'
import { TColumnCompares, useTable } from '../../../util/hooks'
import RouteLink from '../../common/RouteLink'
import { Cell, HeadCell, Row, Table } from '../../common/Table'

type TDocumentBehandlingerProps = {
  documentUsages: IBehandling[]
}

interface IDataFormat {
  id: string
  name: string
  purposes: ICode[]
  nomDepartmentId?: string
  nomDepartmentName?: string
  products: ICode[]
}

const sorting: TColumnCompares<IDataFormat> = {
  name: (a: IDataFormat, b: IDataFormat) => a.name.localeCompare(b.name),
  purposes: (a: IDataFormat, b: IDataFormat) =>
    (a.purposes[0].shortName || '').localeCompare(b.purposes[0].shortName || ''),
  nomDepartmentName: (a: IDataFormat, b: IDataFormat) =>
    (a.nomDepartmentName || '').localeCompare(b.nomDepartmentName || ''),
  products: (a: IDataFormat, b: IDataFormat) =>
    ((a.products.length && a.products[0].shortName) || '').localeCompare(
      (b.products.length && b.products[0].shortName) || ''
    ),
}

const DocumentBehandlingerTable = (props: TDocumentBehandlingerProps) => {
  const { documentUsages } = props
  const { utils: codelistUtils } = useContext(CodelistContext)

  const [behandlinger] = useState(
    documentUsages.map((documentUsage: IBehandling) => ({
      id: documentUsage.id,
      name: documentUsage.navn,
      purposes: documentUsage.behandlingsaktivitet,
      nomDepartmentId: documentUsage.organisering.nomAvdelingId,
      nomDepartmentName: documentUsage.organisering.nomAvdelingNavn,
      products: documentUsage.organisering.system,
    }))
  )
  const [table, sortColumn] = useTable<IDataFormat, keyof IDataFormat>(behandlinger, {
    sorting,
    initialSortColumn: 'name',
  })

  return (
    <>
      <Table
        emptyText='Ingen behandlinger'
        headers={
          <>
            <HeadCell
              title='Behandlingsaktivitet'
              column='purposes'
              tableState={[table, sortColumn]}
            />
            <HeadCell title='Behandling' column='name' tableState={[table, sortColumn]} />
            <HeadCell
              title='Avdeling'
              column='nomDepartmentName'
              tableState={[table, sortColumn]}
            />
            <HeadCell title='System' column='products' tableState={[table, sortColumn]} />
          </>
        }
      >
        {table.data.map((behandling: IDataFormat, index: number) => (
          <Row key={index}>
            <Cell>
              <div className='flex flex-col'>
                {behandling.purposes.map((purpose: ICode, index: number) => (
                  <div key={index}>
                    <RouteLink href={`/behandling/purpose/${purpose.code}`}>
                      {codelistUtils.getShortnameForCode(purpose)}
                    </RouteLink>
                  </div>
                ))}
              </div>
            </Cell>
            <Cell>
              {/* todo multipurpose url */}
              <RouteLink
                href={`/behandling/purpose/${behandling.purposes[0].code}/${behandling.id}`}
              >
                {behandling.name}
              </RouteLink>
            </Cell>
            <Cell>
              {behandling.nomDepartmentName ? (
                <RouteLink href={`/behandling/department/${behandling.nomDepartmentId}`}>
                  {behandling.nomDepartmentName}
                </RouteLink>
              ) : (
                ''
              )}
            </Cell>
            <Cell>
              <div className='flex flex-col'>
                {behandling.products.map((purpose: ICode, index: number) => (
                  <div key={index}>
                    <RouteLink href={`/system/${purpose.code}`}>
                      {codelistUtils.getShortnameForCode(purpose)}
                    </RouteLink>
                  </div>
                ))}
              </div>
            </Cell>
          </Row>
        ))}
      </Table>
    </>
  )
}

export default DocumentBehandlingerTable
