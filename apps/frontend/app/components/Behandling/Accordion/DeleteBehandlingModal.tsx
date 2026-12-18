'use client'

import { BodyShort, Button, Heading, Link, List, Modal } from '@navikt/ds-react'
import { useContext } from 'react'
import { IUserContext, UserContext } from '@/provider/userProvider'
import { IBehandling, IUtlevering } from '../../../constants'

interface IDeleteBehandlingProps {
  onClose: () => void
  isOpen: boolean
  behandling: IBehandling
  submitDeleteBehandling: (behandling: IBehandling) => Promise<boolean>
  errorBehandlingModal: string
  disclosures: IUtlevering[] // TODO: utleveringer
}

export const DeleteBehandlingModal = (props: IDeleteBehandlingProps) => {
  const { behandling, onClose, isOpen, submitDeleteBehandling, errorBehandlingModal, disclosures } =
    props
  const user: IUserContext = useContext(UserContext)

  return (
    <Modal header={{ heading: 'Bekreft sletting' }} onClose={onClose} open={isOpen}>
      <Modal.Body>
        <BodyShort spacing>
          Er du sikker på at du vil slette behandlingen? Dersom behandlingen er opphørt skal
          gyldighetsperiode oppdateres.
        </BodyShort>

        {!user.isAdmin() && (
          <BodyShort>
            For å slette behandlingen, kontakt oss på{' '}
            <Link target='_blank' href='https://nav-it.slack.com/archives/CR1B19E6L'>
              slack
            </Link>
            .
          </BodyShort>
        )}

        {user.isAdmin() && (
          <div>
            {!behandling.policies.length && (
              <BodyShort spacing>Bekreft sletting av behandlingen {behandling.navn}</BodyShort>
            )}
            {(!!behandling.policies.length || !!disclosures.length) && (
              <List as='ul'>
                <Heading size='medium'>Disse koblingene må fjernes</Heading>
                {!!behandling.policies.length && (
                  <List.Item>{`Kan ikke slette behandlingen ${behandling.navn}, den inneholder fortsatt ${behandling.policies.length} opplysningstype(r)`}</List.Item>
                )}
                {!!disclosures.length && (
                  <List.Item>
                    Du kan ikke slette behandlinger med eksisterende utleveringer.
                  </List.Item>
                )}
              </List>
            )}
          </div>
        )}
      </Modal.Body>

      {user.isAdmin() && (
        <Modal.Footer>
          <div className='self-end'>
            {errorBehandlingModal && <BodyShort>{errorBehandlingModal}</BodyShort>}
          </div>
          <Button
            onClick={() => {
              submitDeleteBehandling(behandling).then(onClose)
            }}
            disabled={!!behandling.policies.length || !!disclosures.length}
          >
            Slett
          </Button>
          <Button variant='secondary' onClick={onClose}>
            Avbryt
          </Button>
        </Modal.Footer>
      )}
    </Modal>
  )
}
