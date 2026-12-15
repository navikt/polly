package no.nav.data.polly.behandling.dto;

import lombok.RequiredArgsConstructor;
import no.nav.data.common.utils.StreamUtils;
import no.nav.data.common.validator.RequestElement;
import no.nav.data.common.validator.RequestValidator;
import no.nav.data.common.validator.ValidationError;
import no.nav.data.polly.databehandler.domain.repo.DatabehandlerRepository;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.teams.ResourceService;
import no.nav.data.polly.teams.TeamService;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import static java.lang.String.format;
import static org.apache.commons.lang3.StringUtils.isNotBlank;

@Component
@RequiredArgsConstructor
public class BehandlingRequestValidator extends RequestValidator<BehandlingRequest> {
    
    public static final String ERROR_NAVN_AND_BEHANDLINGSAKTIVITET_EXISTS = "navnAndBehandlingsaktivitetExists";
    
    // MERK: Ingen testdekning

    private final BehandlingRepository behandlingRepository;
    private final DatabehandlerRepository databehandlerRepository;
    private final TeamService teamService;
    private final ResourceService resourceService;


    public void validateRequest(BehandlingRequest request, boolean update) {
        initialize(List.of(request), update);
        var validationErrors = StreamUtils.applyAll(request,
                RequestElement::validateFields,
                this::validateBehandlingRepositoryValues
        );

        ifErrorsThrowValidationException(validationErrors);
    }

    private List<ValidationError> validateBehandlingRepositoryValues(BehandlingRequest request) {
        var validations = new ArrayList<ValidationError>();
        if (request.isUpdate()) {
            var repoValue = Optional.ofNullable(request.getIdAsUUID()).flatMap(behandlingRepository::findById);
            validations.addAll(validateRepositoryValues(request, repoValue.isPresent()));

            if (repoValue.isPresent()) {
                Behandling behandling = repoValue.get();
                validateTeams(request, behandling.getData().getOrganisering().getTeam(), validations);
                String existingRisikoeier = behandling.getData().getPvk() == null ? null : behandling.getData().getPvk().getRisikoeier();
                validateRisikoeier(request, existingRisikoeier, validations);
            }
        } else {
            validateTeams(request, List.of(), validations);
            validateRisikoeier(request, null, validations);
            validations.addAll(validateRepositoryValues(request, false));
            validations.addAll(validateObjects(request.getDatabehandling().getDatabehandlere(), databehandlerRepository::findAllById, request.getReference(), "databehandler"));
        }
        Optional<Behandling> byNavnAndBehandlingsaktivitet = behandlingRepository.findByNavnAndBehandlingsaktivitet(request.getNavn(), request.getBehandlingsaktivitet())
                .filter(b -> !b.getId().equals(request.getIdAsUUID()));
        if (byNavnAndBehandlingsaktivitet.isPresent()) {
            validations.add(new ValidationError(request.getReference(), ERROR_NAVN_AND_BEHANDLINGSAKTIVITET_EXISTS,
                    format("Behandling with navn %s and behandlingsaktivitet %s already exists", request.getNavn(), request.getBehandlingsaktivitet())));
        }
        return validations;
    }

    private void validateTeams(BehandlingRequest bRequest, List<String> existingTeams, ArrayList<ValidationError> validations) {
        var request = bRequest.getOrganisering();
        if (!request.getTeam().isEmpty() && !existingTeams.equals(request.getTeam())) {
            request.getTeam().forEach(t -> {
                if (!teamService.teamExists(t)) {
                    validations.add(new ValidationError(request.getReference(), "invalidProductTeam", "Team " + t + " does not exist"));
                }
            });
        }
    }

    private void validateRisikoeier(BehandlingRequest request, String existingRisikoeier, List<ValidationError> validations) {
        String risikoeier = request.getPvk().getRisikoeier();
        if (isNotBlank(risikoeier) && !Objects.equals(risikoeier, existingRisikoeier) && resourceService.getResource(risikoeier).isEmpty()) {
            validations.add(new ValidationError(request.getReference(), "invalidResource", "Resource " + risikoeier + " does not exist"));
        }
    }

}
