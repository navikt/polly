package no.nav.data.polly.dashboard;

import no.nav.data.polly.IntegrationTestBase;
import no.nav.data.polly.dashboard.dto.DashResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import no.nav.data.polly.test.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static no.nav.data.common.utils.StreamUtils.get;
import static org.assertj.core.api.Assertions.assertThat;

class DashboardIT extends IntegrationTestBase {

    @Autowired
    private TestRestTemplate restTemplate;

    @BeforeEach
    void setUp() {
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
        var p2 = createAndSaveBehandling(BEHANDLINGSAKTIVITET_CODE2);
        p2.getData().getPvk().setBehovForPvk(null);
        behandlingRepository.save(p2);
    }

    @Test
    void getDash() {
        ResponseEntity<DashResponse> resp = restTemplate.getForEntity("/dash", DashResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);

        DashResponse response = resp.getBody();
        assertThat(response).isNotNull();
        assertThat(get(response.getDepartments(), d -> d.getDepartment().equals("DEP")).getBehandlingerUnderArbeid()).isEqualTo(2L);
        assertThat(response.getAll().getBehandlingerUnderArbeid()).isEqualTo(2L);
    }

    @Test
    void getDashForProcessInProgress() {
        ResponseEntity<DashResponse> resp = restTemplate.getForEntity("/dash?filter=UNDER_ARBEID", DashResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);

        DashResponse response = resp.getBody();
        assertThat(response).isNotNull();
        assertThat(get(response.getDepartments(), d -> d.getDepartment().equals("DEP")).getBehandlingerUnderArbeid()).isEqualTo(2L);
        assertThat(response.getAll().getBehandlingerUnderArbeid()).isEqualTo(2L);
    }

}
