'use client'

import { ChevronDownIcon, ChevronRightIcon } from '@navikt/aksel-icons'
import { Heading, Tag } from '@navikt/ds-react'
import { Ref, useEffect, useState } from 'react'
import { EListName, ICode } from '@/constants/codelistConstant'
import { ICodelistProps } from '@/provider/kodeverkProvider'
import { checkForAvvik } from '@/util/behandlingUtils'
import { theme } from '@/util/theme'
import { EBehandlingsNivaa, IBehandling, IBehandlingShort } from '../../../constants'

type TAccordionTitleProps = {
  codelistUtils: ICodelistProps
  behandling: IBehandlingShort
  expanded: boolean
  forwardRef?: Ref<any>
  noChevron?: boolean
  forUnderordnetBehandlinger: boolean
  overordnetBehandling?: IBehandling
}

const AccordionTitle = (props: TAccordionTitleProps) => {
  const {
    behandling,
    expanded,
    forwardRef,
    codelistUtils,
    noChevron,
    forUnderordnetBehandlinger,
    overordnetBehandling,
  } = props
  const [isAvvik, setIsAvvik] = useState<boolean>()
  const today: string = new Date().toISOString().split('T')[0]

  const isActive: boolean = today < behandling.gyldigTil

  useEffect(() => {
    ;(async () => {
      if (forUnderordnetBehandlinger && overordnetBehandling) {
        await checkForAvvik(overordnetBehandling, behandling).then(setIsAvvik)
      }
    })()
  }, [forUnderordnetBehandlinger, overordnetBehandling])

  return (
    <div ref={forwardRef}>
      <Heading
        className='text-(--a-text-default)'
        style={{ color: theme.colors.primary }}
        level='3'
        size='xsmall'
      >
        {!noChevron && expanded && <ChevronDownIcon aria-hidden className='block' />}
        {!noChevron && !expanded && <ChevronRightIcon aria-hidden className='block' />}
        <span> </span>
        <Tag variant={isActive ? 'success' : 'warning'}>
          {isActive ? (
            <span className='inline-grid place-items-center'>
              <span className='invisible col-start-1 row-start-1'>Utgått</span>
              <span className='col-start-1 row-start-1'>Aktiv</span>
            </span>
          ) : (
            'Utgått'
          )}
        </Tag>
        <span className='ml-2'>
          {behandling.behandlingsaktivitet
            .map((purpose: ICode) => codelistUtils.getShortname(EListName.PURPOSE, purpose.code))
            .join(', ')}
          :{' '}
        </span>
        <span>{behandling.navn}</span>
        {behandling.behandlingsNivaa === EBehandlingsNivaa.OVERORDNET && (
          <Tag className='ml-3' variant='outline' data-color='danger'>
            Overordnet behandling
          </Tag>
        )}
        {behandling.behandlingsNivaa === EBehandlingsNivaa.UNDERORDNET && (
          <Tag className='ml-3' variant='outline' data-color='brand-beige'>
            Underordnet behandling
          </Tag>
        )}

        {isAvvik && (
          <Tag className='ml-3' variant='outline' data-color='meta-purple'>
            Endringer fra overordnet
          </Tag>
        )}
      </Heading>
    </div>
  )
}

export default AccordionTitle
