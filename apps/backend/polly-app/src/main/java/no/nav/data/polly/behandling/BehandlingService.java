package no.nav.data.polly.behandling;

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
import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.behandling.dto.BehandlingRevisionRequest;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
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
public class BehandlingService {

    private final BehandlingRepository behandlingRepository;
    private final UtleveringRepository utleveringRepository;
    private final ResourceService resourceService;
    private final AlertService alertService;
    private final CodeUsageService codeUsageService;
    private final TemplateService templateService;
    private final EmailService emailService;
    private final PolicyRepository policyRepository;
    private final TeamService teamService;


    @Transactional
    public Behandling save(Behandling behandling) {
        // saveAndFlush for oppdatert version (i tilfelle vi har en omsluttende transaksjon)
        Behandling saved = behandlingRepository.saveAndFlush(behandling);
        alertService.calculateEventsForProcess(saved.getId()); // TODO: Process → Behandling
        return saved;
    }

    // Merk: Endrer ikke state i databasen.
    public void setOverordnetBehandlingAndUpdateAktivitet(Behandling behandlingToBeUpdated, BehandlingRequest request, UUID oldOverordnetBehandlingId) {
        if (request.getOverordnetBehandling() == null) {
            behandlingToBeUpdated.setOverordnetBehandling(null);
            return;
        }

        UUID parentId = request.getOverordnetBehandling();
        var overordnetBehandling = behandlingRepository.findById(parentId)
                .orElseThrow(() -> new ValidationException(String.format("overordnetBehandling %s not found", parentId)));
        if (overordnetBehandling.getBehandlingsNivaa() != BehandlingsNivaa.OVERORDNET) {
            throw new ValidationException(String.format("kan ikke sette behandlingen med id %s som overordnet", parentId));
        }
        if (!Objects.equals(oldOverordnetBehandlingId, request.getOverordnetBehandling())) {
            behandlingToBeUpdated.getData().setRelasjonsDato(LocalDateTime.now());
            behandlingToBeUpdated.getData().setSistGodkjentAvvikFraOverordnetBehandling(LocalDateTime.now());
        }
        behandlingToBeUpdated.getData().setBehandlingsaktivitet(List.copyOf(overordnetBehandling.getData().getBehandlingsaktivitet()));
        behandlingToBeUpdated.setOverordnetBehandling(overordnetBehandling);
    }

    @Transactional
    public Behandling update(BehandlingRequest request) {
        var behandling = behandlingRepository.findById(request.getIdAsUUID()).orElseThrow(() -> new NotFoundException("Finner ikke behandling med id=" + request.getId()));
        // Optimistisk låsing: versjonen klienten sist leste må stemme med den i basen.
        OptimisticLockingUtil.checkVersion(behandling, request.getVersion());
        var oldBehandlingsaktivitet = behandling.getData().getBehandlingsaktivitet();
        var oldOverordnetBehandlingId = behandling.getOverordnetBehandling() != null ? behandling.getOverordnetBehandling().getId() : null;
        behandling.copyFieldsFrom(request);
        setOverordnetBehandlingAndUpdateAktivitet(behandling, request, oldOverordnetBehandlingId);

        if (!oldBehandlingsaktivitet.equals(request.getBehandlingsaktivitet())) {
            behandling.getPolicies().forEach(p -> p.getData().setPurposes(List.copyOf(request.getBehandlingsaktivitet()))); // TODO: purposes → behandlingsaktivitet
            updateUnderOrdnetBehandlingWithNewAktivitetFromOverordnet(behandling);
        }
        return save(behandling); // Denne kaller eksplisitt flush før retur
    }

    @Transactional
    public void updateUnderOrdnetBehandlingWithNewAktivitetFromOverordnet(Behandling overordnetBehandling) {
        var underordnetBehandling = overordnetBehandling.getUnderordnetBehandlinger();
        underordnetBehandling.forEach(p -> {
            p.getData().setBehandlingsaktivitet(List.copyOf(overordnetBehandling.getData().getBehandlingsaktivitet()));
            save(p);
        });
    }

    @Transactional
    public Behandling deleteById(UUID id, Integer expectedVersion) {
        Behandling behandling = behandlingRepository.findById(id).orElseThrow(() -> new NotFoundException("Cannot find Behandling with id=" + id));
        
        List<Utlevering> utleveringer = utleveringRepository.findByBehandling(id);
        if (!utleveringer.isEmpty()) {
            throw new ValidationException(String.format("Behandling %s is used by %d utlevering(er)", id, utleveringer.size()));
        }

        OptimisticLockingUtil.checkVersion(behandling, expectedVersion); // ObjectOptimisticLockingFailureException if wrong version
        
        behandlingRepository.deleteById(id);
        alertService.deleteEventsForProcess(id); // TODO: Process → Behandling
        log.info("Behandling with id={} deleted", id);
        return behandling;
    }

    public List<Behandling> getAllBehandlingerForGdprAndLaw(String gdprArticle, String nationalLaw) {
        var gdpr = Optional.ofNullable(gdprArticle).map(a -> codeUsageService.findCodeUsage(ListName.GDPR_ARTICLE, a)).orElse(new CodeUsageResponse());
        var law = Optional.ofNullable(nationalLaw).map(a -> codeUsageService.findCodeUsage(ListName.NATIONAL_LAW, a)).orElse(new CodeUsageResponse());
        return fetchAllBehandlingerAndFilter(gdpr, law);
    }

    private List<Behandling> fetchAllBehandlingerAndFilter(CodeUsageResponse gdpr, CodeUsageResponse law) {
        var gdprIds = getAllBehandlingIder(gdpr);
        var lawIds = getAllBehandlingIder(law);

        var all = union(gdprIds, lawIds);
        if (gdpr.getCode() != null) {
            all = filter(all, gdprIds::contains);
        }
        if (law.getCode() != null) {
            all = filter(all, lawIds::contains);
        }
        return behandlingRepository.findAllById(all);
    }

    private List<UUID> getAllBehandlingIder(CodeUsageResponse usage) {
        return union(
                convert(usage.getProcesses(), BehandlingShortResponse::getId), // TODO: processes → behandlinger
                convert(usage.getPolicies(), p -> UUID.fromString(p.getProcessId())) // TODO: processId → behandlingId
        ).stream().distinct().collect(toList());
    }

    public List<Behandling> fetchAllBehandlingerByInformationTypeSensitivity(String sensitivity) {
        CodeUsageResponse codeUsageResponse = codeUsageService.findCodeUsage(ListName.SENSITIVITY,sensitivity);
        List<Behandling> behandlinger = new ArrayList<>();
        codeUsageResponse.getInformationTypes().forEach(it->{
            var policies = policyRepository.findByInformationTypeId(it.getIdAsUUID());
            policies.forEach(policy -> {
                behandlinger.add(policy.getProcess()); // TODO: process → behandling
            });
        });
        return behandlinger.stream().distinct().collect(Collectors.toList());
    }

    @Transactional
    public void requireRevision(BehandlingRevisionRequest request) {
        var ids = switch (request.getBehandlingSelection()) {
        case ONE -> List.of(request.getBehandlingId());
        case PRODUCT_AREA -> {
            var teams = teamService.getTeamsForProductArea(request.getProductAreaId());
            yield convert(behandlingRepository.findByTeams(convert(teams, Team::getId)), Behandling::getId);
        }
        case DEPARTMENT -> behandlingRepository.findIdByAvdeling(request.getDepartment());
        case ALL -> behandlingRepository.findAllIds();
    };

    var lastModifiedByList = behandlingRepository.getLastModifiedBy(ids);
    var lastModifiedBy = lastModifiedByList.stream().collect(Collectors.groupingBy(LastModified::getLastModifiedBy));

    lastModifiedBy.values()
            .stream().map(it -> convert(it, LastModified::getId))
            .forEach(behandlingIder -> requireRevision(behandlingIder, request.getRevisjonsBegrunnelse(), request.isFerdigOnly()));
        
    }

    @Transactional
    protected void requireRevision(List<UUID> behandlingIder, String revisjonsBegrunnelse, boolean ferdigOnly) {
        var behandlinger = behandlingRepository.findAllById(behandlingIder)
                .stream()
                .filter(p -> !ferdigOnly || p.getData().getStatus() == BehandlingsStatus.FERDIG)
                .filter(p -> p.getData().getStatus() != BehandlingsStatus.TRENGER_REVISJON || !revisjonsBegrunnelse.equals(p.getData().getRevisjonsBegrunnelse()))
                .collect(toList());

        if (behandlinger.isEmpty()) {
            return;
        }

        behandlinger.forEach(p -> {
            p.getData().setStatus(BehandlingsStatus.TRENGER_REVISJON);
            p.getData().setRevisjonsBegrunnelse(revisjonsBegrunnelse);
        });

        String lastModifiedBy = behandlinger.get(0).getLastModifiedBy();
        changeStampToIdent(lastModifiedBy)
                .flatMap(resourceService::getResource)
                .map(Resource::getEmail)
                .ifPresent(email -> emailService.scheduleMail(
                        MailTask.builder()
                                .to(email)
                                .subject("Behandling(er) med behov for revidering")
                                .body(templateService.needsRevision(behandlinger))
                                .build()
                ));
    }

    public void runPaged(Consumer<Behandling> consumer, int pageSize) {
        PageRequest pageable = PageRequest.of(0, pageSize, Sort.by("id"));
        Page<Behandling> page = null;
        do {
            page = behandlingRepository.findAll(
                    Optional.ofNullable(page)
                            .map(Page::nextPageable)
                            .orElse(pageable)
            );
            page.get().forEach(consumer);
        } while (page.hasNext());
    }

}
