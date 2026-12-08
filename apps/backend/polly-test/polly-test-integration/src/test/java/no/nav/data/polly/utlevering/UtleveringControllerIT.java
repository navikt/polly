package no.nav.data.polly.utlevering;

import no.nav.data.polly.IntegrationTestBase;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.document.domain.Document;
import no.nav.data.polly.document.domain.DocumentData;
import no.nav.data.polly.document.domain.DocumentData.InformationTypeUse;
import no.nav.data.polly.document.dto.DocumentInfoTypeUseResponse;
import no.nav.data.polly.document.dto.DocumentResponse;
import no.nav.data.polly.informationtype.domain.InformationType;
import no.nav.data.polly.informationtype.dto.InformationTypeShortResponse;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;
import no.nav.data.polly.utlevering.UtleveringController.UtleveringPage;
import no.nav.data.polly.utlevering.UtleveringController.UtleveringSummaryPage;
import no.nav.data.polly.utlevering.dto.UtleveringRequest;
import no.nav.data.polly.utlevering.dto.UtleveringResponse;
import no.nav.data.polly.utlevering.dto.UtleveringUtenforEuEosRequest;
import no.nav.data.polly.utlevering.dto.UtleveringUtenforEuEosResponse;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import no.nav.data.polly.test.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static no.nav.data.common.utils.StreamUtils.get;
import static org.assertj.core.api.Assertions.assertThat;

class UtleveringControllerIT extends IntegrationTestBase {

    @Autowired
    private TestRestTemplate restTemplate;
    private Document document;

    @Test
    void createAndGetUtlevering() {
        var utlevering = createUtleveringArbeidsgiverWithInformationType();
        var resp = restTemplate.getForEntity("/utlevering/{id}", UtleveringResponse.class, utlevering.getId());

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertResponse(resp);
    }

    private UtleveringResponse createUtleveringArbeidsgiverWithInformationType() {
        document = createAndSaveDocument();
        var req = buildUtlevering("ARBEIDSGIVER");
        req.setDokumentId(document.getId().toString());
        var resp = restTemplate.postForEntity("/utlevering", req, UtleveringResponse.class);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertResponse(resp);
        return resp.getBody();
    }

    private void assertResponse(ResponseEntity<UtleveringResponse> resp) {
        InformationType infoType = createAndSaveInformationType();
        var utleveringResponse = resp.getBody();
        assertThat(utleveringResponse).isNotNull();
        assertThat(utleveringResponse.getChangeStamp()).isNotNull();
        utleveringResponse.setChangeStamp(null);

        InformationTypeShortResponse infoTypeRes = new InformationTypeShortResponse(infoType.getId(), infoType.getData().getName(),
                CodelistStaticService.getCodelistResponse(ListName.SENSITIVITY, infoType.getData().getSensitivity()));

       CodelistResponse avdeling = CodelistStaticService.getCodelistResponse(ListName.DEPARTMENT, "DEP");

        assertThat(utleveringResponse).isEqualTo(UtleveringResponse.builder()
                .id(utleveringResponse.getId())
                // Optimistisk låsing: version følger med i responsen
                .version(utleveringResponse.getVersion())
                .navn("disc name")
                .ytterligereBeskrivelse("disc desc")
                .mottaker(CodelistStaticService.getCodelistResponse(ListName.THIRD_PARTY, utleveringResponse.getMottaker().getCode()))
                .formal("recipient purpose")
                .gyldigFra(LocalDate.now())
                .gyldigTil(LocalDate.now())
                .leggTilBehandlingsgrunnlag(legalBasisResponse())
                .team(List.of())
                .avdeling(avdeling)
                .dokumentId(document.getId())
                .dokument(DocumentResponse.builder()
                        .id(document.getId())
                        .version(document.getVersion())
                        .name(document.getData().getName())
                        .description(document.getData().getDescription())
                        .informationTypes(List.of(DocumentInfoTypeUseResponse.builder()
                                .informationTypeId(infoTypeRes.getId())
                                .informationType(infoTypeRes)
                                .subjectCategory(CodelistStaticService.getCodelistResponse(ListName.SUBJECT_CATEGORY, "BRUKER")).build()))
                        .build())
                .opplysningstypIder(List.of())
                .behandlingIder(List.of())
                .utenforEuEos(UtleveringUtenforEuEosResponse.builder()
                        .utleveresPersonopplysningerUtenforEuEos(true)
                        .leggTilLand("DNK")
                        .trygdeavtalereferanse("abroadref")
                        .trygdeomrade("Pesys")
                        .build())
                .unntakTaushetspliktVurdert(utleveringResponse.getUnntakTaushetspliktVurdert())
                .unntakTaushetspliktBeskrivelse(utleveringResponse.getUnntakTaushetspliktBeskrivelse())
                .build());
    }

    @Test
    void getAllUtlevering() {
        restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
        restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
        ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering", UtleveringPage.class);

        assertUtleveringer(resp, 2);
    }

    @Test
    void getAllUtleveringSummary() {
        var behandling = createAndSaveBehandling(BEHANDLINGSAKTIVITET_CODE1);
        UtleveringRequest request = buildUtlevering();
        request.setBehandlingIder(List.of(behandling.getId().toString()));
        var u1 = restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
        restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
        var resp = restTemplate.getForEntity("/utlevering/summary", UtleveringSummaryPage.class);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getContent()).hasSize(2);
        var u1Res = get(resp.getBody().getContent(), u -> u.getId().equals(u1.getBody().getId()));
        assertThat(u1Res.getBehandlinger()).hasSize(1);
        assertThat(u1Res.getBehandlinger().get(0).getBehandlingsaktivitet().get(0).getCode()).isEqualTo(BEHANDLINGSAKTIVITET_CODE1);
        assertThat(u1Res.getBehandlingsgrunnlagAntall()).isEqualTo(1);
    }

    @Test
    void searchUtlevering() {
        restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
        ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering/search/{string}", UtleveringPage.class, "disc name");

        assertUtleveringer(resp, 1);
    }

    @Nested
    class GetByField {

        @Test
        void getUtleveringByInfoTypeIdViaDocument() {
            restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
            createUtleveringArbeidsgiverWithInformationType();
            UUID informationTypeId = document.getData().getInformationTypes().get(0).getInformationTypeId();
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?opplysningstypeId={infoTypeId}", UtleveringPage.class, informationTypeId);

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByInfoTypeId() {
            InformationType infoType = createAndSaveInformationType();
            UtleveringRequest request = buildUtlevering();
            request.setOpplysningstypIder(List.of(infoType.getId().toString()));
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);

            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?opplysningstypeId={infoTypeId}", UtleveringPage.class, infoType.getId());

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByMottaker() {
            restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
            var utlevering = createUtleveringArbeidsgiverWithInformationType();
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?mottaker={mottaker}", UtleveringPage.class, utlevering.getMottaker().getCode());

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByDokumentId() {
            createUtleveringArbeidsgiverWithInformationType();
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?dokumentId={docId}", UtleveringPage.class, document.getId());

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByBehandling() {
            var behandling = createAndSaveBehandling(BEHANDLINGSAKTIVITET_CODE1);
            UtleveringRequest request = buildUtlevering();
            request.setBehandlingIder(List.of(behandling.getId().toString()));
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?behandlingId={behandlingId}", UtleveringPage.class, behandling.getId());

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByIngenBehandlingsgrunnlag() {
            UtleveringRequest request = buildUtlevering();
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
            request.setBehandlingsgrunnlag(List.of());
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering?ingenBehandlingsgrunnlag=true", UtleveringPage.class);

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByTeam() {
            UtleveringRequest request = buildUtlevering();
            request.setTeam(List.of("team1"));
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
            restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering/team/{team}", UtleveringPage.class, "team1");

            assertUtleveringer(resp, 1);
        }

        @Test
        void getUtleveringByNomAvdelingId() {
            UtleveringRequest request = buildUtlevering();
            request.setNomAvdelingId("nom-avdeling-1");
            restTemplate.postForEntity("/utlevering", request, UtleveringResponse.class);
            restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
            ResponseEntity<UtleveringPage> resp = restTemplate.getForEntity("/utlevering/avdeling/{avdeling}", UtleveringPage.class, "nom-avdeling-1");

            assertUtleveringer(resp, 1);
        }
    }

    @Test
    void createUtleveringValidationError() {

        var resp = restTemplate
                .postForEntity("/utlevering", UtleveringRequest.builder().ytterligereBeskrivelse("newdisclosure").mottaker("SKATT").formal("AAP")
                        .leggTilBehandlingsgrunnlag(LegalBasisRequest.builder().gdpr("6a").nationalLaw("eksisterer-ikke").description("desc").build())
                        .build(), String.class);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(resp.getBody()).contains("behandlingsgrunnlag[0].nationalLaw: EKSISTERER-IKKE code not found in codelist NATIONAL_LAW");
    }

    @Test
    void updateUtlevering() {
        var doc = createAndSaveDocument();
        UtleveringRequest create = buildUtlevering();
        create.setDokumentId(doc.getId().toString());

        ResponseEntity<UtleveringResponse> resp = restTemplate.postForEntity("/utlevering", create, UtleveringResponse.class);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getDokumentId()).isEqualTo(doc.getId());

        String id = resp.getBody().getId().toString();
        var docUpdate = createAndSaveDocument();
        UtleveringRequest update = buildUtlevering();
        update.setId(id);
        update.setDokumentId(docUpdate.getId().toString());

        resp = restTemplate.exchange("/utlevering/{id}", HttpMethod.PUT, new HttpEntity<>(update), UtleveringResponse.class, id);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getDokumentId()).isEqualTo(docUpdate.getId());
    }

    @Test
    void updateUtleveringValidationError() {
        ResponseEntity<UtleveringResponse> resp = restTemplate.postForEntity("/utlevering", buildUtlevering(), UtleveringResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(resp.getBody()).isNotNull();

        String id = resp.getBody().getId().toString();
        UtleveringRequest request2 = buildUtlevering();
        request2.setId(id);
        request2.setMottaker("error");

        var response = restTemplate.exchange("/utlevering/{id}", HttpMethod.PUT, new HttpEntity<>(request2), String.class, id);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody()).contains("fieldIsInvalidCodelist -- mottaker: ERROR code not found in codelist THIRD_PARTY");
    }

    private void assertUtleveringer(ResponseEntity<UtleveringPage> resp, int i) {
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        UtleveringPage utleveringPage = resp.getBody();
        assertThat(utleveringPage).isNotNull();

        assertThat(utleveringPage.getContent()).hasSize(i);
    }

    private UtleveringRequest buildUtlevering() {
        return buildUtlevering("SKATTEETATEN");
    }

    private UtleveringRequest buildUtlevering(String mottaker) {
        return UtleveringRequest.builder()
                .navn("disc name")
                .ytterligereBeskrivelse("disc desc")
                .mottaker(mottaker)
                .formal("recipient purpose")
                .gyldigFra(LocalDate.now().toString())
                .gyldigTil(LocalDate.now().toString())
                .team(List.of())
                .avdeling("DEP")
                .leggTilBehandlingsgrunnlag(createLegalBasisRequest())
                .utenforEuEos(UtleveringUtenforEuEosRequest.builder()
                        .utleveresPersonopplysningerUtenforEuEos(true)
                        .leggTilLand("DNK")
                        .trygdeomrade("Pesys")
                        .trygdeavtalereferanse("abroadref")
                        .build())
                .unntakTaushetspliktVurdert(true)
                .unntakTaushetspliktBeskrivelse("Test Aheve")
                .build();
    }

    private Document createAndSaveDocument() {
        InformationType infoType = createAndSaveInformationType();
        var document = Document.builder()
                .data(DocumentData.builder()
                        .name("doc 1")
                        .description("desc")
                        .informationTypes(List.of(InformationTypeUse.builder().  informationTypeId(infoType.getId()).subjectCategories(List.of("BRUKER")).build()))
                        .build())
                .build();
        return documentRepository.save(document);
    }
}
