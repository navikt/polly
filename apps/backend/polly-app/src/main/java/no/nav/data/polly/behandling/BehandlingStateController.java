package no.nav.data.polly.behandling;


import static no.nav.data.common.utils.StreamUtils.convert;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.rest.RestResponsePage;
import no.nav.data.integration.nom.NomGraphClient;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingState;
import no.nav.data.polly.behandling.dto.StateDbRequest;
import no.nav.data.polly.teams.TeamService;
import no.nav.data.polly.teams.domain.Team;

@RestController
@Tag(name = "Behandling", description = "Behandling State")
@RequestMapping("/behandling/state")
public class BehandlingStateController {

    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk og *Repository-aksess til tjenestelaget.
    
    private final BehandlingRepository behandlingRepository;
    private final TeamService teamService;
    private final NomGraphClient nomGraphClient;

    public BehandlingStateController(BehandlingRepository behandlingRepository, TeamService teamService, NomGraphClient nomGraphClient) {
        this.behandlingRepository = behandlingRepository;
        this.teamService = teamService;
        this.nomGraphClient = nomGraphClient;
    }

    @Operation(summary = "Get Behandling for state")
    @ApiResponse(description = "Behandling fetched")
    @GetMapping
    public RestResponsePage<BehandlingShortResponse> getBehandlinger(BehandlingStateRequest request) {
        request.validateFieldsAndThrow();
        if (request.getNomAvdelingId() != null && nomGraphClient.getAvdelingById(request.getNomAvdelingId()).isEmpty()) {
            throw new ValidationException("Invalid nomAvdelingId: " + request.getNomAvdelingId());
        }
        if (request.getBehandlingField().alertEvent && request.getBehandlingState() != BehandlingState.YES) {
            return new RestResponsePage<>(List.of());
        }
        List<String> teamIds = null;
        if (request.getProductAreaId() != null) {
            teamIds = convert(teamService.getTeamsForProductArea(request.getProductAreaId()), Team::getId);
        }
        List<Behandling> behandlinger = behandlingRepository.findForState(
                new StateDbRequest(request.getBehandlingField(), request.getBehandlingState(), request.getNomAvdelingId(), request.getSeksjonId(), teamIds, request.getBehandlingsStatus().behandlingsStatus));
        return new RestResponsePage<>(convert(behandlinger, Behandling::convertToShortResponse));
    }

    static class BehandlingShortPage extends RestResponsePage<BehandlingShortResponse> {
    }
}
