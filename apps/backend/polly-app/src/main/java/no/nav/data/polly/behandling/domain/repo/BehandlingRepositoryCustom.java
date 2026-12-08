package no.nav.data.polly.behandling.domain.repo;

import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.dto.StateDbRequest;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BehandlingRepositoryCustom {

    Optional<Behandling> findByNavnAndBehandlingsaktivitet(String navn, List<String> behandlingsaktivitet);

    List<Behandling> findByBehandlingsaktivitet(String behandlingsaktivitet);

    List<Behandling> findByDatabehandler(UUID databehandler);

    List<Behandling> findByGDPRArticle(String gdpr);

    List<Behandling> findByNationalLaw(String nationalLaw);

    List<Behandling> findBySystem(String system);

    List<Behandling> findByLinja(String linja);

    List<Behandling> findByTeam(String team);

    List<Behandling> findByTeams(List<String> team);

    List<Behandling> findBySeksjoner(List<String> seksjoner);

    List<Behandling> findByDocumentId(UUID documentId);

    List<Behandling> findForState(StateDbRequest stateDbRequest);

}
