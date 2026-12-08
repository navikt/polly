import { Link, Tooltip } from '@navikt/ds-react'
import { KeyboardEvent } from 'react'
import { ICode } from '@/constants/codelistConstant'
import { IBehandling } from '../constants'

const isLink = (text: string): boolean => {
  const regex = /http[s]?:\/\/.*/gm
  if (!regex.test(text)) {
    return false
  }
  return true
}

export const shortenLinksInText = (text: string) => {
  return text.split(/\s+/).map((word: string, index: number) => {
    if (isLink(word)) {
      return (
        <span key={index}>
          <Tooltip content={word}>
            <Link href={word} target='_blank' rel='noopener noreferrer'>
              se ekstern lenke
            </Link>
          </Tooltip>
          &nbsp;
        </span>
      )
    } else {
      return <span key={index}>{word} </span>
    }
  })
}

export const mapBool = (b?: boolean) => (b === true ? true : b === false ? false : undefined)

export const disableEnter = (event: KeyboardEvent) => {
  if (event.key === 'Enter') event.preventDefault()
}

export const getIngenPvkArsakLabel = (id: string) => {
  if (id === 'INGEN_SAERLIGE_KATEGORI') {
    return 'Ingen særlige kategorier personopplysninger behandles'
  } else if (id === 'SMA_SKALA_BEHANDLING') {
    return 'Behandlingen skjer ikke i stor skala (få personopplysninger eller registrerte)'
  } else if (id === 'INGEN_SAMMENSTILLING_AV_DATASET') {
    return 'Ingen sammenstilling av datasett på tvers av formål'
  } else if (id === 'INGEN_NY_TEKNOLOGI') {
    return 'Ingen bruk av teknologi på nye måter eller ny teknologi'
  } else if (id === 'IKKE_PROFILERING_AUTOMATISERING') {
    return 'Ingen bruk av profilering eller automatisering'
  } else if (id === 'ANNET') {
    return 'Annet'
  }
  return ''
}

export const checkForAaregDispatcher = (behandling: IBehandling) => {
  return behandling.organisering.avsender.find(
    (disclosureDispatcher: ICode) => disclosureDispatcher.shortName === 'Aa-reg'
  )
}
