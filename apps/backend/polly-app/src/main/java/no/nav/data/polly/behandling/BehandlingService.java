package no.nav.data.polly.process;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.exceptions.NotFoundException;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.mail.EmailService;
import no.nav.data.common.mail.MailTask;
import no.nav.data.common.storage.domain.LastModified;
import no.nav.data.common.template.TemplateService;
import no.nav.data.common.utils.OptimisticLockingUtil;
import no.nav.data.polly.alert.AlertService;
import no.nav.data.polly.codelist.codeusage.CodeUsageService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodeUsageResponse;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import no.nav.data.polly.policy.domain.PolicyRepository;
import no.nav.data.polly.process.domain.BehandlingsNivaa;
import no.nav.data.polly.process.domain.Process;
import no.nav.data.polly.process.domain.ProcessStatus;
import no.nav.data.polly.process.domain.repo.ProcessRepository;
import no.nav.data.polly.process.dto.ProcessRequest;
import no.nav.data.polly.process.dto.ProcessRevisionRequest;
import no.nav.data.polly.process.dto.ProcessShortResponse;
import no.nav.data.polly.teams.ResourceService;
import no.nav.data.polly.teams.TeamService;
import no.nav.data.polly.teams.domain.Team;
import no.nav.data.polly.teams.dto.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;

import static java.util.stream.Collectors.toList;
import static no.nav.data.common.security.SecurityUtils.changeStampToIdent;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.filter;
import static no.nav.data.common.utils.StreamUtils.union;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProcessService {

    private final ProcessRepository processRepository;
    private final UtleveringRepository utleveringRepository;
    private final ResourceService resourceService;
    private final AlertService alertService;
    private final CodeUsageService codeUsageService;
    private final TemplateService templateService;
    private final EmailService emailService;
    private final PolicyRepository policyRepository;
    private final TeamService teamService;


    @Transactional
    public Process save(Process process) {
        // saveAndFlush for oppdatert version (i tilfelle vi har en omsluttende transaksjon)
        Process saved = processRepository.saveAndFlush(process);
        alertService.calculateEventsForProcess(saved.getId());
        return saved;
    }

    // Merk: Endrer ikke state i databasen.
    public void setOverordnetBehandlingAndUpdateAktivitet(Process processToBeUpdated, ProcessRequest request, UUID oldOverordnetBehandlingId) {
        if (request.getOverordnetBehandling() == null) {
            processToBeUpdated.setOverordnetBehandling(null);
            return;
        }

        UUID parentId = request.getOverordnetBehandling();
        var overordnetBehandling = processRepository.findById(parentId)
                .orElseThrow(() -> new ValidationException(String.format("overordnetBehandling %s not found", parentId)));
        if (overordnetBehandling.getBehandlingsNivaa() != BehandlingsNivaa.OVERORDNET) {
            throw new ValidationException(String.format("kan ikke sette behandlingen med id %s som overordnet", parentId));
        }
        if (!Objects.equals(oldOverordnetBehandlingId, request.getOverordnetBehandling())) {
            processToBeUpdated.getData().setRelasjonsDato(LocalDateTime.now());
            processToBeUpdated.getData().setSistGodkjentAvvikFraOverordnetBehandling(LocalDateTime.now());
        }
        processToBeUpdated.getData().setPurposes(List.copyOf(overordnetBehandling.getData().getPurposes()));
        processToBeUpdated.setOverordnetBehandling(overordnetBehandling);
    }

    @Transactional
    public Process update(ProcessRequest request) {
        var process = processRepository.findById(request.getIdAsUUID()).orElseThrow(() -> new NotFoundException("Finner ikke behandling med id=" + request.getId()));
        // Optimistisk låsing: versjonen klienten sist leste må stemme med den i basen.
        OptimisticLockingUtil.checkVersion(process, request.getVersion());
        var oldPurposes = process.getData().getPurposes();
        var oldOverordnetBehandlingId = process.getOverordnetBehandling() != null ? process.getOverordnetBehandling().getId() : null;
        process.copyFieldsFrom(request);
        setOverordnetBehandlingAndUpdateAktivitet(process, request, oldOverordnetBehandlingId);

        if (!oldPurposes.equals(request.getPurposes())) {
            process.getPolicies().forEach(p -> p.getData().setPurposes(List.copyOf(request.getPurposes())));
            updateUnderOrdnetBehandlingWithNewAktivitetFromOverordnet(process);
        }
        return save(process); // Denne kaller eksplisitt flush før retur
    }

    @Transactional
    public void updateUnderOrdnetBehandlingWithNewAktivitetFromOverordnet(Process overordnetBehandling) {
        var underordnetBehandling = overordnetBehandling.getUnderordnetBehandlinger();
        underordnetBehandling.forEach(p -> {
            p.getData().setPurposes(List.copyOf(overordnetBehandling.getData().getPurposes()));
            save(p);
        });
    }

    @Transactional
    public Process deleteById(UUID id, Integer expectedVersion) {
        Process process = processRepository.findById(id).orElseThrow(() -> new NotFoundException("Cannot find Process with id=" + id));
        
        List<Utlevering> utleveringer = utleveringRepository.findByBehandling(id);
        if (!utleveringer.isEmpty()) {
            throw new ValidationException(String.format("Process %s is used by %d utlevering(er)", id, utleveringer.size()));
        }

        OptimisticLockingUtil.checkVersion(process, expectedVersion); // ObjectOptimisticLockingFailureException if wrong version
        
        processRepository.deleteById(id);
        alertService.deleteEventsForProcess(id);
        log.info("Process with id={} deleted", id);
        return process;
    }

    public List<Process> getAllProcessesForGdprAndLaw(String gdprArticle, String nationalLaw) {
        var gdpr = Optional.ofNullable(gdprArticle).map(a -> codeUsageService.findCodeUsage(ListName.GDPR_ARTICLE, a)).orElse(new CodeUsageResponse());
        var law = Optional.ofNullable(nationalLaw).map(a -> codeUsageService.findCodeUsage(ListName.NATIONAL_LAW, a)).orElse(new CodeUsageResponse());
        return fetchAllProcessesAndFilter(gdpr, law);
    }

    private List<Process> fetchAllProcessesAndFilter(CodeUsageResponse gdpr, CodeUsageResponse law) {
        var gdprIds = getAllProcessIds(gdpr);
        var lawIds = getAllProcessIds(law);

        var all = union(gdprIds, lawIds);
        if (gdpr.getCode() != null) {
            all = filter(all, gdprIds::contains);
        }
        if (law.getCode() != null) {
            all = filter(all, lawIds::contains);
        }
        return processRepository.findAllById(all);
    }

    private List<UUID> getAllProcessIds(CodeUsageResponse usage) {
        return union(
                convert(usage.getProcesses(), ProcessShortResponse::getId),
                convert(usage.getPolicies(), p -> UUID.fromString(p.getProcessId()))
        ).stream().distinct().collect(toList());
    }

    public List<Process> fetchAllProcessesByInformationTypeSensitivity(String sensitivity) {
        CodeUsageResponse codeUsageResponse = codeUsageService.findCodeUsage(ListName.SENSITIVITY,sensitivity);
        List<Process> processes = new ArrayList<>();
        codeUsageResponse.getInformationTypes().forEach(it->{
            var policies = policyRepository.findByInformationTypeId(it.getIdAsUUID());
            policies.forEach(policy -> {
                processes.add(policy.getProcess());
            });
        });
        return processes.stream().distinct().collect(Collectors.toList());
    }

    @Transactional
    public void requireRevision(ProcessRevisionRequest request) {
        var ids = switch (request.getProcessSelection()) {
        case ONE -> List.of(request.getProcessId());
        case PRODUCT_AREA -> {
            var teams = teamService.getTeamsForProductArea(request.getProductAreaId());
            yield convert(processRepository.findByProductTeams(convert(teams, Team::getId)), Process::getId);
        }
        case DEPARTMENT -> processRepository.findIdByDepartment(request.getDepartment());
        case ALL -> processRepository.findAllIds();
    };

    var lastModifiedByList = processRepository.getLastModifiedBy(ids);
    var lastModifiedBy = lastModifiedByList.stream().collect(Collectors.groupingBy(LastModified::getLastModifiedBy));

    lastModifiedBy.values()
            .stream().map(it -> convert(it, LastModified::getId))
            .forEach(processIds -> requireRevision(processIds, request.getRevisionText(), request.isCompletedOnly()));
        
    }

    @Transactional
    protected void requireRevision(List<UUID> processIds, String revisionText, boolean completedOnly) {
        var processes = processRepository.findAllById(processIds)
                .stream()
                .filter(p -> !completedOnly || p.getData().getStatus() == ProcessStatus.COMPLETED)
                .filter(p -> p.getData().getStatus() != ProcessStatus.NEEDS_REVISION || !revisionText.equals(p.getData().getRevisionText()))
                .collect(toList());

        if (processes.isEmpty()) {
            return;
        }

        processes.forEach(p -> {
            p.getData().setStatus(ProcessStatus.NEEDS_REVISION);
            p.getData().setRevisionText(revisionText);
        });

        String lastModifiedBy = processes.get(0).getLastModifiedBy();
        changeStampToIdent(lastModifiedBy)
                .flatMap(resourceService::getResource)
                .map(Resource::getEmail)
                .ifPresent(email -> emailService.scheduleMail(
                        MailTask.builder()
                                .to(email)
                                .subject("Behandling(er) med behov for revidering")
                                .body(templateService.needsRevision(processes))
                                .build()
                ));
    }

    public void runPaged(Consumer<Process> consumer, int pageSize) {
        PageRequest pageable = PageRequest.of(0, pageSize, Sort.by("id"));
        Page<Process> page = null;
        do {
            page = processRepository.findAll(
                    Optional.ofNullable(page)
                            .map(Page::nextPageable)
                            .orElse(pageable)
            );
            page.get().forEach(consumer);
        } while (page.hasNext());
    }

}
