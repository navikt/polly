package no.nav.data.polly.locking;

import no.nav.data.polly.IntegrationTestBase;
import no.nav.data.polly.databehandler.dto.DatabehandlerRequest;
import no.nav.data.polly.databehandler.dto.DatabehandlerResponse;
import no.nav.data.polly.informationtype.dto.InformationTypeRequest;
import no.nav.data.polly.informationtype.dto.InformationTypeResponse;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.sub.OrganiseringRequest;
import no.nav.data.polly.test.TestRestTemplate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifiserer ekte optimistisk låsing: to oppdateringer basert på samme leste versjon.
 * Den første skal gå bra, den andre skal gi HTTP 409 CONFLICT.
 */
class OptimisticLockingIT extends IntegrationTestBase {

    @Autowired
    private TestRestTemplate restTemplate;

    @Test
    void behandlingUpdateWithStaleVersionGives409() {
        ResponseEntity<BehandlingResponse> created = restTemplate
                .postForEntity("/behandling", BehandlingRequest.builder().navn("lockbehandling").enBehandlingsaktivitet("AAP").build(), BehandlingResponse.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody()).isNotNull();

        String id = created.getBody().getId().toString();
        Integer versionReadByBothClients = created.getBody().getVersion();
        assertThat(versionReadByBothClients).isNotNull();

        // Klient A oppdaterer med versjonen begge leste -> OK
        BehandlingRequest updateA = BehandlingRequest.builder().id(id).navn("lockbehandling").enBehandlingsaktivitet("AAP")
                .organisering(OrganiseringRequest.builder().department("dep").build())
                .version(versionReadByBothClients)
                .build();
        ResponseEntity<BehandlingResponse> respA = restTemplate
                .exchange("/behandling/{id}", HttpMethod.PUT, new HttpEntity<>(updateA), BehandlingResponse.class, id);
        assertThat(respA.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(respA.getBody()).isNotNull();
        // Hibernate har økt version, og klienten får den nye verdien tilbake
        assertThat(respA.getBody().getVersion()).isEqualTo(versionReadByBothClients + 1);

        // Klient B oppdaterer med den samme (nå utdaterte) versjonen -> 409
        BehandlingRequest updateB = BehandlingRequest.builder().id(id).navn("lockbehandling").enBehandlingsaktivitet("AAP")
                .organisering(OrganiseringRequest.builder().department("aot").build())
                .version(versionReadByBothClients)
                .build();
        ResponseEntity<String> respB = restTemplate
                .exchange("/behandling/{id}", HttpMethod.PUT, new HttpEntity<>(updateB), String.class, id);
        assertThat(respB.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        // Klient A sin endring skal ikke være overskrevet
        ResponseEntity<BehandlingResponse> after = restTemplate.getForEntity("/behandling/{id}", BehandlingResponse.class, id);
        assertThat(after.getBody()).isNotNull();
        assertThat(after.getBody().getOrganisering().getDepartment().getCode()).isEqualTo("DEP");
        assertThat(after.getBody().getVersion()).isEqualTo(versionReadByBothClients + 1);
    }

    @Test
    void databehandlerUpdateWithStaleVersionGives409() {
        ResponseEntity<DatabehandlerResponse> created = restTemplate
                .postForEntity("/databehandler", createDatabehandlerRequest(), DatabehandlerResponse.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody()).isNotNull();

        String id = created.getBody().getId().toString();
        Integer staleVersion = created.getBody().getVersion();
        assertThat(staleVersion).isNotNull();

        DatabehandlerRequest first = createDatabehandlerRequest();
        first.setId(id);
        first.setNavn("first update");
        first.setVersion(staleVersion);
        ResponseEntity<DatabehandlerResponse> resp1 = restTemplate
                .exchange("/databehandler/{id}", HttpMethod.PUT, new HttpEntity<>(first), DatabehandlerResponse.class, id);
        assertThat(resp1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp1.getBody()).isNotNull();
        assertThat(resp1.getBody().getVersion()).isEqualTo(staleVersion + 1);

        DatabehandlerRequest second = createDatabehandlerRequest();
        second.setId(id);
        second.setNavn("second update");
        second.setVersion(staleVersion);
        ResponseEntity<String> resp2 = restTemplate
                .exchange("/databehandler/{id}", HttpMethod.PUT, new HttpEntity<>(second), String.class, id);
        assertThat(resp2.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void informationTypeUpdateWithStaleVersionGives409() {
        var infoType = createAndSaveInformationType();
        String id = infoType.getId().toString();

        ResponseEntity<InformationTypeResponse> read = restTemplate
                .getForEntity("/informationtype/{id}", InformationTypeResponse.class, id);
        assertThat(read.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(read.getBody()).isNotNull();
        Integer staleVersion = read.getBody().getVersion();
        assertThat(staleVersion).isNotNull();

        InformationTypeRequest first = informationTypeRequest(id, "Navn A", staleVersion);
        ResponseEntity<InformationTypeResponse> resp1 = restTemplate
                .exchange("/informationtype/{id}", HttpMethod.PUT, new HttpEntity<>(first), InformationTypeResponse.class, id);
        assertThat(resp1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp1.getBody()).isNotNull();
        assertThat(resp1.getBody().getVersion()).isEqualTo(staleVersion + 1);

        InformationTypeRequest second = informationTypeRequest(id, "Navn B", staleVersion);
        ResponseEntity<String> resp2 = restTemplate
                .exchange("/informationtype/{id}", HttpMethod.PUT, new HttpEntity<>(second), String.class, id);
        assertThat(resp2.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void updateWithoutVersionIsStillAccepted() {
        // Bakoverkompatibilitet: klienter som ikke sender version får fortsatt utført oppdateringen,
        // men er kun beskyttet av Hibernate sin versjonssjekk ved flush.
        ResponseEntity<BehandlingResponse> created = restTemplate
                .postForEntity("/behandling", BehandlingRequest.builder().navn("noversionbehandling").enBehandlingsaktivitet("AAP").build(), BehandlingResponse.class);
        assertThat(created.getBody()).isNotNull();
        String id = created.getBody().getId().toString();

        BehandlingRequest update = BehandlingRequest.builder().id(id).navn("noversionbehandling").enBehandlingsaktivitet("AAP").build();
        ResponseEntity<BehandlingResponse> resp = restTemplate
                .exchange("/behandling/{id}", HttpMethod.PUT, new HttpEntity<>(update), BehandlingResponse.class, id);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    private InformationTypeRequest informationTypeRequest(String id, String name, Integer version) {
        return InformationTypeRequest.builder()
                .id(id)
                .name(name)
                .description("desc")
                .term("term")
                .sensitivity("POL")
                .orgMaster("TPS")
                .categories(java.util.List.of("PERSONALIA"))
                .sources(java.util.List.of("SKATT"))
                .keywords(java.util.List.of())
                .version(version)
                .build();
    }
}
