package no.nav.data.polly.utlevering;


import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.rest.PageParameters;
import no.nav.data.common.rest.RestResponsePage;
import no.nav.data.polly.document.DocumentService;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import no.nav.data.polly.utlevering.dto.UtleveringRequest;
import no.nav.data.polly.utlevering.dto.UtleveringRequestValidator;
import no.nav.data.polly.utlevering.dto.UtleveringResponse;
import no.nav.data.polly.utlevering.dto.UtleveringSummaryResponse;
import org.apache.commons.lang3.StringUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.Assert;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static no.nav.data.common.utils.StreamUtils.contains;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.convertFlat;
import static no.nav.data.common.utils.StreamUtils.filter;

@Slf4j
@RestController
@RequestMapping("/utlevering")
@Tag(name = "Utlevering")
@RequiredArgsConstructor
public class UtleveringController {

    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk, *Repository-aksess og @Transactional til tjenestelaget.
    
    private final UtleveringRepository repository;
    private final UtleveringService service;
    private final UtleveringRequestValidator requestValidator;

    private final DocumentService documentService;
    private final InformationTypeRepository informationTypeRepository;
    private final BehandlingRepository behandlingRepository;

    @Operation(summary = "Get All Utleveringer")
    @ApiResponse(description = "All Utleveringer fetched")
    @GetMapping
    public ResponseEntity<RestResponsePage<UtleveringResponse>> getAll(PageParameters pageParameters,
            @RequestParam(required = false) UUID opplysningstypeId,
            @RequestParam(required = false) UUID behandlingId,
            @RequestParam(required = false) String mottaker,
            @RequestParam(required = false) UUID dokumentId,
            @RequestParam(required = false) Boolean ingenBehandlingsgrunnlag
    ) {
        log.info("Received request for all Utleveringer. opplysningstype={} behandling={} mottaker={}, dokumentId={}", opplysningstypeId, behandlingId, mottaker, dokumentId);
        List<Utlevering> filtered = null;
        if (opplysningstypeId != null) {
            filtered = repository.findByOpplysningstype(opplysningstypeId);
        } else if (behandlingId != null) {
            filtered = repository.findByBehandling(behandlingId);
        } else if (StringUtils.isNotBlank(mottaker)) {
            filtered = repository.findByMottaker(mottaker);
        } else if (dokumentId != null) {
            filtered = repository.findByDokumentId(dokumentId.toString());
        } else if (Boolean.TRUE.equals(ingenBehandlingsgrunnlag)) {
            filtered = repository.findByIngenBehandlingsgrunnlag();
        }
        if (filtered != null) {
            return returnResults(new RestResponsePage<>(convert(filtered, Utlevering::convertToResponse)));
        }
        return returnResults(new RestResponsePage<>(repository.findAll(pageParameters.createIdSortedPage()).map(Utlevering::convertToResponse)));
    }

    @Operation(summary = "Get All Utlevering summaries")
    @ApiResponse(description = "All Utlevering summaries fetched")
    @GetMapping("/summary")
    public ResponseEntity<RestResponsePage<UtleveringSummaryResponse>> getSummary() {
        log.info("Received request for all Utlevering summaries");
        var utleveringer = repository.findAll();
        var behandlingIder = convertFlat(utleveringer, u -> u.getData().getBehandlingIder());
        var behandlinger = behandlingRepository.findSummaryById(behandlingIder);
        return ResponseEntity.ok(new RestResponsePage<>(convert(utleveringer, u -> {
            var procsForUtlevering = filter(behandlinger, p -> contains(u.getData().getBehandlingIder(), p.getId()));
            return u.convertToSummary(procsForUtlevering);
        })));
    }

    @Operation(summary = "Search Utleveringer")
    @ApiResponse(description = "Utleveringer fetched")
    @GetMapping("/search/{search}")
    public ResponseEntity<RestResponsePage<UtleveringResponse>> search(@PathVariable String search) {
        log.info("Received request for Utlevering search={}", search);
        if (search.length() < 3) {
            throw new ValidationException("Search term must be at least 3 characters");
        }
        var utleveringer = new ArrayList<>(repository.findByNavnContaining(search));
        return returnResults(new RestResponsePage<>(convert(utleveringer, Utlevering::convertToResponse)));
    }

    @Operation(summary = "Get Utleveringer by avdeling")
    @ApiResponse(description = "Utleveringer fetched")
    @GetMapping("/avdeling/{avdeling}")
    public ResponseEntity<RestResponsePage<UtleveringResponse>> getByAvdeling(@PathVariable String avdeling) {
        log.info("Received request for Utlevering with avdeling={}", avdeling);
        var utleveringer = new ArrayList<>(repository.findByNomAvdelingId(avdeling));
        return returnResults(new RestResponsePage<>(convert(utleveringer, Utlevering::convertToResponse)));
    }

    @Operation(summary = "Get Utleveringer by team")
    @ApiResponse(description = "Utleveringer fetched")
    @GetMapping("/team/{team}")
    public ResponseEntity<RestResponsePage<UtleveringResponse>> getByTeam(@PathVariable String team) {
        log.info("Received request for Utlevering with team={}", team);
        var utleveringer = new ArrayList<>(repository.findByTeam(team));
        return returnResults(new RestResponsePage<>(convert(utleveringer, Utlevering::convertToResponse)));
    }

    private ResponseEntity<RestResponsePage<UtleveringResponse>> returnResults(RestResponsePage<UtleveringResponse> page) {
        log.info("Returned {} Utleveringer", page.getNumberOfElements());
        return ResponseEntity.ok(page);
    }

    @Operation(summary = "Get Utlevering")
    @ApiResponse(description = "Utlevering fetched")
    @GetMapping("/{id}")
    public ResponseEntity<UtleveringResponse> findForId(@PathVariable UUID id) {
        log.info("Received request for Utlevering with the id={}", id);
        Optional<UtleveringResponse> utleveringResponse = repository.findById(id).map(this::convertAndAddObjects);
        if (utleveringResponse.isEmpty()) {
            log.info("Cannot find the Utlevering with id={}", id);
            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
        }
        log.info("Returned Utlevering");
        return new ResponseEntity<>(utleveringResponse.get(), HttpStatus.OK);
    }

    @Operation(summary = "Create Utlevering")
    @ApiResponse(responseCode = "201", description = "Utlevering successfully created")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResponseEntity<UtleveringResponse> createPolicy(@Valid @RequestBody UtleveringRequest request) {
        log.debug("Received request to create Utlevering");
        requestValidator.validateRequest(request, false);
        return new ResponseEntity<>(convertAndAddObjects(service.save(request)), HttpStatus.CREATED);
    }

    @Operation(summary = "Update Utlevering")
    @ApiResponse(description = "Utlevering successfully updated")
    @PutMapping("/{id}")
    public ResponseEntity<UtleveringResponse> updatePolicy(@PathVariable UUID id, @Valid @RequestBody UtleveringRequest request) {
        log.debug("Received request to update Utlevering");
        Assert.isTrue(id.equals(request.getIdAsUUID()), "id mismatch");
        requestValidator.validateRequest(request, true);
        return ResponseEntity.ok(convertAndAddObjects(service.update(request)));
    }

    @Operation(summary = "Delete Utlevering")
    @ApiResponse(description = "Utlevering deleted")
    @DeleteMapping("/{id}")
    public ResponseEntity<UtleveringResponse> deleteUtleveringById(@PathVariable UUID id, @RequestParam(required = false) Integer version) {
        log.info("Received a request to delete Utlevering with id={} and version={}", id, version);
        var deletedUtlevering = service.deleteById(id, version);
        log.info("Utlevering with id={} deleted", id);
        return new ResponseEntity<>(convertAndAddObjects(deletedUtlevering), HttpStatus.OK);
    }

    private UtleveringResponse convertAndAddObjects(Utlevering utlevering) {
        var response = utlevering.convertToResponse();
        if (response.getDokumentId() != null) {
            response.setDokument(documentService.getDocumentAsResponse(utlevering.getData().getDokumentId()));
        }
        if (!response.getOpplysningstypIder().isEmpty()) {
            var its = informationTypeRepository.findAllById(response.getOpplysningstypIder());
            response.setOpplysningstyper(convert(its, InformationType::convertToShortResponse));
        }
        if (!response.getBehandlingIder().isEmpty()) {
            var behandlinger = behandlingRepository.findAllById(response.getBehandlingIder());
            response.setBehandlinger(convert(behandlinger, Behandling::convertToShortResponse));
        }
        return response;
    }

    static class UtleveringSummaryPage extends RestResponsePage<UtleveringSummaryResponse> {
    }

    static class UtleveringPage extends RestResponsePage<UtleveringResponse> {
    }

}