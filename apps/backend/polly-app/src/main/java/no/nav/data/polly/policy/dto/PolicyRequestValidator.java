package no.nav.data.polly.policy.dto;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.exceptions.NotFoundException;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.validator.RequestValidator;
import no.nav.data.common.validator.ValidationError;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.domain.PolicyRepository;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static java.util.stream.Collectors.toMap;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.filter;
import static no.nav.data.common.utils.StreamUtils.safeStream;

@Slf4j
@Component
@RequiredArgsConstructor
public class PolicyRequestValidator extends RequestValidator<PolicyRequest> {

    private final PolicyRepository policyRepository;
    private final InformationTypeRepository informationTypeRepository;
    private final BehandlingRepository behandlingRepository;

    @Transactional // TODO: Å sjekke (bl.a.) at ting eksisterer er forretningslogikk. Transactional må flyttes til service.
    public void validateRequests(List<PolicyRequest> requests, boolean isUpdate) {
        initialize(requests, isUpdate);
        List<ValidationError> validations = new ArrayList<>();
        Map<PolicyIdent, Integer> requestIdents = new HashMap<>();
        requests.forEach(PolicyRequest::format); // format all first to ensure duplicate logic is correct
        requests.forEach(r -> PolicyIdent.from(r).forEach(ident -> requestIdents.put(ident, r.getRequestIndex())));
        requests.forEach(request -> {
            validations.addAll(validateId(request));
            validations.addAll(request.validateFields());
            validations.addAll(validateRepositoryForPolicyRequest(request));
            validateDuplicates(validations, requestIdents, request);
            if (request.isUpdate()) {
                validateUpdate(request, validations);
            }
        });
        if (!validations.isEmpty()) {
            log.warn("Validation errors occurred when validating PolicyRequest: {}", validations);
            throw new ValidationException(validations, "Validation errors occurred when validating PolicyRequest.");
        }
    }

    private Collection<? extends ValidationError> validateId(PolicyRequest request) {
        if (request.getId() != null) {
            try {
                UUID.fromString(request.getId());
            } catch (IllegalArgumentException e) {
                return List.of(new ValidationError(request.getReference(), "invalidUuid", "malformed UUID: " + request.getId()));
            }
        }
        return Collections.emptyList();
    }

    private void validateDuplicates(List<ValidationError> validations, Map<PolicyIdent, Integer> allRequestIdents, PolicyRequest request) {
        Map<UUID, List<PolicyIdent>> processPolicyIdents = request.getProcess() == null ? Map.of() :
                safeStream(request.getProcess().getPolicies()).collect(toMap(Policy::getId, PolicyIdent::from));
        var requestIdents = PolicyIdent.from(request);

        var requestCollisions = filter(allRequestIdents.entrySet(), ident -> requestIdents.contains(ident.getKey()) && ident.getValue() != request.getRequestIndex());
        var processCollisions = filter(processPolicyIdents.entrySet(),
                process -> !process.getKey().toString().equals(request.getId()) && requestIdents.stream().anyMatch(reqIdent -> process.getValue().contains(reqIdent)));
        requestCollisions.forEach(rc -> validations.add(duplicateRequestError(request, rc.getValue())));
        processCollisions.forEach(pc -> validations.add(duplicateInProcessError(request)));
    }

    private ValidationError duplicateRequestError(PolicyRequest request, int duplicateIndex) {
        return new ValidationError(request.getReference(), "combinationNotUniqueInThisRequest", String.format(
                "A request combining %s is not unique because it is already used in this request (see request nr: %d and %d)",
                PolicyIdent.from(request), request.getRequestIndex(), duplicateIndex));
    }

    private ValidationError duplicateInProcessError(PolicyRequest request) {
        return new ValidationError(request.getReference(), "combinationNotUniqueInThisProcess", String.format(
                "A request combining %s is not unique because it is already used in this process (see request nr: %d)",
                PolicyIdent.from(request), request.getRequestIndex()));
    }

    private void validateUpdate(PolicyRequest request, List<ValidationError> validations) {
        if (request.getId() == null) {
            validations.add(new ValidationError(request.getReference(), "missingIdForUpdate", "Id is missing for update"));
            return;
        }
        Policy policy = Optional.ofNullable(request.getIdAsUUID()).flatMap(policyRepository::findById).orElse(null);
        if (policy == null) {
            throw new NotFoundException("No policy found with id=" + request.getId());
        } else if (!policy.getData().getPurposes().equals(request.getPurposes())) {
            validations.add(new ValidationError(request.getReference(), "cannotChangePurpose",
                    String.format("Cannot change purpose from %s to %s for policy %s", policy.getData().getPurposes(), request.getPurposes(), request.getId())));
        }
    }

    private List<ValidationError> validateRepositoryForPolicyRequest(PolicyRequest request) {
        List<ValidationError> validations = new ArrayList<>();
        if (request.getInformationTypeIdAsUUID() != null) {
            InformationType informationType = informationTypeRepository.findById(request.getInformationTypeIdAsUUID()).orElse(null);
            if (informationType == null) {
                validations.add(new ValidationError(request.getReference(), "informationTypeId",
                        String.format("An InformationType with id %s does not exist", request.getInformationTypeId())));
            } else {
                request.setInformationType(informationType);
            }
        }
        if (request.getProcessIdAsUUID() != null) {
            Behandling behandling = behandlingRepository.findById(request.getProcessIdAsUUID()).orElse(null);
            if (behandling == null) {
                validations.add(new ValidationError(request.getReference(), "processId",
                        String.format("A Process with id %s does not exist", request.getProcessId())));
            } else {
                request.setProcess(behandling);
            }
        }
        return validations;
    }

    record PolicyIdent(UUID informationTypeId, UUID processId, String subjectCategory) {

        static List<PolicyIdent> from(PolicyRequest request) {
            return convert(request.getSubjectCategories(), subjectCategory -> new PolicyIdent(request.getInformationTypeIdAsUUID(), request.getProcessIdAsUUID(), subjectCategory));
        }

        static List<PolicyIdent> from(Policy policy) {
            return convert(policy.getData().getSubjectCategories(),
                    subjectCategory -> new PolicyIdent(policy.getInformationTypeId(), policy.getProcess().getId(), subjectCategory));
        }

        @Override
        public String toString() {
            return String.format("InformationType: %s Process: %s SubjectCategory: %s", informationTypeId, processId, subjectCategory);
        }
    }
}
