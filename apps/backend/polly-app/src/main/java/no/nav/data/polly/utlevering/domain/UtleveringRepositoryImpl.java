package no.nav.data.polly.utlevering.domain;

import org.springframework.context.annotation.Lazy;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Repository
public class UtleveringRepositoryImpl implements UtleveringRepositoryCustom {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final UtleveringRepository utleveringRepository;

    public UtleveringRepositoryImpl(NamedParameterJdbcTemplate jdbcTemplate, @Lazy UtleveringRepository utleveringRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.utleveringRepository = utleveringRepository;
    }

    @Override
    public List<Utlevering> findByGDPRArticle(String gdpr) { // FIXME: Oversettes
        var resp = jdbcTemplate.queryForList("select id from utlevering where data #>'{behandlingsgrunnlag}' @> :gdpr::jsonb",
                new MapSqlParameterSource().addValue("gdpr", String.format("[{\"gdpr\": \"%s\"}]", gdpr)));
        return getUtleveringer(resp);
    }

    @Override
    public List<Utlevering> findByNationalLaw(String nationalLaw) { // FIXME: Oversettes
        var resp = jdbcTemplate.queryForList("select id from utlevering where data #>'{behandlingsgrunnlag}' @> :nationalLaw::jsonb",
                new MapSqlParameterSource().addValue("nationalLaw", String.format("[{\"nationalLaw\": \"%s\"}]", nationalLaw)));
        return getUtleveringer(resp);
    }

    @Override
    public List<Utlevering> findByMottaker(String mottaker) {
        var resp = jdbcTemplate.queryForList("select id from utlevering where data #>>'{mottaker}' = :mottaker ",
                new MapSqlParameterSource().addValue("mottaker", mottaker));
        return getUtleveringer(resp);
    }

    @Override
    public List<Utlevering> findByBehandling(UUID id) {
        var resp = jdbcTemplate.queryForList("select id from utlevering where data #>'{behandlingIder}' ?? :behandlingId ",
                new MapSqlParameterSource().addValue("behandlingId", id.toString()));
        return getUtleveringer(resp);
    }

    @Override
    public List<Utlevering> findByOpplysningstype(UUID informationTypeId) {
        var resp = jdbcTemplate.queryForList("""
                        select id from utlevering u 
                          where 
                            exists(select 1 from document d
                                where u.data ->> 'dokumentId' = d.document_id::text and  d.data #>'{informationTypes}' @> :informationTypeIdJson::jsonb)
                            or u.data #> '{opplysningstypIder}' ?? :informationTypeId
                                       """,
                new MapSqlParameterSource()
                        .addValue("informationTypeIdJson", String.format("[{\"informationTypeId\": \"%s\"}]", informationTypeId))
                        .addValue("informationTypeId", informationTypeId.toString()));
        return getUtleveringer(resp);
    }

    private List<Utlevering> getUtleveringer(List<Map<String, Object>> resp) {
        List<UUID> ids = resp.stream().map(i -> ((UUID) i.values().iterator().next())).collect(Collectors.toList());
        return utleveringRepository.findAllById(ids);
    }

    @Override
    public List<Utlevering> findByTeam(String team) {
        var resp = jdbcTemplate.queryForList("select id from utlevering where data #>'{team}' ?? :team",
                new MapSqlParameterSource().addValue("team", team));
        return getUtleveringer(resp);
    }
}
