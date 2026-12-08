package no.nav.data.polly.behandling;

import no.nav.data.common.mail.MailTask;
import no.nav.data.common.storage.domain.GenericStorage;
import no.nav.data.common.storage.domain.StorageType;
import no.nav.data.common.utils.MdcUtils;
import no.nav.data.polly.IntegrationTestBase;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingData;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.dto.BehandlingRevisionRequest;
import no.nav.data.polly.behandling.dto.BehandlingRevisionRequest.BehandlingSelection;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import no.nav.data.polly.test.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class BehandlingRevisionIT extends IntegrationTestBase {

    @Autowired
    TestRestTemplate template;


    BehandlingRevisionRequest req = BehandlingRevisionRequest.builder()
            .behandlingSelection(BehandlingSelection.ALL)
            .revisjonsBegrunnelse("needs revision")
            .build();

    @Test
    void revisionAll() {
        MdcUtils.setUser("A123456 - Name");
        Behandling behandlingOne = createBehandling();
        createBehandling();
        MdcUtils.setUser("A123457 - Name");
        createBehandling();

        var resp = template.postForEntity("/behandling/revision", req, Void.class);

        assertResponse(resp, behandlingOne.getId(), req.getRevisjonsBegrunnelse());
        assertTasks(2);
    }

    @Test
    void revisionOne() {
        MdcUtils.setUser("A123456 - Name");
        Behandling behandlingOne = createBehandling();
        MdcUtils.setUser("A123457 - Name");
        Behandling behandlingTwo = createBehandling();

        req.setBehandlingId(behandlingOne.getId());
        req.setBehandlingSelection(BehandlingSelection.ONE);
        var resp = template.postForEntity("/behandling/revision", req, Void.class);

        assertResponse(resp, behandlingOne.getId(), req.getRevisjonsBegrunnelse());
        assertThat(behandlingRepository.findById(behandlingTwo.getId()).orElseThrow().getData().getStatus()).isEqualTo(BehandlingsStatus.FERDIG);
        assertTasks(1);
    }

    @Test
    void revisionProductArea() {
        MdcUtils.setUser("A123456 - Name");
        Behandling behandlingOne = createBehandling();
        behandlingOne.getData().setOrganisering(Organisering.builder().team(List.of("xteamR")).build());
        behandlingRepository.save(behandlingOne);
        MdcUtils.setUser("A123457 - Name");
        Behandling behandlingTwo = createBehandling();

        req.setProductAreaId("productarea1");
        req.setBehandlingSelection(BehandlingSelection.PRODUCT_AREA);
        var resp = template.postForEntity("/behandling/revision", req, Void.class);

        assertResponse(resp, behandlingOne.getId(), req.getRevisjonsBegrunnelse());
        assertThat(behandlingRepository.findById(behandlingTwo.getId()).orElseThrow().getData().getStatus()).isEqualTo(BehandlingsStatus.FERDIG);
        assertTasks(1);
    }

    @Test
    void revisionDepartment() {
        MdcUtils.setUser("A123456 - Name");
        Behandling behandlingOne = createBehandling();
        behandlingOne.getData().setOrganisering(Organisering.builder().department("DEP").nomAvdelingId("DEP").nomAvdelingNavn("dep").build());
        behandlingRepository.save(behandlingOne);
        MdcUtils.setUser("A123457 - Name");
        Behandling behandlingTwo = createBehandling();

        req.setDepartment("DEP");
        req.setBehandlingSelection(BehandlingSelection.DEPARTMENT);
        var resp = template.postForEntity("/behandling/revision", req, Void.class);

        assertResponse(resp, behandlingOne.getId(), req.getRevisjonsBegrunnelse());
        assertThat(behandlingRepository.findById(behandlingTwo.getId()).orElseThrow().getData().getStatus()).isEqualTo(BehandlingsStatus.FERDIG);
        assertTasks(1);
    }

    private void assertResponse(ResponseEntity<Void> resp, UUID id, String revisjonsBegrunnelse) {
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);

        var behandling = behandlingRepository.findById(id).orElseThrow();
        assertThat(behandling.getData().getStatus()).isEqualTo(BehandlingsStatus.TRENGER_REVISJON);
        assertThat(behandling.getData().getRevisjonsBegrunnelse()).isEqualTo(revisjonsBegrunnelse);
    }

    private void assertTasks(int expected) {
        List<GenericStorage> tasks = genericStorageRepository.findAllByType(StorageType.MAIL_TASK);
        assertThat(tasks).hasSize(expected);
        tasks.forEach(taskStorage -> {
            MailTask task = taskStorage.getDataObject(MailTask.class);
            assertThat(task.getTo()).isEqualTo("email@norge.no");
            assertThat(task.getSubject()).isNotNull();
            assertThat(task.getBody()).isNotNull();
        });
    }

    private Behandling createBehandling() {
        return behandlingRepository.save(Behandling.builder()
                .data(BehandlingData.builder()
                        .navn("Name")
                        .enBehandlingsaktivitet(BEHANDLINGSAKTIVITET_CODE1)
                        .gyldigFra(LocalDate.now()).gyldigTil(LocalDate.now())
                        .status(BehandlingsStatus.FERDIG)
                        .build())
                .build());
    }
}
