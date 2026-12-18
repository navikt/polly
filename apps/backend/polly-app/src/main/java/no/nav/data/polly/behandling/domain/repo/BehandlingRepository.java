package no.nav.data.polly.behandling.domain.repo;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import no.nav.data.common.storage.domain.LastModified;
import no.nav.data.polly.behandling.domain.Behandling;

@Repository
public interface BehandlingRepository extends JpaRepository<Behandling, UUID>, BehandlingRepositoryCustom {

    @Query(value = "select * from behandling where data #>> '{organisering,nomAvdelingId}' = ?1 or (?1 = '' and (data #>> '{organisering,nomAvdelingId}' is null ))", nativeQuery = true)
    List<Behandling> findByAvdeling(String avdeling);

    @Query(value = "select cast(id as text) from behandling where data #>> '{organisering,nomAvdelingId}' = ?1", nativeQuery = true)
    List<UUID> findIdByAvdeling(String avdeling);

    @Query(value = "select * from behandling where data ->> 'fellesBehandlingsansvarlig' = ?1", nativeQuery = true)
    List<Behandling> findByFellesBehandlingsansvarlig(String thirdParty);

    @Query(value = "select * from behandling where data -> 'behandlingsnummer' = to_jsonb(?1)", nativeQuery = true)
    Optional<Behandling> findByBehandlingsnummer(Integer behandlingsnummer);

    @Query(value = "select * from behandling where data ->> 'behandlingsnummer' like %?1%", nativeQuery = true)
    Optional<List<Behandling>> searchByBehandlingsnummer(String behandlingsnummer);

    @Query(value = "select * from behandling where data ->> 'navn' ilike %?1%", nativeQuery = true)
    List<Behandling> findByNavnContaining(String navn);

    @Query(value = """
            select cast(id as text) as id, 
             data->>'navn' as navn, data->>'behandlingsnummer' as behandlingsnummer, data->>'behandlingsaktivitet' as behandlingsaktivitetJsonArray,
             data->>'organisering' as organiseringJson
             from behandling where id in ?1
            """, nativeQuery = true)
    List<BehandlingVeryShort> findSummaryById(List<UUID> uuids);

    // Count

    @Query(value = "select jsonb_array_elements(data -> 'behandlingsaktivitet') ->> 0 as code, count(b) as count from behandling b group by code", nativeQuery = true)
    List<BehandlingCount> countBehandlingsaktivitet();

    @Query(value = "select data #>> '{organisering,nomAvdelingId}' as code, count(1) as count from behandling group by code", nativeQuery = true)
    List<BehandlingCount> countAvdeling();

    @Query(value = "select jsonb_array_elements(data #> '{organisering,linja}') ->> 0 as code, count(1) as count from behandling group by code", nativeQuery = true)
    List<BehandlingCount> countLinja();

    @Query(value = "select jsonb_array_elements(data #> '{organisering,team}') ->> 0  as code, count(1) as count from behandling group by code", nativeQuery = true)
    List<BehandlingCount> countTeam();

    // other...

    @Query(value = "select nextval('behandlingsnummer')", nativeQuery = true)
    int nextBehandlingsnummer();

    @Query("select id from Behandling")
    List<UUID> findAllIds();

    @Query(value = "select cast(id as text) as id, last_modified_by as lastModifiedBy from behandling where id in ?1", nativeQuery = true)
    List<LastModified> getLastModifiedBy(List<UUID> ids);

    @Query(value = "select * from behandling order by data -> 'behandlingsnummer' desc",
            countQuery = "select count(1) from behandling", nativeQuery = true)
    Page<Behandling> findAllSortedByBehandlingsnummer(Pageable pageable);

}
