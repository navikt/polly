import { EObjectType, IBehandlingShort } from '../../../constants'
import { ObjectLink } from '../../common/RouteLink'

const LinkListBehandling = (items: IBehandlingShort[]) => (
  <div className='flex flex-col gap-1'>
    {items.map((item: IBehandlingShort, index: number) => (
      <div key={item.id ?? index}>
        <ObjectLink id={item.id} type={EObjectType.BEHANDLING}>
          {item.behandlingsaktivitet.length > 0 ? item.behandlingsaktivitet[0].shortName : ''}:{' '}
          {item.navn}
        </ObjectLink>
      </div>
    ))}
  </div>
)

export default LinkListBehandling
