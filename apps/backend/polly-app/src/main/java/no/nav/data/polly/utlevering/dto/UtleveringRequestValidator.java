package no.nav.data.polly.utlevering.dto;

import lombok.RequiredArgsConstructor;
import no.nav.data.common.utils.StreamUtils;
import no.nav.data.common.validator.RequestElement;
import no.nav.data.common.validator.RequestValidator;
import no.nav.data.polly.document.domain.DocumentRepository;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class UtleveringRequestValidator extends RequestValidator<UtleveringRequest> {

    private final UtleveringRepository repository;
    private final DocumentRepository documentRepository;
    private final InformationTypeRepository informationTypeRepository;
    private final BehandlingRepository behandlingRepository;

    public void validateRequest(UtleveringRequest request, boolean update) {
        initialize(List.of(request), update);
        var validationErrors = StreamUtils.applyAll(request,
                RequestElement::validateFields,
                r -> validateRepositoryValues(r, r.getIdAsUUID() != null && repository.findById(r.getIdAsUUID()).isPresent()),
                r -> validateObject(r.getDokumentId(), documentRepository::findById, r.getReference(), "document"),
                r -> validateObjects(r.getBehandlingIder(), behandlingRepository::findAllById, r.getReference(), "behandling"),
                r -> validateObjects(r.getOpplysningstypIder(), informationTypeRepository::findAllById, r.getReference(), "informationType")
        );

        ifErrorsThrowValidationException(validationErrors);
    }

}
