package no.nav.data.polly.utlevering.domain;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface UtleveringRepository extends JpaRepository<Utlevering, UUID>, UtleveringRepositoryCustom {

    @Query(value = "select * from utlevering where data ->> 'dokumentId' = ?1", nativeQuery = true)
    List<Utlevering> findByDokumentId(String uuid);

    @Query(value = "select * from utlevering where data ->> 'navn' ilike %?1%", nativeQuery = true)
    List<Utlevering> findByNavnContaining(String navn);

    @Deprecated // FIXME: Fjern, erstatt med kall til findByNomAvdelingId
    @Query(value = "select * from utlevering where data ->> 'nomAvdelingId' = ?1", nativeQuery = true)
    List<Utlevering> getByNomAvdelingId(String nomAvdelingId);

    @Query(value = "select * from utlevering where jsonb_array_length(data -> 'behandlingsgrunnlag') = 0 ", nativeQuery = true)
    List<Utlevering> findByIngenBehandlingsgrunnlag();

    @Query(value = "select * from utlevering where data ->> 'nomAvdelingId' = ?1", nativeQuery = true)
    List<Utlevering> findByNomAvdelingId(String nomAvdelingId);
}
