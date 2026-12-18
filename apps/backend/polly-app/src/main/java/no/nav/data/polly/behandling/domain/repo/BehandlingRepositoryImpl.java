package no.nav.data.polly.behandling.domain.repo;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.context.annotation.Lazy;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.utils.StreamUtils;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingField;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingState;
import no.nav.data.polly.behandling.dto.StateDbRequest;

@Slf4j
@Repository
public class BehandlingRepositoryImpl implements BehandlingRepositoryCustom {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final BehandlingRepository behandlingRepository;

    public BehandlingRepositoryImpl(NamedParameterJdbcTemplate jdbcTemplate, @Lazy BehandlingRepository behandlingRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.behandlingRepository = behandlingRepository;
    }

    @Override
    public Optional<Behandling> findByNavnAndBehandlingsaktivitet(String navn, List<String> behandlingsaktivitet) {
        try {
            UUID resp = jdbcTemplate.queryForObject(
                    "select id from behandling where data #>'{behandlingsaktivitet}' ??& array [ :behandlingsaktivitet ] and jsonb_array_length(data #>'{behandlingsaktivitet}') = :behandlingsaktivitetLength and data ->> 'navn' = :navn",
                    new MapSqlParameterSource()
                            .addValue("behandlingsaktivitet", behandlingsaktivitet)
                            .addValue("behandlingsaktivitetLength", behandlingsaktivitet.size())
                            .addValue("navn", navn), UUID.class);
            return behandlingRepository.findById(resp);
        } catch (DataAccessException e) {
            log.trace("no behandling for navn and behandlingsaktivitet", e);
            return Optional.empty();
        }
    }

    @Override
    public List<Behandling> findByBehandlingsaktivitet(String behandlingsaktivitet) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{behandlingsaktivitet}' ?? :behandlingsaktivitet",
                new MapSqlParameterSource().addValue("behandlingsaktivitet", behandlingsaktivitet));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByDatabehandler(UUID databehandler) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{databehandling,databehandlere}' ?? :databehandler::text",
                new MapSqlParameterSource().addValue("databehandler", databehandler));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByGDPRArticle(String gdpr) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{behandlingsgrunnlag}' @> :gdpr::jsonb",
                new MapSqlParameterSource().addValue("gdpr", String.format("[{\"gdpr\": \"%s\"}]", gdpr)));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByNationalLaw(String nationalLaw) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{behandlingsgrunnlag}' @> :nationalLaw::jsonb",
                new MapSqlParameterSource().addValue("nationalLaw", String.format("[{\"nationalLaw\": \"%s\"}]", nationalLaw)));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findBySystem(String system) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{organisering,system}' ?? :system",
                new MapSqlParameterSource().addValue("system", system));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByLinja(String linja) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{organisering,linja}' ?? :linja",
                new MapSqlParameterSource().addValue("linja", linja));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByTeam(String team) {
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{organisering,team}' ?? :team",
                new MapSqlParameterSource().addValue("team", team));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByTeams(List<String> team) {
        if (team.isEmpty()) {
            return List.of();
        }
        var resp = jdbcTemplate.queryForList("select id from behandling where data #>'{organisering,team}' ??| array[ :team ]",
                new MapSqlParameterSource().addValue("team", team));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findBySeksjoner(List<String> seksjoner) {
        if (seksjoner.isEmpty()) {
            return List.of();
        }
        var resp = jdbcTemplate.queryForList(
                "SELECT id FROM behandling " +
                        "WHERE jsonb_typeof(data #>'{organisering,seksjoner}') = 'array' " +
                        "AND EXISTS (" +
                        "  SELECT 1 FROM jsonb_array_elements(data #>'{organisering,seksjoner}') AS seksjonList " +
                        "  WHERE seksjonList->>'nomSeksjonId' IN (:seksjoner)" +
                        ")",
                new MapSqlParameterSource().addValue("seksjoner", seksjoner)
        );

        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findByDocumentId(UUID documentId) {
        var resp = jdbcTemplate.queryForList("select distinct(process_id) from policy where data #>'{documentIds}' ?? :documentId", // TODO: process_id → behandling_id
                new MapSqlParameterSource().addValue("documentId", documentId.toString()));
        return getBehandlinger(resp);
    }

    @Override
    public List<Behandling> findForState(StateDbRequest stateDbRequest) {
        List<Map<String, Object>> resp = queryForState(stateDbRequest);
        return getBehandlinger(resp);
    }

    private List<Map<String, Object>> queryForState(StateDbRequest stateDbRequest) {
        // TODO: processId → behandlingId
        var alertQuery = """
                     id in ( 
                     select cast(data ->> 'processId' as uuid) 
                     from generic_storage 
                     where type = 'ALERT_EVENT' 
                       and data ->> 'type' = '%s' 
                 )
                """;
        String query;
        if (stateDbRequest.getBehandlingField().alertEvent) {
            query = alertQuery.formatted(stateDbRequest.getBehandlingField());
        } else {
            query = stateQuery(stateDbRequest.getBehandlingField(), stateDbRequest.getBehandlingState());
        }

        var sql = "select distinct(id) from behandling where " + query;

        Map<String, Object> params = new HashMap<>();
        if (stateDbRequest.getNomAvdelingId() != null) {
            sql += " and data #>> '{organisering,nomAvdelingId}' = :nomAvdelingId";
            params.put("nomAvdelingId", stateDbRequest.getNomAvdelingId());
        }
        if (stateDbRequest.getSeksjonId() != null) {
            sql += " and data #> '{organisering,seksjoner}' @> cast(:seksjonFilter as jsonb)";
            params.put("seksjonFilter", "[{\"nomSeksjonId\":\"" + stateDbRequest.getSeksjonId() + "\"}]");
        }
        if (stateDbRequest.getTeamIds() != null) {
            sql += " and data #> '{organisering,team}' ??| array[ :team ]";
            params.put("team", stateDbRequest.getTeamIds());
        }
        if (stateDbRequest.getStatus() != null) {
            sql += " and data ->> 'status' = :status";
            params.put("status", stateDbRequest.getStatus().name());
        }
        return jdbcTemplate.queryForList(sql, params);
    }

    private String stateQuery(BehandlingField behandlingField, BehandlingState behandlingState) {
        if (behandlingField == BehandlingField.FELLES_BEHANDLINGSANSVARLIG) {
            String query = " data #> '{fellesBehandlingsansvarlig}' ";
            return behandlingState == BehandlingState.YES ? query + "->> 0 is not null " : query + "->> 0 is null ";
        }

        var loc = switch (behandlingField) {
            case PVK -> " data #> '{pvk,behovForPvk}' %s ";
            case BENYTTES_PROFILERING -> " data #> '{benyttesProfilering}' %s ";
            case BENYTTES_KI -> " data #> '{kiBruk,benyttesKi}' %s ";
            case HELAUTOMATISK_BEHANDLING -> " data #> '{helautomatiskBehandling}' %s ";
            case LAGRINGSBEHOV -> " data #> '{lagringsbehov,omfattesAvLagringsVedtak}' %s ";
            case BENYTTES_DATABEHANDLER -> " data #> '{databehandling,benyttesDatabehandler}' %s ";

            // UNKNOWN counts empty, YES/NO doesnt make sense and will always return false
            // Covered by the lagringsvedtak, but no lagringstid (months) registered
            case LAGRINGSBEHOV_LAGRINGSTID_MISSING -> {
                behandlingState = BehandlingState.UNKNOWN;
                yield " data #> '{lagringsbehov,omfattesAvLagringsVedtak}' = 'true'::jsonb and coalesce((data #>> '{lagringsbehov,lagringstidMnd}')::int, 0) = 0 ";
            }
            case PVK_REFERANSE_MISSING -> {
                behandlingState = BehandlingState.UNKNOWN;
                yield " data #> '{pvk,behovForPvk}' = 'true'::jsonb and data #> '{pvk,referanseTilPvk}' %s ";
            }
            default -> throw new IllegalArgumentException("invalid field for stateQuery " + behandlingField);
        };

        var equate = switch (behandlingState) {
            case YES -> " = 'true'::jsonb";
            case NO -> " = 'false'::jsonb";
            // '->> 0' forces jsonb null to sql null, also helps on array length lookups
            case UNKNOWN -> " ->> 0 is null ";
        };
        return "(" + loc.formatted(equate) + ")";
    }

    private List<Behandling> getBehandlinger(List<Map<String, Object>> resp) {
        return behandlingRepository.findAllById(StreamUtils.convert(resp, i -> (UUID) i.values().iterator().next()));
    }
}
