package no.nav.data.polly.behandling;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.behandling.dto.BehandlingRequestValidator;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.BehandlingRevisionRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Objects;
import java.util.UUID;

@Slf4j
@RestController
@Tag(name = "Behandling", description = "REST API for Behandling")
@RequestMapping("/behandling")
@RequiredArgsConstructor
@Transactional
public class BehandlingWriteController {

    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk, *Repository-aksess og @Transactional til tjenestelaget.
    
    private final BehandlingService service;
    private final BehandlingRequestValidator requestValidator;
    private final BehandlingRepository repository;

    @Operation(summary = "Create Behandling")
    @ApiResponse(responseCode = "201", description = "Behandling to be created successfully accepted")
    @PostMapping
    public ResponseEntity<BehandlingResponse> createBehandling(@RequestBody BehandlingRequest request) {
        log.info("Received requests to create Behandling");

        requestValidator.validateRequest(request, false);

        request.setNyttBehandlingsnummer(repository.nextBehandlingsnummer());
        Behandling behandling = new Behandling().copyFieldsFrom(request);
        service.setOverordnetBehandlingAndUpdateAktivitet(behandling, request, null);
        behandling = service.save(behandling);
        return new ResponseEntity<>(behandling.convertToResponseWithPoliciesAndUnderordnetBehandlinger(), HttpStatus.CREATED);
    }

    @Operation(summary = "Update Behandling")
    @ApiResponse(description = "Behandling updated")
    @PutMapping("/{id}")
    public ResponseEntity<BehandlingResponse> updateBehandling(@PathVariable UUID id, @Valid @RequestBody BehandlingRequest request) {
        log.debug("Received request to update Behandling with id={}", id);
        if (!Objects.equals(id, request.getIdAsUUID())) {
            throw new ValidationException(String.format("id mismatch in request %s and path %s", request.getId(), id));
        }
        requestValidator.validateRequest(request, true);
        return ResponseEntity.ok(service.update(request).convertToResponseWithPoliciesAndUnderordnetBehandlinger());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<BehandlingResponse> deleteBehandlingById(@PathVariable UUID id, @RequestParam(required = false) Integer version) {
        log.info("Received a request to delete Behandling with id={} and version={}", id, version);
        return ResponseEntity.ok(service.deleteById(id, version).convertToResponse());
    }

    @Operation(summary = "Set revision for behandling(er)")
    @PostMapping("/revision")
    public void requireRevision(@RequestBody BehandlingRevisionRequest request) {
        log.info("Request for revision {}", request);
        request.validateFieldsAndThrow();

        service.requireRevision(request);
    }

}
