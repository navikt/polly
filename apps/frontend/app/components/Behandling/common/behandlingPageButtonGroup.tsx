'use client'

import { PlusIcon } from '@navikt/aksel-icons'
import { Label, Select } from '@navikt/ds-react'
import { useParams } from 'next/navigation'
import { ChangeEvent, FunctionComponent, SetStateAction, useContext } from 'react'
import Button from '@/components/common/Button/CustomButton'
import { ESection, TPathParams, listNameForSection } from '@/components/mainPages/BehandlingPage'
import { EBehandlingsStatus, IBehandling } from '@/constants'
import { UserContext } from '@/provider/userProvider'
import { genBehandlingPath, genUnderordnetBehandlingPath } from '@/util/behandlingUtils'
import { useNavigate } from '@/util/router'
import { theme } from '@/util/theme'
import ExportBehandlingModal from '../Export/ExportBehandlingModal'

type TProps = {
  isEditable: boolean
  exportHref: string
  setErrorBehandlingModal: (value: string) => void
  setCreateBehandlingModalKey: (value: SetStateAction<number>) => void
  setShowCreateBehandlingModal: (value: boolean) => void
  forUnderordnetBehandling: boolean
  filter?: EBehandlingsStatus
  behandling?: IBehandling
}

const BehandlingPageButtonGroup: FunctionComponent<TProps> = ({
  isEditable,
  exportHref,
  setErrorBehandlingModal,
  setCreateBehandlingModalKey,
  setShowCreateBehandlingModal,
  forUnderordnetBehandling,
  filter,
  behandling,
}) => {
  const params = useParams<TPathParams>()
  const { section, code } = params
  const navigate = useNavigate()
  const user = useContext(UserContext)

  const hasAccess = (): boolean => user.canWrite() || user.isAdmin()
  const listName = listNameForSection(section)

  const navCode = section === ESection.department && !code ? 'Ingen avdeling' : code

  return (
    <div className='flex flex-wrap items-center gap-2 w-full sm:w-auto'>
      <Label style={{ color: theme.colors.primary, marginRight: '1rem' }}>Filter</Label>

      <div className='w-full sm:w-72 min-w-0'>
        <Select
          label='Status filter'
          hideLabel
          value={filter ?? ''}
          onChange={(event: ChangeEvent<HTMLSelectElement>) => {
            let path = ''
            if (forUnderordnetBehandling && behandling) {
              path = genUnderordnetBehandlingPath(
                section,
                navCode,
                behandling,
                undefined,
                event.target.value as EBehandlingsStatus | undefined
              )
            } else {
              path = genBehandlingPath(
                section,
                navCode,
                behandling,
                event.target.value as EBehandlingsStatus | undefined
              )
            }
            navigate(path, { scroll: false })
          }}
        >
          <option value=''>Alle behandlinger</option>
          <option value={EBehandlingsStatus.UNDER_ARBEID}>Behandlinger under arbeid</option>
          <option value={EBehandlingsStatus.TRENGER_REVISJON}>Trenger revidering</option>
          <option value={EBehandlingsStatus.FERDIG}>Ferdig dokumenterte behandlinger</option>
        </Select>
      </div>

      <div className='flex flex-wrap gap-2 justify-start sm:justify-end w-full sm:w-auto'>
        {!forUnderordnetBehandling && (
          <ExportBehandlingModal
            listName={listName}
            code={code}
            marginRight={true}
            exportHref={exportHref}
          />
        )}
        {isEditable && hasAccess() && (
          <Button
            size='xsmall'
            kind='tertiary'
            icon={
              <span className='flex items-center leading-none'>
                <PlusIcon aria-hidden className='block' />
              </span>
            }
            onClick={() => {
              setErrorBehandlingModal('')
              setCreateBehandlingModalKey((k) => k + 1)
              setShowCreateBehandlingModal(true)
            }}
          >
            Opprett ny {forUnderordnetBehandling ? 'underordnet ' : ''}behandling
          </Button>
        )}
      </div>
    </div>
  )
}
export default BehandlingPageButtonGroup
