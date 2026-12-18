package no.nav.data.polly.dashboard;

import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.LoadingCache;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import no.nav.data.common.storage.domain.GenericStorage;
import no.nav.data.integration.nom.NomGraphClient;
import no.nav.data.polly.alert.domain.AlertEvent;
import no.nav.data.polly.alert.domain.AlertRepository;
import no.nav.data.polly.dashboard.dto.DashResponse;
import no.nav.data.polly.dashboard.dto.DashResponse.Counter;
import no.nav.data.polly.dashboard.dto.DashResponse.DashCount;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingData;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.Databehandling;
import no.nav.data.polly.behandling.domain.sub.Pvk;
import no.nav.data.polly.behandling.domain.sub.Lagringsbehov;
import no.nav.data.polly.process.dpprocess.domain.DpProcess;
import no.nav.data.polly.process.dpprocess.domain.repo.DpProcessRepository;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingsStatusFilter;
import no.nav.data.polly.teams.TeamService;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import org.apache.commons.lang3.StringUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import static java.util.Objects.requireNonNull;
import static no.nav.data.common.jpa.RepoUtil.doPaged;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.filter;
import static no.nav.data.common.utils.StreamUtils.nullToEmptyList;
import static no.nav.data.polly.alert.domain.AlertEventType.MISSING_ARTICLE_6;
import static no.nav.data.polly.alert.domain.AlertEventType.MISSING_ARTICLE_9;
import static no.nav.data.polly.alert.domain.AlertEventType.MISSING_LEGAL_BASIS;
import static org.springframework.util.CollectionUtils.isEmpty;

@RestController
@RequestMapping("/dash")
@Tag(name = "Dashboard")
@RequiredArgsConstructor
public class DashboardController {
    
    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk, *Repository-aksess og @Transactional til tjenestelaget.

    private final BehandlingRepository behandlingRepository;
    private final DpProcessRepository dpProcessRepository;
    private final UtleveringRepository utleveringRepository;
    private final NomGraphClient nomGraphClient;
    private final AlertRepository alertRepository;
    private final TeamService teamService;
    private final LoadingCache<BehandlingsStatusFilter, DashResponse> dashDataCache = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(3))
            .maximumSize(5).build(this::calcDash);

    @Operation(summary = "Get Dashboard data")
    @ApiResponse(description = "Data fetched")
    @GetMapping
    public ResponseEntity<DashResponse> getDashboardData(@RequestParam(value = "filter", defaultValue = "ALL") BehandlingsStatusFilter filter) {
        var response = dashDataCache.get(filter);
        return ResponseEntity.ok(requireNonNull(response));
    }

    private DashResponse calcDash(BehandlingsStatusFilter filter) {
        var dash = new DashResponse();
        // init all departments and load teamId -> productArea mapping
        var nomAvdeling = nomGraphClient.getAllAvdelinger();
        nomAvdeling.forEach(d -> dash.department(d.getId()));
        nomAvdeling.forEach(avdeling ->
            nomGraphClient.getAllSeksjonForAvdeling(avdeling.getId())
                .forEach(seksjon -> dash.seksjon(seksjon.getId(), seksjon.getNavn()))
        );
        teamService.getAllTeams().forEach(t -> dash.registerTeam(t.getId(), t.getProductAreaId()));

        doPaged(behandlingRepository, 50, processes -> {
            var alerts = convert(alertRepository.findByProcessIds(convert(processes, Behandling::getId)), GenericStorage::toAlertEvent);
            processes.forEach(p -> calcDashForBehandling(filter, dash, p, filter(alerts, a -> p.getId().equals(a.getProcessId()))));
        });
        doPaged(dpProcessRepository, 50, dpProcesses -> dpProcesses.forEach(dpp -> calcDashForDpProcess(dash, dpp)));
        doPaged(utleveringRepository, 50, utleveringer -> utleveringer.forEach(u -> calcDashForUtlevering(dash, u)));
        return dash;
    }

    private void calcDashForBehandling(BehandlingsStatusFilter filter, DashResponse dash, Behandling behandling, List<AlertEvent> alerts) {
        var behandlingStatusFilter = filter.behandlingsStatus;
        if (behandlingStatusFilter != null && behandling.getData().getStatus() != behandlingStatusFilter) {
            return;
        }
        ArrayList<DashCount> dashes = getDashes(dash, behandling.getData().getOrganisering());

        dashes.forEach(DashCount::behandlinger);
        switch (behandling.getData().getStatus()) {
            case FERDIG -> dashes.forEach(DashCount::behandlingerFerdig);
            case UNDER_ARBEID -> dashes.forEach(DashCount::behandlingerUnderArbeid);
            case TRENGER_REVISJON -> dashes.forEach(DashCount::behandlingerTrengerRevisjon);
        }

        if (behandling.getData().isBrukerAlleOpplysningstyper()) {
            dashes.forEach(DashCount::behandlingerUsingAllInfoTypes);
        }

        if (alerts.stream().anyMatch(a -> a.getType() == MISSING_LEGAL_BASIS)) {
            dashes.forEach(DashCount::behandlingerMissingLegalBases);
        }
        if (alerts.stream().anyMatch(a -> a.getType() == MISSING_ARTICLE_6)) {
            dashes.forEach(DashCount::behandlingerMissingArt6);
        }
        if (alerts.stream().anyMatch(a -> a.getType() == MISSING_ARTICLE_9)) {
            dashes.forEach(DashCount::behandlingerMissingArt9);
        }

        var pd = Optional.of(behandling.getData());

        Optional<Pvk> dpia = pd.map(BehandlingData::getPvk);
        dashes.stream().map(DashCount::getDpia).forEach(d -> count(d, dpia.map(Pvk::getBehovForPvk).orElse(null)));
        if (dpia.map(Pvk::getBehovForPvk).orElse(false) && StringUtils.isBlank(dpia.map(Pvk::getReferanseTilPvk).orElse(null))) {
            dashes.forEach(DashCount::pvkReferanseMissing);
        }

        dashes.stream().map(DashCount::getAiUsage).forEach(d -> count(d, pd.map((data) -> data.getKiBruk().getBenyttesKi()).orElse(null)));
        dashes.stream().map(DashCount::getProfiling).forEach(d -> count(d, pd.map(BehandlingData::getBenyttesProfilering).orElse(null)));
        dashes.stream().map(DashCount::getAutomation).forEach(d -> count(d, pd.map(BehandlingData::getHelautomatiskBehandling).orElse(null)));
        var ret = pd.map(BehandlingData::getLagringsbehov);
        dashes.stream().map(DashCount::getRetention).forEach(d -> count(d, ret.map(Lagringsbehov::getOmfattesAvLagringsVedtak).orElse(null)));
        var retPlan = ret.map(Lagringsbehov::getOmfattesAvLagringsVedtak).orElse(false);
        var retMonths = ret.map(Lagringsbehov::getLagringstidMnd).orElse(0);
        if (retPlan && retMonths == 0) {
            dashes.forEach(DashCount::retentionDataIncomplete);
        }

        var dataProc = pd.map(BehandlingData::getDatabehandling);
        dashes.stream().map(DashCount::getDataProcessor).forEach(d -> count(d, dataProc.map(Databehandling::getBenyttesDatabehandler).orElse(null)));
        pd.map(BehandlingData::getFellesBehandlingsansvarlig).ifPresent(c -> dashes.forEach(DashCount::commonExternalProcessResponsible));
    }

    private void calcDashForDpProcess(DashResponse dash, DpProcess dpProcess) {
        ArrayList<DashCount> dashes = getDashes(dash, dpProcess.getData().getAffiliation());
        dashes.forEach(DashCount::dpProcesses);
    }

    private void calcDashForUtlevering(DashResponse dash, Utlevering utlevering) {
        DashCount dashes = dash.getAll();
        dashes.utleveringer();
        if (isEmpty(utlevering.getData().getBehandlingsgrunnlag())) {
            dash.getAll().utleveringerIncomplete();
        }
    }

    private ArrayList<DashCount> getDashes(DashResponse dash, Organisering organisering) {
        var dashes = new ArrayList<DashCount>();
        dashes.add(dash.getAll());
        var depId = organisering.getNomAvdelingId();
        if (depId != null && !depId.isEmpty()) {
            dashes.add(dash.department(depId));
        } else {
            dashes.add(dash.department(""));
        }
        var seksjonerList = nullToEmptyList(organisering.getSeksjoner());
        if (seksjonerList.isEmpty() && depId != null && !depId.isEmpty()) {
            dashes.add(dash.noSeksjonForDepartment(depId));
        }
        seksjonerList.forEach(s -> dashes.add(dash.seksjon(s.getNomSeksjonId(), s.getNomSeksjonName())));
        // A team might be stored that doesnt exist, producing nulls here
        nullToEmptyList(organisering.getTeam()).stream().map(dash::team).filter(Objects::nonNull).forEach(dashes::add);
        return dashes;
    }

    private void count(Counter counter, Boolean value) {
        if (value == null) {
            counter.unknown();
        } else if (value) {
            counter.yes();
        } else {
            counter.no();
        }
    }

//    @Scheduled(initialDelayString = "PT2M", fixedRateString = "PT30S")
    public void warmup() {
        Arrays.stream(BehandlingsStatusFilter.values()).forEach(this::getDashboardData);
    }

}
