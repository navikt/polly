'use client'

import { PlusCircleIcon } from '@navikt/aksel-icons'
import { Button, Heading, Label, Loader, Search, Table, ToggleGroup } from '@navikt/ds-react'
import { useSearchParams } from 'next/navigation'
import { useContext, useEffect, useMemo, useState } from 'react'
import { searchAaregAvtale } from '@/api/AaregAvtaleApi'
import { getAll } from '@/api/GetAllApi'
import { IUtleveringSummary, createUtlevering, getUtleveringSummaries } from '@/api/UtleveringApi'
import { EObjectType, IAaregAvtale, IUtlevering, IUtleveringFormValues } from '@/constants'
import { EListName } from '@/constants/codelistConstant'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { useDebouncedState, useTable } from '@/util/hooks'
import { useNavigate } from '@/util/router'
import { theme } from '@/util/theme'
import AaregAvtaleTable from '../AaregAvtale/AaregAvtaleTable'
import ModalThirdParty from '../ThirdParty/ModalThirdPartyForm'
import { ObjectLink } from '../common/RouteLink'
import { Cell, HeadCell, Row } from '../common/Table'

enum EFilterType {
  legalbases = 'legalbases', // TODO: behandlingsgrunnlag
  emptylegalbases = 'emptylegalbases', // TODO: ingenBehandlingsgrunnlag
}

export const UtleveringListPage = () => {
  const user: IUserContext = useContext(UserContext)

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newUtlevering, setNewUtlevering] = useState<IUtlevering>()
  const [error, setError] = useState<string>()
  const [utleveringer, setUtleveringer] = useState<IUtleveringSummary[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useDebouncedState('', 200)

  const filteredUtleveringer = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return utleveringer

    return utleveringer.filter((d) => {
      const nameMatch = d.navn?.toLowerCase().includes(q)
      const mottakerMatch = d.mottaker?.shortName?.toLowerCase().includes(q)
      return !!nameMatch || !!mottakerMatch
    })
  }, [utleveringer, search])

  const [table, sortColumn] = useTable<IUtleveringSummary, keyof IUtleveringSummary>(
    filteredUtleveringer,
    {
      sorting: {
        navn: (a, b) => a.navn.localeCompare(b.navn),
        behandlingsgrunnlagAntall: (a, b) =>
          a.behandlingsgrunnlagAntall - b.behandlingsgrunnlagAntall,
        mottaker: (a, b) => a.mottaker.shortName.localeCompare(b.mottaker.shortName),
        behandlinger: (a, b) => a.behandlinger.length - b.behandlinger.length,
      },
      initialSortColumn: 'navn',
    }
  )
  const [aaregAvtaler, setAaregAvtaler] = useState<IAaregAvtale[]>([])
  const [showAaregAvtaleTable, setShowAaregAvtaleTable] = useState<boolean>(false)
  const [isAaregAvtaleLoading, setAaregAvtaleLoading] = useState<boolean>(false)
  const filter = (useSearchParams().get('filter') as EFilterType) || undefined
  const navigate = useNavigate()

  const initialFormValues: IUtleveringFormValues = {
    navn: '',
    mottaker: '',
    formal: '',
    ytterligereBeskrivelse: '',
    document: undefined,
    legalBases: [],
    legalBasesOpen: false,
    gyldigFra: undefined,
    gyldigTil: undefined,
    processes: [],
    utenforEuEos: {
      utleveresPersonopplysningerUtenforEuEos: false,
      land: [],
      trygdeavtalereferanse: '',
      trygdeomrade: '',
    },
    behandlingIder: [],
    p360Saksnummer: '',
    unntakTaushetspliktVurdert: undefined,
    unntakTaushetspliktBeskrivelse: undefined,
  }

  useEffect(() => {
    ;(async () => {
      const all = await getAll(getUtleveringSummaries)()
      if (filter === EFilterType.emptylegalbases)
        setUtleveringer(all.filter((d) => !d.behandlingsgrunnlagAntall))
      else if (filter === EFilterType.legalbases)
        setUtleveringer(all.filter((d) => !!d.behandlingsgrunnlagAntall))
      else setUtleveringer(all)
    })()
  }, [filter, newUtlevering])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (!showAaregAvtaleTable) {
        setAaregAvtaleLoading(false)
        return
      }

      try {
        setAaregAvtaleLoading(true)
        const res = await searchAaregAvtale('avt')
        if (!cancelled) setAaregAvtaler(res.content)
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Kunne ikke hente Aa-reg avtaler')
      } finally {
        if (!cancelled) setAaregAvtaleLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [showAaregAvtaleTable])

  const handleCreateUtlevering = async (utlevering: IUtleveringFormValues) => {
    try {
      setNewUtlevering(await createUtlevering(utlevering))
      setShowCreateModal(false)
    } catch (error: any) {
      setShowCreateModal(true)
      setError(error.message)
    }
  }

  return (
    <>
      <div className='flex justify-between items-center'>
        <Heading level='1' size='large'>
          Utleveringer
        </Heading>
        <div>
          <Label style={{ marginBottom: theme.sizing.scale200, display: 'block' }}>
            Filter behandlingsgrunnlag
          </Label>
          <ToggleGroup
            size='small'
            value={!filter ? 'all' : filter}
            onChange={(value) => {
              if (!value) return
              if (value === 'all') {
                navigate('/utlevering?', { replace: true })
              } else if (value === EFilterType.legalbases) {
                navigate('/utlevering?filter=legalbases', { replace: true }) // TODO: behandlingsgrunnlag
              } else {
                navigate('/utlevering?filter=emptylegalbases', { replace: true }) // TODO: ingenBehandlingsgrunnlag
              }
            }}
          >
            <ToggleGroup.Item value='all'>Alle</ToggleGroup.Item>
            <ToggleGroup.Item value={EFilterType.legalbases}>Utfylt</ToggleGroup.Item>
            <ToggleGroup.Item value={EFilterType.emptylegalbases}>Ufullstendig</ToggleGroup.Item>
          </ToggleGroup>
        </div>
      </div>
      <div className='flex w-full mb-3'>
        <div className='flex flex-1 items-center gap-2 flex-nowrap min-w-0'>
          <Search
            className='flex-1 min-w-0'
            label='Søk etter utleveringer'
            hideLabel
            size='small'
            variant='simple'
            placeholder='Søk på navn eller mottaker'
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setSearch(value)
            }}
          />
          <Button
            className='shrink-0'
            size='small'
            variant='secondary'
            loading={isAaregAvtaleLoading}
            onClick={() => {
              if (isAaregAvtaleLoading) return
              setShowAaregAvtaleTable(!showAaregAvtaleTable)
            }}
          >
            {showAaregAvtaleTable
              ? 'Skjul utleveringer fra Aa-registeret'
              : 'Vis utleveringer fra Aa-registeret'}
          </Button>
        </div>
        <div className='flex flex-1 justify-end mt-2'>
          {user.canWrite() && (
            <Button
              size='small'
              variant='tertiary'
              icon={<PlusCircleIcon aria-hidden />}
              onClick={() => setShowCreateModal(true)}
            >
              Opprett ny utlevering
            </Button>
          )}
        </div>
      </div>
      {!showAaregAvtaleTable && (
        <Table>
          <Table.Header>
            <Table.Row>
              <HeadCell title='Navn på utlevering' column='navn' tableState={[table, sortColumn]} />
              <HeadCell
                title='Mottaker (ekstern part)'
                column='mottaker'
                tableState={[table, sortColumn]}
              />
              <HeadCell
                title='Relaterte behandlinger'
                column='behandlinger'
                tableState={[table, sortColumn]}
              />
              <HeadCell
                title='Behandlingsgrunnlag for hele behandlingen'
                column='behandlingsgrunnlagAntall'
                tableState={[table, sortColumn]}
                $style={{ textAlign: 'center' }}
              />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {table.data.map((data) => (
              <Row key={data.id}>
                <Cell>
                  <ObjectLink id={data.id} type={EObjectType.UTLEVERING}>
                    {data.navn}
                  </ObjectLink>
                </Cell>
                <Cell>
                  <ObjectLink id={data.mottaker.code} type={EListName.THIRD_PARTY}>
                    {data.mottaker.shortName}
                  </ObjectLink>
                </Cell>
                <Cell>
                  <ul className='flex flex-col pl-4 list-disc'>
                    {data.behandlinger.map((behandling) => (
                      <li key={behandling.id} className='mr-2.5'>
                        <ObjectLink id={behandling.id} type={EObjectType.BEHANDLING}>
                          B{behandling.behandlingsnummer}{' '}
                          {behandling.behandlingsaktivitet
                            .map((purpose) => purpose.shortName)
                            .join(', ')}
                          : {behandling.navn}
                        </ObjectLink>
                      </li>
                    ))}
                  </ul>
                </Cell>
                <Cell $style={{ textAlign: 'center' }}>
                  {data.behandlingsgrunnlagAntall ? 'Ja' : 'Nei'}
                </Cell>
              </Row>
            ))}
          </Table.Body>
        </Table>
      )}
      {showAaregAvtaleTable && (
        <div className='mt-3'>
          {isAaregAvtaleLoading ? (
            <div className='flex w-full justify-center'>
              <Loader size='3xlarge' />
            </div>
          ) : (
            <AaregAvtaleTable aaregAvtaler={aaregAvtaler} />
          )}
        </div>
      )}
      <ModalThirdParty
        title='Opprett utlevering til ekstern part'
        isOpen={showCreateModal}
        initialValues={initialFormValues}
        submit={handleCreateUtlevering}
        onClose={() => {
          setShowCreateModal(false)
          setError(undefined)
        }}
        errorOnCreate={error}
        disableMottakerField={false}
      />
    </>
  )
}
