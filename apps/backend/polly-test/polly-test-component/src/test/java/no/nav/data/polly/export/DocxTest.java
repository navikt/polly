package no.nav.data.polly.export;

import lombok.SneakyThrows;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.polly.alert.AlertService;
import no.nav.data.polly.alert.dto.PolicyAlert;
import no.nav.data.polly.alert.dto.ProcessAlert;
import no.nav.data.polly.codelist.CodelistStub;
import no.nav.data.polly.codelist.commoncode.CommonCodeService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.export.domain.DocumentAccess;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.policy.domain.LegalBasesUse;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.domain.PolicyData;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingData;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.Databehandling;
import no.nav.data.polly.behandling.domain.sub.Pvk;
import no.nav.data.polly.behandling.domain.sub.Lagringsbehov;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.databehandler.domain.Databehandler;
import no.nav.data.polly.databehandler.domain.DatabehandlerData;
import no.nav.data.polly.databehandler.domain.repo.DatabehandlerRepository;
import no.nav.data.polly.teams.ResourceService;
import no.nav.data.polly.teams.TeamService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;


@Slf4j
@ExtendWith(MockitoExtension.class)
public class DocxTest {

    @Mock
    private AlertService alertService;
    @Mock
    private ResourceService resourceService;
    @Mock
    private TeamService teamService;
    @Mock
    private BehandlingRepository behandlingRepository;
    @Mock
    private DatabehandlerRepository databehandlerRepository;
    @Mock
    private CommonCodeService commonCodeService;
    @InjectMocks
    private BehandlingToDocx behandlingToDocx;

    UUID databehandlerId = UUID.fromString("f6749fdd-5e95-4507-bd83-b1720aca534e");
    Behandling behandling = createBehandling();

    @BeforeEach
    void setUp() {
        CodelistStub.initializeCodelist();
        lenient().when(resourceService.getResource(anyString())).thenReturn(Optional.empty());
        lenient().when(teamService.getTeam(anyString())).thenReturn(Optional.empty());
        lenient().when(databehandlerRepository.findAllById(List.of(databehandlerId))).thenReturn(List.of(
                Databehandler.builder()
                        .data(DatabehandlerData.builder()
                                .navn("Sky")
                                .avtalereferanse("2019-02-44.21")
                                .avtaleeier("A123456")
                                .leggTilFagansvarlig("A123457")
                                .merknad("Merknad")
                                .behandlingUtenforEuEos(true)
                                .overforingsgrunnlagUtenforEuEos("OTHER")
                                .overforingsgrunnlagUtenforEuEosAnnet("Usikker")
                                .leggTilLandDataOverforesTil("FJI")
                                .build())
                        .build()
        ));
    }

    @Test
    void createDocForBehandling() {
        mockAlert(behandling);
        var docx = behandlingToDocx.generateDocForBehandling(behandling, DocumentAccess.INTERNAL);
        assertThat(docx).isNotNull();
        write(docx);
    }

    @Test
    void createBatchDoc() {
        List<Behandling> behandlinger = List.of(createBehandling(), createBehandling(), createBehandling());
        behandlinger.forEach(this::mockAlert);
        when(behandlingRepository.findByBehandlingsaktivitet("AAP")).thenReturn(behandlinger);
        var docx = behandlingToDocx.generateDocFor(ListName.PURPOSE, "AAP",DocumentAccess.INTERNAL);
        assertThat(docx).isNotNull();
        write(docx);
    }

    @Test
    void testEmptyBehandling() {
        CodelistStub.initializeCodelist();
        BehandlingRequest req = new BehandlingRequest();
        req.setBehandlingsaktivitet(List.of("AAP"));
        req.setUpdate(false);
        req.format();

        Behandling beh = new Behandling().copyFieldsFrom(req);
        var docx = behandlingToDocx.generateDocForBehandling(beh,DocumentAccess.INTERNAL);
        assertThat(docx).isNotNull();
    }

    @Test
    void createDocForProductTeam() {
        List<Behandling> behandlinger = List.of(createBehandling(), createBehandling(), createBehandling());
        behandlinger.forEach(this::mockAlert);
        var docx = behandlingToDocx.generateDocForBehandlingList(behandlinger, "Product Team",DocumentAccess.INTERNAL);
        assertThat(docx).isNotNull();
        write(docx);
    }

    @SneakyThrows
    private void write(byte[] docx) {
        Path tempFile = Files.createTempFile("behandling", ".docx");
        //Path tempFile = Paths.get("/Users/s143147/behandling.docx");
        Files.write(tempFile, docx);
        log.info("Written to {}", tempFile.toAbsolutePath());
    }

    private void mockAlert(Behandling mockBehandling) {
        Policy policy = mockBehandling.getPolicies().iterator().next();
        when(alertService.checkAlertsForProcess(mockBehandling))
                .thenReturn(new ProcessAlert(mockBehandling.getId(), false,
                        List.of(new PolicyAlert(policy.getId(), null, false, false, false, true))));
    }

    private Behandling createBehandling() {
        return Behandling.builder()
                .data(BehandlingData.builder()
                        .navn("Saksbehandling")
                        .behandlingsnummer(245)
                        .enBehandlingsaktivitet("AAP")
                        .enBehandlingsaktivitet("KONTROLL")
                        .formal(
                                "At vero eos et accusamus et iusto odio dignissimos ducimus qui blanditiis praesentium voluptatum deleniti atque corrupti quos dolores et quas molestias excepturi sint occaecati cupiditate non provident, similique sunt in culpa qui officia deserunt mollitia animi, id est laborum et dolorum fuga.")
                        .behandlingsgrunnlag(List.of(
                                LegalBasis.builder().gdpr("ART61C").nationalLaw("FTRL").description("§ 1-1").build(),
                                LegalBasis.builder().gdpr("ART61A").nationalLaw("SAMTYKKE").description("Kapittel 4, siste ledd").build()
                        ))
                        .organisering(Organisering.builder()
                                .department("AOT")
                                .linja(List.of("PEN"))
                                .team(List.of("teamdatajegerne"))
                                .system(List.of("TPS", "PESYS"))
                                .build())
                        .brukerAlleOpplysningstyper(false)
                        .helautomatiskBehandling(true)
                        .benyttesProfilering(true)
                        .databehandling(Databehandling.builder()
                                .benyttesDatabehandler(true)
                                .databehandlere(List.of(databehandlerId))
                                .build())
                        .status(BehandlingsStatus.FERDIG)
                        .pvk(Pvk.builder()
                                .risikoeier("S145231")
                                .risikoeierAnsvar("teamleder")
                                .annenBegrunnelse("Standard grunnlag")
                                .referanseTilPvk("A-2019-04-23")
                                .behovForPvk(true)
                                .innfortINav(true)
                                .build())
                        .lagringsbehov(Lagringsbehov.builder()
                                .omfattesAvLagringsVedtak(true)
                                .lagringstidMnd(37)
                                .lagresFra("saksbehandling")
                                .referanse("Lovverket tilsier så")
                                .build())
                        .gyldigFra(LocalDate.now().minusDays(1))
                        .gyldigTil(LocalDate.now().plusMonths(1))
                        .build())

                .policies(Set.of(
                        Policy.builder()
                                .informationTypeName("Falsk identitet")
                                .data(PolicyData.builder()
                                        .legalBasesUse(LegalBasesUse.DEDICATED_LEGAL_BASES)
                                        .subjectCategories(List.of("BRUKER", "PARTNER"))
                                        .legalBases(List.of(
                                                LegalBasis.builder().gdpr("ART61C").nationalLaw("FTRL").description("§ 1-1").build()
                                        ))
                                        .build())
                                .build(),
                        Policy.builder()
                                .informationTypeName("Personnavn")
                                .data(PolicyData.builder()
                                        .legalBasesUse(LegalBasesUse.DEDICATED_LEGAL_BASES)
                                        .subjectCategories(List.of("ANDRE"))
                                        .legalBases(List.of(
                                                LegalBasis.builder().gdpr("ART61C").nationalLaw("FTRL").description("§ 1-1").build(),
                                                LegalBasis.builder().gdpr("ART61A").nationalLaw("SAMTYKKE").description("Kapittel 4, siste ledd").build()
                                        ))
                                        .build())
                                .build()
                ))

                .build();
    }
}
