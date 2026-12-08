import { FilterIcon, MagnifyingGlassIcon } from '@navikt/aksel-icons'
import { Tag } from '@navikt/ds-react'
import { useContext, useState } from 'react'
import { CSSObjectWithLabel, DropdownIndicatorProps, OptionProps, components } from 'react-select'
import AsyncSelect from 'react-select/async'
import { EListName, ICode } from '@/constants/codelistConstant'
import { CodelistContext, ICodelistProps } from '@/provider/kodeverkProvider'
import { useNavigate } from '@/util/router'
import { searchDpProcess } from '../../api/DpProcessApi'
import {
  searchBehandling,
  searchDocuments,
  searchInformationType,
  searchTeam,
} from '../../api/GetAllApi'
import { getAvdelingSearchItem, getSeksjonSearchItem } from '../../api/NomApi'
import {
  EObjectType,
  IBehandling,
  IDocument,
  IDpProcess,
  IPageResponse,
  TNavigableItem,
  TSearchType,
} from '../../constants'
import { prefixBiasedSort } from '../../util/sort'
import { searchResultColor } from '../../util/theme'
import { noOptionMessage, selectOverrides } from '../common/AsyncSelectComponents'
import Button from '../common/Button/CustomButton'
import { urlForObject } from '../common/RouteLink'
import { SelectType } from './components/SelectType'

const mainSearchSelectOverrides = {
  ...selectOverrides,
  control: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).control(base),
      backgroundColor: 'var(--ax-bg-default)',
      border: '1px solid #D9DBE0',
      color: 'var(--ax-text-neutral)',
    }) as CSSObjectWithLabel,
  input: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).input(base),
      color: 'var(--ax-text-neutral)',
      caretColor: 'var(--ax-text-neutral)',
    }) as CSSObjectWithLabel,
  placeholder: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).placeholder(base),
      color: 'var(--ax-neutral-1000)',
    }) as CSSObjectWithLabel,
  singleValue: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).singleValue(base),
      color: 'var(--ax-text-neutral)',
    }) as CSSObjectWithLabel,
  menu: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).menu(base),
      backgroundColor: 'var(--ax-bg-raised)',
      zIndex: 2000,
    }) as CSSObjectWithLabel,
  menuList: (base: CSSObjectWithLabel) =>
    ({
      ...(selectOverrides as any).menuList(base),
      backgroundColor: 'var(--ax-bg-raised)',
    }) as CSSObjectWithLabel,
  option: (base: CSSObjectWithLabel, state: any) =>
    ({
      ...(selectOverrides as any).option(base, state),
      backgroundColor: state.isFocused
        ? 'var(--ax-bg-moderate-hoverA)'
        : state.isSelected
          ? 'var(--ax-bg-moderate-pressedA)'
          : 'var(--ax-bg-raised)',
    }) as CSSObjectWithLabel,
}

type TSearchItem = {
  id: string
  sortKey: string
  typeName: string
  tagColor?: string
  label: string
  type: TNavigableItem
  number?: number
}

const searchCodelist = (
  search: string,
  list: EListName & TNavigableItem,
  typeName: string,
  backgroundColor: string,
  codelistUtils: ICodelistProps
) => {
  return codelistUtils
    .getCodes(list)
    .filter((code: ICode) => code.shortName.toLowerCase().indexOf(search.toLowerCase()) >= 0)
    .map((code: ICode) => ({
      id: code.code,
      sortKey: code.shortName,
      label: code.shortName,
      typeName,
      type: list,
      tagColor: backgroundColor,
    }))
}

const getCodelistByListnameAndType = (
  search: string,
  list: EListName,
  typeName: string,
  codelistUtils: ICodelistProps
) => {
  return codelistUtils
    .getCodes(list)
    .filter((code: ICode) => code.shortName.toLowerCase().indexOf(search.toLowerCase()) >= 0)
    .map(
      (code: ICode) =>
        ({
          id: code.code,
          sortKey: code.shortName,
          label: code.shortName,
          type: list,
          typeName,
        }) as TSearchItem
    )
}

const Option = (props: OptionProps<TSearchItem>) => (
  <components.Option {...props}>
    <div className='flex justify-between'>
      <span>{props.data.label}</span>
      <Tag
        size='small'
        variant='info'
        style={{
          ...(props.data.tagColor ? { backgroundColor: props.data.tagColor } : {}),
          color: 'var(--ax-text-neutral-contrast)',
        }}
      >
        {props.data.typeName}
      </Tag>
    </div>
  </components.Option>
)

const DropdownIndicator = (props: DropdownIndicatorProps<TSearchItem>) => (
  <components.DropdownIndicator {...props}>
    <MagnifyingGlassIcon title='Søk' aria-label='Søk' />
  </components.DropdownIndicator>
)

const MainSearch = () => {
  const { utils: codelistUtils } = useContext(CodelistContext)

  const [filter, setFilter] = useState(false)
  const [type, setType] = useState<TSearchType>('all')
  const navigate = useNavigate()

  const useMainSearchOption = async (inputValue: string) => {
    const searchParam = inputValue.trim()
    if (searchParam && searchParam.length > 2) {
      if (type === 'purpose') {
        return getCodelistByListnameAndType(searchParam, EListName.PURPOSE, 'Formål', codelistUtils)
      } else if (type === 'department') {
        return await getAvdelingSearchItem(searchParam, EListName.DEPARTMENT, 'Avdeling')
      } else if (type === 'subDepartment') {
        return getCodelistByListnameAndType(
          searchParam,
          EListName.SUB_DEPARTMENT,
          'Linja',
          codelistUtils
        )
      } else if (type === 'thirdParty') {
        return getCodelistByListnameAndType(
          searchParam,
          EListName.THIRD_PARTY,
          'Ekstern part',
          codelistUtils
        )
      } else if (type === 'system') {
        return getCodelistByListnameAndType(searchParam, EListName.SYSTEM, 'System', codelistUtils)
      } else if (type === 'nationalLaw') {
        return getCodelistByListnameAndType(
          searchParam,
          EListName.NATIONAL_LAW,
          'Nasjonal lov',
          codelistUtils
        )
      } else if (type === 'gdprArticle') {
        return getCodelistByListnameAndType(
          searchParam,
          EListName.GDPR_ARTICLE,
          'GDPR artikkel',
          codelistUtils
        )
      } else {
        let searchResult: TSearchItem[] = []

        let results: TSearchItem[] = []
        const searches: Promise<any>[] = []

        const compareFn: (a: TSearchItem, b: TSearchItem) => number = (
          a: TSearchItem,
          b: TSearchItem
        ) => {
          if (a.type === EObjectType.BEHANDLING && a.number === parseInt(searchParam)) return -1
          else if (b.type === EObjectType.BEHANDLING && b.number === parseInt(searchParam)) return 1
          return prefixBiasedSort(searchParam, a.sortKey, b.sortKey)
        }

        const add: (items: TSearchItem[]) => void = async (items: TSearchItem[]) => {
          results = [...results, ...items].sort(compareFn)
          searchResult = results
        }

        if (type === 'all') {
          add(
            searchCodelist(
              searchParam,
              EListName.PURPOSE,
              'Behandlingsaktivitet',
              searchResultColor.purposeBackground,
              codelistUtils
            )
          )
          add(
            await getAvdelingSearchItem(
              searchParam,
              EListName.DEPARTMENT,
              'Avdeling',
              searchResultColor.departmentBackground
            )
          )
          add(
            searchCodelist(
              searchParam,
              EListName.SUB_DEPARTMENT,
              'Linja',
              searchResultColor.subDepartmentBackground,
              codelistUtils
            )
          )
          add(
            searchCodelist(
              searchParam,
              EListName.THIRD_PARTY,
              'Ekstern part',
              searchResultColor.thirdPartyBackground,
              codelistUtils
            )
          )
          add(
            searchCodelist(
              searchParam,
              EListName.SYSTEM,
              'System',
              searchResultColor.systemBackground,
              codelistUtils
            )
          )
          add(
            searchCodelist(
              searchParam,
              EListName.NATIONAL_LAW,
              'Nasjonal lov',
              searchResultColor.nationalLawBackground,
              codelistUtils
            )
          )
          add(
            searchCodelist(
              searchParam,
              EListName.GDPR_ARTICLE,
              'GDPR artikkel',
              searchResultColor.gdprBackground,
              codelistUtils
            )
          )
        }

        if (type === 'all' || type === 'informationType') {
          searches.push(
            (async () => {
              const infoTypesRes = await searchInformationType(searchParam)
              add(
                infoTypesRes.content.map((it) => ({
                  id: it.id,
                  sortKey: it.name,
                  typeName: 'Opplysningstype',
                  tagColor: searchResultColor.informationTypeBackground,
                  label: it.name,
                  type: EObjectType.INFORMATION_TYPE,
                }))
              )
            })()
          )
        }

        if (type === 'all' || type === 'process') {
          searches.push(
            (async () => {
              const resBehandling: IPageResponse<IBehandling> = await searchBehandling(searchParam)

              add(
                resBehandling.content.map((content: IBehandling) => {
                  const purposes: string = content.behandlingsaktivitet
                    .map((purpose: ICode) => codelistUtils.getShortnameForCode(purpose))
                    .join(', ')

                  return {
                    id: content.id,
                    sortKey: `${content.navn} ${purposes}`,
                    typeName: 'Behandling',
                    tagColor: searchResultColor.processBackground,
                    label: `B${content.behandlingsnummer} ${purposes}: ${content.navn}`,
                    type: EObjectType.BEHANDLING,
                    number: content.behandlingsnummer,
                  }
                })
              )
            })()
          )
        }

        if (type === 'all' || type === 'dpprocess') {
          searches.push(
            (async () => {
              const resBehandling: IPageResponse<IDpProcess> = await searchDpProcess(searchParam)

              add(
                resBehandling.content.map((content) => {
                  return {
                    id: content.id,
                    sortKey: content.name,
                    typeName: 'Nav som databehandler',
                    tagColor: searchResultColor.dpProcessBackground,
                    label: content.name,
                    type: EObjectType.DP_PROCESS,
                  }
                })
              )
            })()
          )
        }

        if (type === 'all' || type === 'team') {
          searches.push(
            (async () => {
              const resTeams = await searchTeam(searchParam)
              add(
                resTeams.content.map((content) => ({
                  id: content.id,
                  sortKey: content.name,
                  typeName: 'Team',
                  tagColor: searchResultColor.teamBackground,
                  label: content.name,
                  type: 'team',
                }))
              )
            })()
          )
        }

        if (type === 'all' || type === 'seksjon') {
          searches.push(
            (async () => {
              const seksjoner = await getSeksjonSearchItem(
                searchParam,
                'seksjon',
                'Seksjon',
                searchResultColor.productAreaBackground
              )
              add(seksjoner)
            })()
          )
        }

        if (type === 'all' || type === 'document') {
          searches.push(
            (async () => {
              const resDocs: IPageResponse<IDocument> = await searchDocuments(searchParam)
              add(
                resDocs.content.map((content) => ({
                  id: content.id,
                  sortKey: content.name,
                  typeName: 'Dokument',
                  tagColor: searchResultColor.documentBackground,
                  label: content.name,
                  type: EObjectType.DOCUMENT,
                }))
              )
            })()
          )
        }

        await Promise.all(searches)
        return searchResult
      }
    }
    return []
  }

  return (
    <div className='w-full min-w-0'>
      <div className='flex items-center w-full max-w-182.5 min-w-0'>
        <AsyncSelect
          className='w-full'
          aria-label='Søk'
          placeholder='Søk'
          loadOptions={useMainSearchOption}
          components={{ Option, DropdownIndicator }}
          noOptionsMessage={({ inputValue }) => noOptionMessage(inputValue)}
          tabSelectsValue={false}
          controlShouldRenderValue={false}
          loadingMessage={() => 'Søker...'}
          isClearable={false}
          styles={mainSearchSelectOverrides}
          onInputChange={(inputValue: string) => inputValue.replace(/%20/g, ' ').trimStart()}
          onChange={(value: any) => {
            const item = value as TSearchItem
            ;(async () => {
              if (item) {
                navigate(urlForObject(item.type, item.id))
              }
            })()
          }}
        />
        <div className='relative ml-2 flex items-center'>
          <Button
            onClick={() => setFilter(!filter)}
            icon={
              <span className='flex items-center leading-none'>
                <FilterIcon aria-hidden className='block text-[#D9DBE0]' />
              </span>
            }
            size='xsmall'
            kind={filter ? 'primary-neutral' : 'tertiary-neutral'}
            ariaLabel='Filter'
          />
          {filter && <SelectType type={type} setType={setType} />}
        </div>
      </div>
    </div>
  )
}

export default MainSearch
