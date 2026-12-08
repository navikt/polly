'use client'

import { BodyLong, Heading, Select } from '@navikt/ds-react'
import { useSearchParams } from 'next/navigation'
import queryString from 'query-string'
import { ChangeEvent, useContext, useEffect, useState } from 'react'
import { getBehandlingerFor } from '@/api/BehandlingApi'
import { IBehandling, IPageResponse } from '@/constants'
import { EListName, ICode } from '@/constants/codelistConstant'
import { CodelistContext } from '@/provider/kodeverkProvider'
import { useLocation, useNavigate } from '@/util/router'
import { SimpleBehandlingTable } from '../Behandling/SimpleBehandlingTable'

export const LegalPage = () => {
  const [behandlinger, setBehandlinger] = useState<IBehandling[]>([])
  const searchParams = useSearchParams()
  const gdprArticle = searchParams.get('gdprArticle') || undefined
  const nationalLaw = searchParams.get('nationalLaw') || undefined
  const navigate = useNavigate()
  const location = useLocation()

  const { utils: codelistUtils } = useContext(CodelistContext)

  useEffect(() => {
    ;(async () => {
      if (!gdprArticle && !nationalLaw) {
        return setBehandlinger([])
      }
      getBehandlingerFor({ gdprArticle, nationalLaw }).then((result: IPageResponse<IBehandling>) =>
        setBehandlinger(result.content)
      )
    })()
  }, [gdprArticle, nationalLaw])

  const gdprOptions = codelistUtils.getCodes(EListName.GDPR_ARTICLE)
  const lawOptions = codelistUtils.getCodes(EListName.NATIONAL_LAW)

  return (
    <div>
      <Heading size='large'>Søk behandlingsgrunnlag</Heading>
      <BodyLong size='large'>Velg GDPR artikkel og/eller nasjonal lov</BodyLong>
      <div className='flex mt-3'>
        <div className='w-[40%] mt-3'>
          <Select
            label='GDPR artikkel'
            value={gdprArticle ?? ''}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              navigate(
                location.pathname +
                  '?' +
                  queryString.stringify(
                    { gdprArticle: event.target.value, nationalLaw },
                    { skipNull: true }
                  )
              )
            }
          >
            <option value=''>Velg</option>
            {gdprOptions.map((option: ICode) => (
              <option key={option.code} value={option.code}>
                {option.shortName || option.code}
              </option>
            ))}
          </Select>
        </div>
        <div className='w-[40%] mt-3 ml-2.5'>
          <Select
            label='Nasjonal lov'
            value={nationalLaw ?? ''}
            onChange={(event: ChangeEvent<HTMLSelectElement>) =>
              navigate(
                location.pathname +
                  '?' +
                  queryString.stringify(
                    { gdprArticle, nationalLaw: event.target.value },
                    { skipNull: true }
                  )
              )
            }
          >
            <option value=''>Velg</option>
            {lawOptions.map((option: ICode) => (
              <option key={option.code} value={option.code}>
                {option.shortName || option.code}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {behandlinger && <BehandlingTable processes={behandlinger} />}
    </div>
  )
}

const BehandlingTable = (props: { processes: IBehandling[] }) => (
  <div className='flex flex-col mt-3'>
    <Heading size='medium'> Behandlinger ({props.processes.length})</Heading>
    <SimpleBehandlingTable
      title={'Behandlinger' + ' (' + props.processes.length + ')'}
      behandlinger={props.processes}
    />
  </div>
)
