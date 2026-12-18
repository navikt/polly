package no.nav.data.polly.behandling;


import static java.util.Comparator.comparing;
import static java.util.stream.Collectors.toList;
import static no.nav.data.common.utils.StartsWithComparator.startsWith;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.filter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.apache.commons.lang3.BooleanUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.auditing.AuditService;
import no.nav.data.common.auditing.dto.AuditMetadata;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.rest.PageParameters;
import no.nav.data.common.rest.RestResponsePage;
import no.nav.data.common.security.SecurityUtils;
import no.nav.data.common.security.dto.UserInfo;
import no.nav.data.common.utils.JsonUtils;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.Codelist;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingAuditField;
import no.nav.data.polly.behandling.domain.repo.BehandlingCount;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.dto.LastEditedResponse;
import no.nav.data.polly.behandling.dto.BehandlingCountResponse;
import no.nav.data.polly.behandling.dto.BehandlingFieldChangeSummaryResponse;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
import no.nav.data.polly.teams.TeamService;
import no.nav.data.polly.teams.domain.Team;

@Slf4j
@RestController
@Tag(name = "Behandling", description = "Data Catalog Behandling")
@RequestMapping("/behandling")
@RequiredArgsConstructor
public class BehandlingReadController {

    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk, *Repository-aksess og @Transactional til tjenestelaget.
    
    private final TeamService teamService;
    private final BehandlingRepository repository;
    private final BehandlingService behandlingService;
    private final AuditService auditService;

    @Operation(summary = "Get Behandling with InformationTypes for Id or behandling number")
    @ApiResponse(description = "Behandling fetched")
    @GetMapping("/{id}")
    @Transactional // TODO: Flytt til tjenestelaget
    public ResponseEntity<BehandlingResponse> findForId(@PathVariable @Parameter(description = "Treated as behandling number if numeric") String id) {
        log.info("Received request for Behandling with id/number={}", id);
        Optional<Behandling> behandling;
        if (StringUtils.isNumeric(id)) {
            behandling = repository.findByBehandlingsnummer(Integer.parseInt(id));
        } else {
            behandling = repository.findById(UUID.fromString(id));
        }
        if (behandling.isEmpty()) {
            log.info("Cannot find the Behandling with id={}", id);
            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
        }
        return ResponseEntity.ok(behandling.get().convertToResponseWithPoliciesAndUnderordnetBehandlinger());
    }

    @Operation(summary = "Get All behandlinger, parameters filters are not combined unless stated otherwise")
    @ApiResponse(description = "All behandlinger fetched")
    @GetMapping
    public ResponseEntity<RestResponsePage<BehandlingResponse>> getAllBehandlinger(PageParameters pageParameters,
            @RequestParam(required = false) String team,
            @RequestParam(required = false) String productArea,
            @RequestParam(required = false) String seksjonId,
            @RequestParam(required = false) UUID documentId,
            @RequestParam(required = false) UUID databehandlerId,
            @Parameter(description = "Can be combined with nationalLaw") @RequestParam(required = false) String gdprArticle,
            @Parameter(description = "Can be combined with gdprArticle") @RequestParam(required = false) String nationalLaw
    ) {
        if (team != null) {
            log.info("Received request for behandlinger for team {}", team);
            var behandlinger = repository.findByTeam(team);
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        if (productArea != null) {
            log.info("Received request for behandlinger for productArea {}", productArea);
            var teams = teamService.getTeamsForProductArea(productArea);
            var behandlinger = repository.findByTeams(convert(teams, Team::getId));
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        if (seksjonId != null) {
            log.info("Received request for behandlinger for seksjon {}", seksjonId);
            var behandlinger = repository.findBySeksjoner(List.of((seksjonId)));
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        if (documentId != null) {
            log.info("Received request for behandlinger for documentId {}", documentId);
            var behandlinger = repository.findByDocumentId(documentId);
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        if (databehandlerId != null) {
            log.info("Received request for behandlinger for databehandlerId {}", databehandlerId);
            var behandlinger = repository.findByDatabehandler(databehandlerId);
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        if (gdprArticle != null || nationalLaw != null) {
            log.info("Received request for behandlinger for gdprArticle {} nationalLaw {}", gdprArticle, nationalLaw);
            var behandlinger = behandlingService.getAllBehandlingerForGdprAndLaw(gdprArticle, nationalLaw);
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
        }
        log.info("Received request for all behandlinger");
        Page<BehandlingResponse> page = repository.findAllSortedByBehandlingsnummer(pageParameters.createPage()).map(Behandling::convertToResponse);
        return ResponseEntity.ok(new RestResponsePage<>(page));
    }

    @Operation(summary = "Get All behandlinger by information type sensitivity")
    @ApiResponse(description = "Get All behandlinger by information type sensitivity")
    @GetMapping("/sensitivity")
    public ResponseEntity<RestResponsePage<BehandlingResponse>> getBehandlingerByInformationTypeSensitivity(
            PageParameters pageParameters,
            @RequestParam String sensitivity
    ) {
            var behandlinger = behandlingService.fetchAllBehandlingerByInformationTypeSensitivity(sensitivity);
            return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
    }

    @Operation(summary = "Get behandlinger with no avdeling")
    @ApiResponse(description = "behandlinger without avdeling fetched")
    @GetMapping("/utenavdeling")
    public ResponseEntity<RestResponsePage<BehandlingShortResponse>> getBehandlingerWithNoAvdeling() {
        log.info("Received request for behandlinger with no avdeling");
        var behandlinger = repository.findByAvdeling("").stream().map(Behandling::convertToShortResponse).collect(toList());
        return ResponseEntity.ok(new RestResponsePage<>(behandlinger));
    }

    @Operation(summary = "Get behandlinger for behandlingsaktivitet")
    @ApiResponse(description = "behandlinger fetched")
    @GetMapping("/behandlingsaktivitet/{behandlingsaktivitet}")
    @Transactional // TODO: Flytt til tjenestelaget
    public ResponseEntity<RestResponsePage<BehandlingResponse>> getBehandlingsaktivitet(@PathVariable String behandlingsaktivitet) {
        log.info("Get behandlinger for behandlingsaktivitet={}", behandlingsaktivitet);
        Codelist codelist = CodelistStaticService.getCodelist(ListName.PURPOSE, behandlingsaktivitet);
        if (codelist == null) {
            return ResponseEntity.notFound().build();
        }
        String code = codelist.getCode();
        var behandlinger = repository.findByBehandlingsaktivitet(code).stream().map(Behandling::convertToResponse).collect(toList());
        log.info("Got {} behandlinger", behandlinger.size());
        return ResponseEntity.ok(new RestResponsePage<>(behandlinger));
    }

    @Operation(summary = "Get last edited behandlinger by logged in user")
    @ApiResponse(description = "All behandlinger fetched")
    @GetMapping("/myedits")
    public ResponseEntity<RestResponsePage<LastEditedResponse>> getMyRecentlyEditedBehandlinger() {
        Optional<UserInfo> user = SecurityUtils.getCurrentUser();
        if (user.isEmpty()) {
            return ResponseEntity.ok(new RestResponsePage<>());
        }
        var audits = auditService.lastEditedBehandlingerByUser(user.get().getIdentName());
        var behandlinger = repository.findAllById(convert(audits, AuditMetadata::getTableId)).stream().collect(Collectors.toMap(Behandling::getId, Function.identity()));

        return ResponseEntity.ok(new RestResponsePage<>(convert(audits, a -> new LastEditedResponse(a.getTime(), behandlinger.get(a.getTableId()).convertToShortResponse()))));
    }

    @Operation(summary = "Get short info of behandlinger")
    @ApiResponse(description = "behandlinger fetched")
    @PostMapping("/shortbyid")
    public ResponseEntity<RestResponsePage<BehandlingShortResponse>> getBehandlingerShortById(@RequestBody List<UUID> ids) {
        var behandlinger = repository.findAllById(ids);
        return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToShortResponse)));
    }

    @Operation(summary = "Search behandlinger")
    @ApiResponse(description = "behandlinger fetched")
    @GetMapping("/search/{search}")
    public ResponseEntity<RestResponsePage<BehandlingResponse>> searchBehandlinger(@PathVariable String search,
            @RequestParam(value = "includeBehandlingsaktivitet", defaultValue = "false") boolean includeBehandlingsaktivitet) {
        log.info("Received request for behandlinger search={}", search);
        if (search.length() < 3) {
            throw new ValidationException("Search term must be at least 3 characters");
        }
        List<Behandling> behandlinger = new ArrayList<>(repository.findByNavnContaining(search));
        if(search.toLowerCase().matches("b[0-9]+")){
            repository.searchByBehandlingsnummer(search.substring(1)).ifPresent(behandlinger::addAll);
        }
        if (StringUtils.isNumeric(search)) {
            repository.searchByBehandlingsnummer(search).ifPresent(behandlinger::addAll);
        }
        if (includeBehandlingsaktivitet) {
            var behandlingsaktiviteter = filter(CodelistStaticService.getCodelist(ListName.PURPOSE), c -> StringUtils.containsIgnoreCase(c.getShortName(), search));
            behandlingsaktiviteter.sort(comparing(Codelist::getShortName, startsWith(search)));
            if (!behandlingsaktiviteter.isEmpty()) {
                behandlinger.addAll(repository.findByBehandlingsaktivitet(behandlingsaktiviteter.get(0).getCode()));
            }
        }
        return ResponseEntity.ok(new RestResponsePage<>(convert(behandlinger, Behandling::convertToResponse)));
    }

    @Operation(summary = "Get count by property")
    @ApiResponse(description = "Counts fetched")
    @GetMapping("/count")
    public ResponseEntity<BehandlingCountResponse> count(
            @RequestParam(value = "behandlingsaktivitet", required = false) Boolean behandlingsaktivitet,
            @RequestParam(value = "avdeling", required = false) Boolean avdeling,
            @RequestParam(value = "linja", required = false) Boolean linja,
            @RequestParam(value = "team", required = false) Boolean team,
            HttpServletRequest request
    ) {
        log.info("Get behandling count " + JsonUtils.toJson(request.getParameterMap()));
        ListName listName = null;
        List<BehandlingCount> behandlingCounts = null;
        if (isSet(request, "behandlingsaktivitet")) {
            behandlingCounts = repository.countBehandlingsaktivitet();
            listName = ListName.PURPOSE;
        } else if (isSet(request, "avdeling")) {
            behandlingCounts = repository.countAvdeling();
            listName = ListName.DEPARTMENT;
        } else if (isSet(request, "linja")) {
            behandlingCounts = repository.countLinja();
            listName = ListName.SUB_DEPARTMENT;
        }
        Map<String, Long> counts;
        if (behandlingCounts != null) {
            counts = BehandlingCount.countToMap(behandlingCounts, listName);
        } else if (isSet(request, "team")) {
            var teams = repository.countTeam();
            counts = BehandlingCount.countToMap(teams);
        } else {
            throw new ValidationException("No count property selected");
        }
        return ResponseEntity.ok(new BehandlingCountResponse(counts));
    }

    @Operation(summary = "Get field change summary for behandlinger",
            description = "Returns total behandling count and how many changed a given field within the date range")
    @ApiResponse(description = "Field change summary fetched")
    @GetMapping("/fieldchanges")
    public ResponseEntity<BehandlingFieldChangeSummaryResponse> getFieldChangeSummary(
            @RequestParam BehandlingAuditField field,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        log.info("Received request for behandling field change summary field={} from={} to={}", field, from, to);
        long total = auditService.countBehandlingerAtEndOfPeriod(to);
        long changed = auditService.countBehandlingerWithFieldChanges(field, from, to);
        return ResponseEntity.ok(BehandlingFieldChangeSummaryResponse.builder()
                .field(field)
                .fieldDisplayName(field.displayName)
                .from(from)
                .to(to)
                .totalBehandlinger(total)
                .changedCount(changed)
                .build());
    }

    /**
     * paramater set with no value evalutes to true
     */
    private boolean isSet(HttpServletRequest request, String param) {
        String value = request.getParameter(param);
        return "".equals(value) || BooleanUtils.toBoolean(value);
    }

    static class BehandlingPage extends RestResponsePage<BehandlingResponse> {
    }

    static class LastEditedPage extends RestResponsePage<LastEditedResponse> {
    }

}
