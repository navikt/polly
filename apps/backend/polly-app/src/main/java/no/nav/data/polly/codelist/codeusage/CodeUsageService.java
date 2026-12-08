package no.nav.data.polly.codelist.codeusage;

import io.prometheus.client.Summary;
import no.nav.data.common.utils.MetricUtils;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodeUsageRequest;
import no.nav.data.polly.codelist.dto.CodeUsageResponse;
import no.nav.data.polly.codelist.dto.CodelistRequestValidator;
import no.nav.data.polly.codelist.dto.UsedInInstance;
import no.nav.data.polly.codelist.dto.UsedInInstancePurpose;
import no.nav.data.polly.document.domain.Document;
import no.nav.data.polly.document.domain.DocumentRepository;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.domain.PolicyRepository;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.process.dpprocess.domain.DpProcess;
import no.nav.data.polly.process.dpprocess.domain.repo.DpProcessRepository;
import no.nav.data.polly.process.dpprocess.dto.DpProcessShortResponse;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
import no.nav.data.polly.databehandler.domain.Databehandler;
import no.nav.data.polly.databehandler.domain.repo.DatabehandlerRepository;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

import static java.util.Collections.replaceAll;
import static java.util.stream.Collectors.toList;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.nullToEmptyList;

@Service
public class CodeUsageService {

    private final BehandlingRepository behandlingRepository;
    private final DpProcessRepository dpProcessRepository;
    private final PolicyRepository policyRepository;
    private final InformationTypeRepository informationTypeRepository;
    private final UtleveringRepository utleveringRepository;
    private final DocumentRepository documentRepository;
    private final DatabehandlerRepository databehandlerRepository;
    private final Summary summary;
    private final CodelistRequestValidator requestValidator;

    public CodeUsageService(BehandlingRepository behandlingRepository, DpProcessRepository dpProcessRepository, PolicyRepository policyRepository,
            InformationTypeRepository informationTypeRepository, UtleveringRepository utleveringRepository, DocumentRepository documentRepository,
            DatabehandlerRepository databehandlerRepository, CodelistRequestValidator requestValidator) {
        this.behandlingRepository = behandlingRepository;
        this.dpProcessRepository = dpProcessRepository;
        this.policyRepository = policyRepository;
        this.informationTypeRepository = informationTypeRepository;
        this.utleveringRepository = utleveringRepository;
        this.documentRepository = documentRepository;
        this.databehandlerRepository = databehandlerRepository;
        List<String[]> listnames = Stream.of(ListName.values()).map(e -> new String[]{e.name()}).collect(toList());
        this.summary = MetricUtils.summary()
                .labels(listnames)
                .labelNames("listname")
                .name("polly_codeusage_find_summary")
                .help("Time taken for listname usage lookup times")
                .quantile(.9, .01).quantile(.99, .001)
                .maxAgeSeconds(Duration.ofHours(6).getSeconds())
                .ageBuckets(6)
                .register();
        this.requestValidator = requestValidator;
    }

    public void validateListName(String list) {
        if (!Objects.equals(list, "DEPARTMENT")) {
            requestValidator.validateListName(list);
        }
    }

    void validateRequests(String listName, String code) {
        if (!Objects.equals(listName, "DEPARTMENT")) {
            validateRequests(List.of(CodeUsageRequest.builder().listName(listName).code(code).build()));
        }
    }

    void validateRequests(List<CodeUsageRequest> requests) {
        requestValidator.validateCodeUsageRequests(requests);
    }

    @Transactional(readOnly = true)
    public List<CodeUsageResponse> findCodeUsageOfList(ListName list) {
        return CodelistStaticService.getCodelist(list).stream().map(c -> findCodeUsage(c.getList(), c.getCode())).collect(toList());
    }

    @Transactional(readOnly = true)
    public CodeUsageResponse findCodeUsage(ListName listName, String code) {
        return summary.labels(listName.name()).time(() -> {
            CodeUsageResponse codeUsage = new CodeUsageResponse(listName, code);
            codeUsage.setProcesses(findBehandlinger(listName, code));
            codeUsage.setDpProcesses(findDpProcesses(listName, code));
            codeUsage.setPolicies(findPolicies(listName, code));
            codeUsage.setInformationTypes(findInformationTypes(listName, code));
            codeUsage.setDisclosures(findUtleveringer(listName, code)); // TODO: setUtleveringer
            codeUsage.setDocuments(findDocuments(listName, code));
            codeUsage.setProcessors(findDatabehandlere(listName, code)); // TODO: databehandler 
            return codeUsage;
        });
    }

    @Transactional
    @SuppressWarnings({"ResultOfMethodCallIgnored"})
    public CodeUsageResponse replaceUsage(ListName listName, String oldCode, String newCode, String newCodeName) {
        var usage = findCodeUsage(listName, oldCode);
        if (usage.isInUse()) {
            switch (listName) {
                case PURPOSE -> {
                    getBehandlinger(usage).forEach(p -> replaceAll(p.getData().getBehandlingsaktivitet(), oldCode, newCode));
                    getPolicies(usage).forEach(p -> replaceAll(p.getData().getPurposes(), oldCode, newCode));
                }
                case CATEGORY -> getInformationTypes(usage).forEach(it -> replaceAll(it.getData().getCategories(), oldCode, newCode));
                case THIRD_PARTY -> {
                    getInformationTypes(usage).forEach(it -> replaceAll(it.getData().getSources(), oldCode, newCode));
                    getUtleveringer(usage).forEach(u -> u.getData().setMottaker(newCode));
                    getBehandlinger(usage).forEach(d -> d.getData().setFellesBehandlingsansvarlig(newCode));
                    getDpProcesses(usage).forEach(d -> d.getData().setExternalProcessResponsible(newCode));
                }
                case SENSITIVITY -> getInformationTypes(usage).forEach(it -> it.getData().setSensitivity(newCode));
                case SUBJECT_CATEGORY -> {
                    getPolicies(usage).forEach(p -> replaceAll(p.getData().getSubjectCategories(), oldCode, newCode));
                    getDocuments(usage).forEach(d -> nullToEmptyList(d.getData().getInformationTypes())
                            .forEach(it -> replaceAll(nullToEmptyList(it.getSubjectCategories()), oldCode, newCode)));
                }
                case NATIONAL_LAW -> replaceNationalLaw(
                        oldCode, newCode,
                        convert(getBehandlinger(usage), p -> p.getData().getBehandlingsgrunnlag()),
                        convert(getPolicies(usage), p -> p.getData().getLegalBases()),
                        convert(getUtleveringer(usage), u -> u.getData().getBehandlingsgrunnlag())
                );
                case GDPR_ARTICLE -> replaceGdprArticle(
                        oldCode, newCode,
                        convert(getBehandlinger(usage), p -> p.getData().getBehandlingsgrunnlag()),
                        convert(getPolicies(usage), p -> p.getData().getLegalBases()),
                        convert(getUtleveringer(usage), u -> u.getData().getBehandlingsgrunnlag())
                );
                case DEPARTMENT -> {
                    getBehandlinger(usage).forEach(p -> {
                        p.getData().getOrganisering().setNomAvdelingId(newCode);
                        p.getData().getOrganisering().setNomAvdelingNavn(newCodeName);
                    });
                    getDpProcesses(usage).forEach(p -> {
                        p.getData().getAffiliation().setNomAvdelingId(newCode); // TODO: getOrganisering
                        p.getData().getAffiliation().setNomAvdelingNavn(newCodeName); // TODO: getOrganisering
                    });
                    getUtleveringer(usage).forEach(u -> {
                        u.getData().setNomAvdelingId(newCode);
                        u.getData().setNomAvdelingNavn(newCodeName);
                    });
                }
                case SUB_DEPARTMENT -> {
                    getBehandlinger(usage).forEach(p -> replaceAll(p.getData().getOrganisering().getLinja(), oldCode, newCode));
                    getDpProcesses(usage).forEach(p -> replaceAll(p.getData().getAffiliation().getLinja(), oldCode, newCode)); // TODO: getOrganisering
                }
                case SYSTEM -> {
                    getInformationTypes(usage).forEach(it -> it.getData().setOrgMaster(newCode));
                    getBehandlinger(usage).forEach(p -> replaceAll(p.getData().getOrganisering().getSystem(), oldCode, newCode));
                    getDpProcesses(usage).forEach(p -> replaceAll(p.getData().getAffiliation().getSystem(), oldCode, newCode));
                }
                case TRANSFER_GROUNDS_OUTSIDE_EU -> { // TODO: overforingsgrunnlagUtenforEuEos
                    getDatabehandlere(usage).forEach(d -> d.getData().setOverforingsgrunnlagUtenforEuEos(newCode));
                }
                case DATA_ACCESS_CLASS -> {} // TODO: Er det riktig at dette er en no-op?
            }
        }
        return usage;
    }

    @SafeVarargs
    private void replaceNationalLaw(String oldCode, String newCode, List<List<LegalBasis>>... legalBases) {
        Stream.of(legalBases)
                .flatMap(Collection::stream).flatMap(Collection::stream)
                .filter(lb -> lb.getNationalLaw().equals(oldCode))
                .forEach(lb -> lb.setNationalLaw(newCode));
    }

    @SafeVarargs
    private void replaceGdprArticle(String oldCode, String newCode, List<List<LegalBasis>>... legalBases) {
        Stream.of(legalBases)
                .flatMap(Collection::stream).flatMap(Collection::stream)
                .filter(lb -> lb.getGdpr().equals(oldCode))
                .forEach(lb -> lb.setGdpr(newCode));
    }

    private List<BehandlingShortResponse> findBehandlinger(ListName listName, String code) {
        return convert(switch (listName) {
            case PURPOSE -> behandlingRepository.findByBehandlingsaktivitet(code);
            case DEPARTMENT -> behandlingRepository.findByAvdeling(code);
            case SUB_DEPARTMENT -> behandlingRepository.findByLinja(code);
            case GDPR_ARTICLE -> behandlingRepository.findByGDPRArticle(code);
            case NATIONAL_LAW -> behandlingRepository.findByNationalLaw(code);
            case SYSTEM -> behandlingRepository.findBySystem(code);
            case THIRD_PARTY -> behandlingRepository.findByFellesBehandlingsansvarlig(code);
            default -> List.<Behandling>of();
        }, Behandling::convertToShortResponse);
    }

    private List<DpProcessShortResponse> findDpProcesses(ListName listName, String code) {
        return convert(switch (listName) {
            case DEPARTMENT -> dpProcessRepository.findByDepartment(code);
            case SUB_DEPARTMENT -> dpProcessRepository.findBySubDepartment(code);
            case SYSTEM -> dpProcessRepository.findByProduct(code);
            case THIRD_PARTY -> dpProcessRepository.findByExternalProcessResponsible(code);
            default -> List.<DpProcess>of();
        }, DpProcess::convertToShortResponse);
    }

    private List<UsedInInstancePurpose> findPolicies(ListName listName, String code) {
        return convert(switch (listName) {
            case PURPOSE -> policyRepository.findByPurpose(code);
            case SUBJECT_CATEGORY -> policyRepository.findBySubjectCategory(code);
            case GDPR_ARTICLE -> policyRepository.findByGDPRArticle(code);
            case NATIONAL_LAW -> policyRepository.findByNationalLaw(code);
            default -> List.<Policy>of();
        }, Policy::getInstanceIdentification);
    }

    private List<UsedInInstance> findInformationTypes(ListName listName, String code) {
        return convert(switch (listName) {
            case SENSITIVITY -> informationTypeRepository.findBySensitivity(code);
            case SYSTEM -> informationTypeRepository.findByOrgMaster(code);
            case CATEGORY -> informationTypeRepository.findByCategory(code);
            case THIRD_PARTY -> informationTypeRepository.findBySource(code);
            default -> List.<InformationType>of();
        }, InformationType::getInstanceIdentification);
    }

    private List<UsedInInstance> findUtleveringer(ListName listName, String code) {
        return convert(switch (listName) {
            case GDPR_ARTICLE -> utleveringRepository.findByGDPRArticle(code);
            case DEPARTMENT -> utleveringRepository.findByNomAvdelingId(code);
            case NATIONAL_LAW -> utleveringRepository.findByNationalLaw(code);
            case THIRD_PARTY -> utleveringRepository.findByMottaker(code);
            default -> List.<Utlevering>of();
        }, Utlevering::getInstanceIdentification);
    }

    private List<UsedInInstance> findDocuments(ListName listName, String code) {
        if (listName == ListName.SUBJECT_CATEGORY) {
            return documentRepository.findBySubjectCategory(code).stream().map(Document::getInstanceIdentification).collect(toList());
        } else if(listName == ListName.DATA_ACCESS_CLASS) {
            return documentRepository.findByDataAccessClass(code).stream().map(Document::getInstanceIdentification).collect(toList());
        }
        return List.of();
    }

    private List<UsedInInstance> findDatabehandlere(ListName listName, String code) {
        if (listName == ListName.TRANSFER_GROUNDS_OUTSIDE_EU) {
            return convert(databehandlerRepository.findByOverforingsgrunnlagUtenforEuEos(code), Databehandler::getInstanceIdentification);
        }
        return List.of();
    }

    private List<InformationType> getInformationTypes(CodeUsageResponse usage) {
        return informationTypeRepository.findAllById(convert(usage.getInformationTypes(), UsedInInstance::getIdAsUUID));
    }

    private List<Policy> getPolicies(CodeUsageResponse usage) {
        return policyRepository.findAllById(convert(usage.getPolicies(), UsedInInstancePurpose::getIdAsUUID));
    }

    private List<Behandling> getBehandlinger(CodeUsageResponse usage) {
        return behandlingRepository.findAllById(convert(usage.getProcesses(), BehandlingShortResponse::getId));
    }

    private List<DpProcess> getDpProcesses(CodeUsageResponse usage) {
        return dpProcessRepository.findAllById(convert(usage.getDpProcesses(), DpProcessShortResponse::getId));
    }

    private List<Utlevering> getUtleveringer(CodeUsageResponse usage) {
        return utleveringRepository.findAllById(convert(usage.getDisclosures(), UsedInInstance::getIdAsUUID));
    }

    private List<Document> getDocuments(CodeUsageResponse usage) {
        return documentRepository.findAllById(convert(usage.getDocuments(), UsedInInstance::getIdAsUUID));
    }

    private List<Databehandler> getDatabehandlere(CodeUsageResponse usage) {
        return databehandlerRepository.findAllById(convert(usage.getProcessors(), UsedInInstance::getIdAsUUID)); // TODO: databehandler
    }

}
