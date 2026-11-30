'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getDpProcessByProductTeam } from '@/api/DpProcessApi'
import { getInformationTypesBy } from '@/api/InfoTypeApi'
import { getUtleveringByTeam } from '@/api/UtleveringApi'
import { IDpProcess, IUtlevering } from '@/constants'
import ProcessUtleveringTabs from '../Dashboard/ProcessUtleveringTabs'
import { InfoTypeTable } from '../InformationType/InfoTypeTableSimple'
import { PageHeader } from '../common/PageHeader'
import { ESection } from './ProcessPage'

export const TeamPage = () => {
  const { teamId } = useParams<{ teamId: string }>()
  const [utleveringData, setUtleveringData] = useState<IUtlevering[]>([])
  const [dpProcessData, setDpProcessData] = useState<IDpProcess[]>([])

  useEffect(() => {
    if (teamId) {
      ;(async () => {
        const utleveringResponse = await getUtleveringByTeam(teamId)
        if (utleveringResponse) setUtleveringData(utleveringResponse.content)
        const dpProcessResponse = await getDpProcessByProductTeam(teamId)
        if (dpProcessResponse) setDpProcessData(dpProcessResponse.content)
      })()
    }
  }, [teamId])

  return (
    <>
      {teamId && (
        <>
          <PageHeader section={ESection.team} code={teamId} />

          <ProcessUtleveringTabs
            utleveringData={utleveringData}
            setUtleveringData={setUtleveringData}
            dpProcessData={dpProcessData}
            section={ESection.team}
            code={teamId}
            isEditable={false}
            thirdTabTitle='Opplysningstyper'
            thirdTabContent={
              <InfoTypeTable
                title='Opplysningstyper'
                getInfoTypes={async () =>
                  (await getInformationTypesBy({ productTeam: teamId })).content
                }
              />
            }
          />
        </>
      )}
    </>
  )
}
