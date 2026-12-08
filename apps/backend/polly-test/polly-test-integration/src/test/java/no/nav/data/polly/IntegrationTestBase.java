package no.nav.data.polly;

import com.github.tomakehurst.wiremock.client.WireMock;
import io.prometheus.client.CollectorRegistry;
import no.nav.data.AppStarter;
import no.nav.data.common.auditing.AuditVersionListener;
import no.nav.data.common.auditing.domain.AuditVersionRepository;
import no.nav.data.common.storage.domain.GenericStorageRepository;
import no.nav.data.common.utils.JsonUtils;
import no.nav.data.common.utils.SpringUtils;
import no.nav.data.polly.IntegrationTestBase.Initializer;
import no.nav.data.polly.codelist.CodelistStub;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.databehandler.domain.repo.DatabehandlerRepository;
import no.nav.data.polly.databehandler.dto.DatabehandlerRequest;
import no.nav.data.polly.document.domain.Document;
import no.nav.data.polly.document.domain.DocumentData;
import no.nav.data.polly.document.domain.DocumentData.InformationTypeUse;
import no.nav.data.polly.document.domain.DocumentRepository;
import no.nav.data.polly.informationtype.InformationTypeRepository;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.informationtype.domain.InformationTypeData;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;
import no.nav.data.polly.legalbasis.dto.LegalBasisResponse;
import no.nav.data.polly.policy.domain.LegalBasesUse;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.domain.PolicyData;
import no.nav.data.polly.policy.domain.PolicyRepository;
import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingData;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.KiBruk;
import no.nav.data.polly.behandling.domain.sub.Databehandling;
import no.nav.data.polly.behandling.domain.sub.IngenPvkArsak;
import no.nav.data.polly.process.dpprocess.domain.DpProcess;
import no.nav.data.polly.process.dpprocess.domain.DpProcessData;
import no.nav.data.polly.process.dpprocess.domain.repo.DpProcessRepository;
import no.nav.data.polly.process.dpprocess.dto.sub.DpRetentionResponse;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.BehandlingResponse.BehandlingResponseBuilder;
import no.nav.data.polly.behandling.dto.sub.OrganiseringRequest;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;
import no.nav.data.polly.behandling.dto.sub.KiBrukRequest;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingRequest;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingResponse;
import no.nav.data.polly.behandling.dto.sub.PvkRequest;
import no.nav.data.polly.behandling.dto.sub.PvkResponse;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovRequest;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovResponse;
import no.nav.data.polly.teams.teamcat.TeamcatTeamClient;
import no.nav.data.polly.term.catalog.CatalogTerm;
import no.nav.data.polly.test.TestConfig;
import no.nav.data.polly.test.TestConfig.MockFilter;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringData;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.ApplicationContext;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ApplicationListener;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static no.nav.data.polly.codelist.CodelistStaticService.getCodelist;
import static no.nav.data.polly.behandling.domain.sub.Pvk.convertPvk;
import static no.nav.data.polly.behandling.domain.sub.Lagringsbehov.convertLagringsbehov;

@ActiveProfiles("test")
@ExtendWith(WiremockExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, classes = {AppStarter.class, TestConfig.class})
@ContextConfiguration(initializers = {Initializer.class})
public abstract class IntegrationTestBase {

    protected static final UUID INFORMATION_TYPE_ID_1 = UUID.fromString("fe566351-da4d-43b0-a2e9-b09e41ff8aa7");
    protected static final String BEHANDLING_NAVN_1 = "Saksbehandling";
    protected static final UUID BEHANDLING_ID_1 = UUID.fromString("60db8589-f383-4405-82f1-148b0333899b");
    protected static final UUID BEHANDLING_ID_2 = UUID.fromString("0045b96b-8af8-4b1f-8bc5-81a6bde8506d");
    protected static final UUID DATABEHANDLER_ID_1 = UUID.fromString("106045a5-582f-4214-a2f4-14bd758e70e2");
    protected static final String BEHANDLINGSAKTIVITET_CODE1 = "KONTROLL";
    protected static final String BEHANDLINGSAKTIVITET_CODE2 = "AAP";
    protected static final String INFORMATION_TYPE_NAME = "Sivilstand";

    private static final PostgreSQLContainer postgreSQLContainer = new PostgreSQLContainer("postgres:11.3");
    @Autowired
    protected TransactionTemplate transactionTemplate;
    @Autowired
    protected InformationTypeRepository informationTypeRepository;
    @Autowired
    protected BehandlingRepository behandlingRepository;
    @Autowired
    protected DpProcessRepository dpProcessRepository;
    @Autowired
    protected PolicyRepository policyRepository;
    @Autowired
    protected UtleveringRepository utleveringRepository;
    @Autowired
    protected DocumentRepository documentRepository;
    @Autowired
    protected DatabehandlerRepository databehandlerRepository;
    @Autowired
    protected GenericStorageRepository genericStorageRepository;
    @Autowired
    protected AuditVersionRepository auditRepository;
    @Autowired(required = false)
    private TeamcatTeamClient teamcatTeamClient;

    static {
        postgreSQLContainer.start();
    }

    private final Map<String, Behandling> behandling = new HashMap<>();
    private InformationType informationType;

    @BeforeEach
    public void setUpAbstract() {
        CodelistStub.initializeCodelist();
        mockTerms();
        mockTeams();
        delete();
    }

    @AfterEach
    public void teardownAbstract() {
        delete();
        CollectorRegistry.defaultRegistry.clear();
        MockFilter.clearUser();
    }

    private void delete() {
        genericStorageRepository.deleteAll();
        utleveringRepository.deleteAll();
        documentRepository.deleteAll();
        policyRepository.deleteAll();
        informationTypeRepository.deleteAll();
        behandlingRepository.deleteAll();
        dpProcessRepository.deleteAll();
        databehandlerRepository.deleteAll();
    }

    protected List<Policy> createAndSavePolicy(int rows) {
        return createAndSavePolicy(rows, (i, p) -> {
        });
    }

    protected List<Policy> createAndSavePolicy(int rows, BiConsumer<Integer, Policy> callback) {
        return IntStream.range(0, rows).mapToObj(i -> {
            Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
            callback.accept(i, policy);
            // Optimistisk låsing: save() returnerer en ny managed instans med oppdatert version,
            // og den må brukes videre. Prosessen lagres ikke på nytt her - den er allerede lagret,
            // og en ny save av den cachede (detached) instansen ville gitt StaleObjectStateException.
            return policyRepository.save(policy);
        }).collect(Collectors.toList());
    }

    protected Policy createAndSavePolicy(String purpose, InformationType informationType) {
        Policy policy = createPolicy(purpose, "BRUKER", List.of(createLegalBasis()));
        policy.setInformationType(informationType);
        return addPolicy(createAndSaveBehandling(purpose), policy);
    }

    protected Policy addPolicy(Behandling behandling, Policy policy) {
        behandling.addPolicy(policy);
        return policyRepository.save(policy);
    }

    protected Policy createPolicy(String purpose, String subjectCategory, List<LegalBasis> legalBases) {
        return Policy.builder()
                .data(PolicyData.builder()
                        .purpose(purpose)
                        .legalBasesUse(LegalBasesUse.DEDICATED_LEGAL_BASES)
                        .subjectCategories(List.of(subjectCategory))
                        .legalBases(legalBases)
                        .documentIds(List.of(UUID.fromString("fc32176b-dbee-42be-b16f-eaddd483bf77")))
                        .build())
                .build();
    }

    protected InformationType createInformationType(UUID id, String name, String sensitivity, String system, String category, String source) {
        InformationType informationType = InformationType.builder()
                .id(id)
                .termId("term")
                .data(InformationTypeData.builder()
                        .name(name)
                        .description("desc")
                        .sensitivity(sensitivity)
                        .orgMaster(system)
                        .category(category)
                        .source(source)
                        .build())
                .build();
        informationType.preUpdate();
        return informationType;
    }

    protected InformationType createAndSaveInformationType() {
        if (informationType == null) {
            informationType = createAndSaveInformationType(INFORMATION_TYPE_ID_1, INFORMATION_TYPE_NAME);
        }
        return informationType;
    }

    protected InformationType createAndSaveInformationType(UUID id, String name) {
        return createAndSaveInformationType(id, name, "POL");
    }

    protected InformationType createAndSaveInformationType(String name, String sensitivity) {
        return createAndSaveInformationType(UUID.randomUUID(), name, sensitivity);
    }

    protected InformationType createAndSaveInformationType(UUID id, String name, String sensitivity) {
        InformationType informationType = createInformationType(id, name, sensitivity, "TPS", "PERSONALIA", "SKATT");
        return informationTypeRepository.save(informationType);
    }

    protected InformationType createInformationType(String name, String sensitivity, String system, String category, String source) {
        return createInformationType(UUID.randomUUID(), name, sensitivity, system, category, source);
    }

    protected Behandling createBehandling(String navn, String behandlingsaktivitet, String nomAvdelingId, String linja, List<LegalBasis> behandlingsgrunnlag,
            String system, String fellesBehandlingsansvarlig) {
        return behandlingRepository.save(Behandling.builder()
                .behandlingsNivaa(BehandlingsNivaa.VANLIG)
                .data(BehandlingData.builder()
                        .navn(navn)
                        .enBehandlingsaktivitet(behandlingsaktivitet)
                        .gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now())
                        .organisering(Organisering.builder()
                                .department(nomAvdelingId)
                                .nomAvdelingId(nomAvdelingId)
                                .nomAvdelingNavn(CodelistResponse.buildFrom(getCodelist(ListName.DEPARTMENT, nomAvdelingId)).getShortName())
                                .linja(List.of(linja))
                                .team(List.of("ProductTeam"))
                                .system(List.of(system))
                                .build())
                        .fellesBehandlingsansvarlig(fellesBehandlingsansvarlig)
                        .kiBruk(KiBruk.builder().gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now()).build())
                        .behandlingsgrunnlag(behandlingsgrunnlag)
                        .databehandling(Databehandling.builder().benyttesDatabehandler(true).build())
                        .build())
                .build());
    }

    protected DpProcess createDpProcess(String department, String linja, String system,
            String fellesBehandlingsansvarlig) {
        return dpProcessRepository.save(DpProcess.builder()
                .data(DpProcessData.builder()
                        .name("dpnavn")
                        .start(LocalDate.now()).end(LocalDate.now())
                        .affiliation(Organisering.builder()
                                .department(department)
                                .nomAvdelingId(department)
                                .nomAvdelingNavn(CodelistResponse.buildFrom(getCodelist(ListName.DEPARTMENT, department)).getShortName())
                                .linja(List.of(linja))
                                .team(List.of("ProductTeam"))
                                .system(List.of(system))
                                .build())
                        .externalProcessResponsible(fellesBehandlingsansvarlig)
                        .subDataProcessing(Databehandling.builder().benyttesDatabehandler(true).build()) // TODO: databehandling
                        .build())
                .build());
    }

    protected Behandling createAndSaveBehandling(String behandlingsaktivitet) {
        return behandling.computeIfAbsent(behandlingsaktivitet,
                (b) -> behandlingRepository
                        .save(Behandling.builder()
                                .behandlingsNivaa(BehandlingsNivaa.VANLIG)
                                .data(BehandlingData.builder()
                                        .navn("Auto_" + behandlingsaktivitet).enBehandlingsaktivitet(behandlingsaktivitet)
                                        .formal("behandling description")
                                        .ytterligereBeskrivelse("additional description")
                                        .organisering(organiseringRequest().convertToOrganisering())
                                        .fellesBehandlingsansvarlig("SKATT")
                                        .gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now()).etBehandlingsgrunnlag(createLegalBasis())
                                        .brukerAlleOpplysningstyper(true)
                                        .helautomatiskBehandling(true)
                                        .benyttesProfilering(true)
                                        .databehandling(DatabehandlingRequest.convertToDatabehandlingNullSafe(databehandlingRequest()))
                                        .kiBruk(kiBrukRequest().convertToKiBruk())
                                        .lagringsbehov(convertLagringsbehov(lagringsbehovRequest()))
                                        .pvk(convertPvk(pvkRequest()))
                                        .status(BehandlingsStatus.UNDER_ARBEID)
                                        .build())
                                .build()));
    }

    protected OrganiseringRequest organiseringRequest() {
        return OrganiseringRequest.builder()
                .team(List.of("teamid1"))
                .system(List.of("PESYS"))
                .department("DEP")
                .nomAvdelingId("DEP")
                .nomAvdelingNavn(CodelistResponse.buildFrom(getCodelist(ListName.DEPARTMENT, "DEP")).getShortName())
                .enLinja("SUBDEP")
                .build();
    }

    protected PvkRequest pvkRequest() {
        return PvkRequest.builder().behovForPvk(true)
                .referanseTilPvk("ref123").annenBegrunnelse("default")
                .enBegrunnelseForIngenPvk(IngenPvkArsak.INGEN_NY_TEKNOLOGI)
                .innfortINav(true).risikoeier("A123457")
                .risikoeierAnsvar("teamlead").build();
    }

    protected LagringsbehovRequest lagringsbehovRequest() {
        return LagringsbehovRequest.builder().omfattesAvLagringsVedtak(true).lagringstidMnd(24).lagresFra("Birth").referanse("ret desc").build();
    }

    protected KiBrukRequest kiBrukRequest() {
        return KiBrukRequest.builder()
                .benyttesKi(true)
                .gyldigFra(LocalDate.now().toString()).gyldigTil(LocalDate.now().toString())
                .build();
    }

    protected DatabehandlingRequest databehandlingRequest() {
        return DatabehandlingRequest.builder()
                .benyttesDatabehandler(true)
                .enDatabehandler(DATABEHANDLER_ID_1.toString())
                .build();
    }

    protected DatabehandlerRequest createDatabehandlerRequest() {
        return DatabehandlerRequest.builder()
                .navn("navn")
                .avtalereferanse("avtalereferanse")
                .avtaleeier("A123456")
                .leggTilFagansvarlig("A123456")
                .leggTilFagansvarlig("A123457")
                .merknad("merknad")

                .behandlingUtenforEuEos(true)
                .overforingsgrunnlagUtenforEuEos("OTHER")
                .overforingsgrunnlagUtenforEuEosAnnet("reason")
                .leggTilLandDataOverforesTil("FJI")
                .build();
    }

    protected Utlevering createUtlevering(String mottakerCode, String gdpr, String nationalLaw) {
        return Utlevering.builder()
                .data(UtleveringData.builder()
                        .ytterligereBeskrivelse("disc desc")
                        .mottaker(mottakerCode)
                        .formal("recipient purpose")
                        .gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now())
                        .leggTilBehandlingsgrunnlag(createLegalBasis(gdpr, nationalLaw, "§ 2-1"))
                        .build())
                .build();
    }

    protected Document createDocument(String subjectCategory, UUID informationTypeId) {
        return Document.builder()
                .data(DocumentData.builder()
                        .name("doc name")
                        .description("doc desc")
                        .informationTypes(List.of(InformationTypeUse.builder()
                                .informationTypeId(informationTypeId)
                                .subjectCategories(List.of(subjectCategory))
                                .build()))
                        .build())
                .build();
    }

    protected LegalBasisRequest createLegalBasisRequest() {
        return LegalBasisRequest.builder().gdpr("ART61A").nationalLaw("FTRL").description("§ 2-1").build();
    }

    protected LegalBasis createLegalBasis(String gdpr, String nationalLaw, String description) {
        return LegalBasis.builder().gdpr(gdpr).nationalLaw(nationalLaw).description(description).build();
    }

    protected LegalBasis createLegalBasis() {
        return createLegalBasisRequest().convertToDomain();
    }

    protected LegalBasisResponse legalBasisResponse() {
        return createLegalBasis().convertToResponse();
    }

    protected BehandlingResponseBuilder behandlingResponseBuilder(UUID behandlingId) {
        return BehandlingResponse.builder()
                .id(behandlingId)
                .navn("Auto_" + BEHANDLINGSAKTIVITET_CODE1)
                .formal("behandling description")
                .ytterligereBeskrivelse("additional description")
                .behandlingsaktivitet(List.of(CodelistResponse.buildFrom(getCodelist(ListName.PURPOSE, BEHANDLINGSAKTIVITET_CODE1))))
                .organisering(organiseringResponse())
                .fellesBehandlingsansvarlig(CodelistResponse.buildFrom(getCodelist(ListName.THIRD_PARTY, "SKATT")))
                .gyldigFra(LocalDate.now())
                .gyldigTil(LocalDate.now())
                .etBehandlingsgrunnlag(legalBasisResponse())
                .brukerAlleOpplysningstyper(true)
                .helautomatiskBehandling(true)
                .benyttesProfilering(true)
                .kiBruk(KiBruk.builder().benyttesKi(true).gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now()).build())
                .databehandling(databehandlingResponse())
                .lagringsbehov(lagringsbehovResponse())
                .pvk(pvkResponse())
                .status(BehandlingsStatus.UNDER_ARBEID)
                .behandlingsNivaa(BehandlingsNivaa.VANLIG)
                ;
    }

    protected OrganiseringResponse organiseringResponse() {
        return OrganiseringResponse.builder()
                .department(CodelistResponse.buildFrom(getCodelist(ListName.DEPARTMENT, "DEP")))
                .nomAvdelingId("DEP")
                .nomAvdelingNavn(CodelistResponse.buildFrom(getCodelist(ListName.DEPARTMENT, "DEP")).getShortName())
                .seksjoner(List.of())
                .fylker(List.of())
                .navKontorer(List.of())
                .enLinja(CodelistResponse.buildFrom(getCodelist(ListName.SUB_DEPARTMENT, "SUBDEP")))
                .etTeam("teamid1")
                .etSystem(CodelistResponse.buildFrom(getCodelist(ListName.SYSTEM, "PESYS")))
                .build();
    }

    protected DatabehandlingResponse databehandlingResponse() {
        return DatabehandlingResponse.builder()
                .benyttesDatabehandler(true)
                .enDatabehandler(DATABEHANDLER_ID_1)
                .build();
    }

    protected LagringsbehovResponse lagringsbehovResponse() {
        return LagringsbehovResponse.builder()
                .omfattesAvLagringsVedtak(true)
                .lagringstidMnd(24)
                .lagresFra("Birth")
                .referanse("ret desc")
                .build();
    }

    protected DpRetentionResponse dpRetentionResponse() {
        return DpRetentionResponse.builder()
                .retentionMonths(24)
                .retentionStart("Birth")
                .build();
    }

    protected PvkResponse pvkResponse() {
        return PvkResponse.builder()
                .behovForPvk(true)
                .referanseTilPvk("ref123")
                .annenBegrunnelse("default")
                .enBegrunnelseForIngenPvk(IngenPvkArsak.INGEN_NY_TEKNOLOGI)
                .innfortINav(true)
                .risikoeier("A123457")
                .risikoeierAnsvar("teamlead")
                .build();
    }

    private void mockTerms() {
        CatalogTerm termOne = CatalogTerm.builder().id("term").term("new term").description("description").build();
        CatalogTerm termTwo = CatalogTerm.builder().id("term2").term("term old").description("description").build();
        WireMock.stubFor(get("/termcatalog/term/search?term_name=term")
                .willReturn(okJson(JsonUtils.toJson(List.of(termOne, termTwo)))));

        WireMock.stubFor(get("/termcatalog/term/term").willReturn(okJson(JsonUtils.toJson(List.of(termOne)))));
    }

    private void mockTeams() {
        // TeamcatMocks.mock() in WiremockExtension.beforeEach already stubs /teamcat/team with teamid1.
        // Invalidate Caffeine cache so TeamcatTeamClient reloads from the fresh WireMock stubs.
        if (teamcatTeamClient != null) {
            teamcatTeamClient.invalidateCache();
        }
    }

    public static class Initializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

        @Override
        public void initialize(ConfigurableApplicationContext configurableApplicationContext) {
            configurableApplicationContext.addApplicationListener(new AppListener()); 
            TestPropertyValues.of(
                    "spring.datasource.url=" + postgreSQLContainer.getJdbcUrl(),
                    "spring.datasource.username=" + postgreSQLContainer.getUsername(),
                    "spring.datasource.password=" + postgreSQLContainer.getPassword(),
                    "spring.main.lazy-initialization=false",
                    "wiremock.server.port=" + WiremockExtension.port()
            ).applyTo(configurableApplicationContext.getEnvironment());
        }
    }
    
    /*
     * Dette er et lite vakkert men nødvendig hæck. Ellers er det ikke sikkert AuditVersionListener.setRepo blir kalt. JpaConfig har kode som kaller
     * AuditVersionListener.setRepo. Men i test er det av ukjent grunn ikke alltid den koden er kjørt før testene kjøres (ca. 2 av 3 ganger), noe som resulterer
     * i NPE. Hæcket må fjernes når det ikke trengs lenger, siden dette er oppførsel som skiller den fra prod (kan teoretisk medføre maskering av bugs).
     * TODO: Fjern dette hæcket når det ikke trengs lenger.
     */
    public static class AppListener implements ApplicationListener<ContextRefreshedEvent> {
    @Override
        public void onApplicationEvent(ContextRefreshedEvent event) {
            ApplicationContext ctx = event.getApplicationContext();
            AuditVersionListener.setRepo(ctx.getBean(AuditVersionRepository.class));
            new SpringUtils().setApplicationContext(ctx);
        }
    }
    
}
