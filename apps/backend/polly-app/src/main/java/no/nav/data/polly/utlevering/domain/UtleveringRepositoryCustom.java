package no.nav.data.polly.utlevering.domain;

import java.util.List;
import java.util.UUID;

public interface UtleveringRepositoryCustom {

    List<Utlevering> findByGDPRArticle(String category);

    List<Utlevering> findByNationalLaw(String source);

    List<Utlevering> findByMottaker(String mottaker);

    List<Utlevering> findByOpplysningstype(UUID informationTypeId);

    List<Utlevering> findByBehandling(UUID behandlingId);

    List<Utlevering> findByTeam(String team);
}
