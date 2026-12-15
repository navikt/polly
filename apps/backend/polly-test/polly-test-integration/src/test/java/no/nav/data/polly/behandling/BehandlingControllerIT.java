package no.nav.data.polly.behandling;

import com.nimbusds.jwt.JWTClaimsSet.Builder;
import no.nav.data.common.security.azure.AzureConstants;
import no.nav.data.common.security.azure.AzureUserInfo;
import no.nav.data.common.utils.MdcUtils;
import no.nav.data.polly.IntegrationTestBase;
import no.nav.data.polly.behandling.BehandlingReadController.BehandlingPage;
import no.nav.data.polly.behandling.BehandlingReadController.LastEditedPage;
import no.nav.data.polly.behandling.BehandlingStateController.BehandlingShortPage;
import no.nav.data.polly.behandling.dto.BehandlingCountResponse;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.behandling.dto.BehandlingRequestValidator;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingField;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingState;
import no.nav.data.polly.behandling.dto.sub.OrganiseringRequest;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.informationtype.dto.InformationTypeShortResponse;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;
import no.nav.data.polly.policy.PolicyController.PolicyPage;
import no.nav.data.polly.policy.domain.LegalBasesUse;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.dto.PolicyRequest;
import no.nav.data.polly.policy.dto.PolicyResponse;
import no.nav.data.polly.test.TestConfig.MockFilter;
import no.nav.data.polly.test.TestRestTemplate;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.core.oidc.StandardClaimNames;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class BehandlingControllerIT extends IntegrationTestBase {

    @Autowired
    private TestRestTemplate restTemplate;
    @Autowired
    private BehandlingService behandlingService;

    @Test
    void getBehandling() {
        Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingResponse> resp = restTemplate.getForEntity("/behandling/{id}", BehandlingResponse.class, policy.getProcess().getId());

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingResponse behandlingResponse = resp.getBody();
        assertThat(behandlingResponse).isNotNull();

        // Unimportant date assertion
        assertThat(behandlingResponse.getChangeStamp().getLastModifiedBy()).isNotNull();
        assertThat(behandlingResponse.getChangeStamp().getLastModifiedDate()).isNotNull();
        behandlingResponse.setChangeStamp(null);
        // Optimistisk låsing: version er en flytende verdi, sammenlignes ikke her
        assertThat(behandlingResponse.getVersion()).isNotNull();
        behandlingResponse.setVersion(null);
        behandlingResponse.getPolicies().forEach(p -> p.setVersion(null));

        assertThat(behandlingResponse).isEqualTo(behandlingResponseBuilder(policy.getProcess().getId())
                .policy(PolicyResponse.builder()
                        .id(policy.getId())
                        .processId(policy.getProcess().getId())
                        .purpose(CodelistStaticService.getCodelistResponse(ListName.PURPOSE, BEHANDLINGSAKTIVITET_CODE1))
                        .informationTypeId(createAndSaveInformationType().getId())
                        .informationType(
                                new InformationTypeShortResponse(createAndSaveInformationType().getId(), INFORMATION_TYPE_NAME,
                                        createAndSaveInformationType().getData().sensitivityCode()))
                        .legalBasesUse(LegalBasesUse.DEDICATED_LEGAL_BASES)
                        .subjectCategory(CodelistStaticService.getCodelistResponse(ListName.SUBJECT_CATEGORY, policy.getData().getSubjectCategories().get(0)))
                        .legalBasis(legalBasisResponse())
                        .documentIds(policy.getData().getDocumentIds())
                        .build())
                .build());
    }

    @Test
    void getBehandlingByNumber() {
        Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingResponse> resp = restTemplate.getForEntity("/behandling/{id}", BehandlingResponse.class, policy.getProcess().getData().getBehandlingsnummer());

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingResponse behandlingResponse = resp.getBody();
        assertThat(behandlingResponse).isNotNull();
        assertThat(behandlingResponse.getId()).isEqualTo(policy.getProcess().getId());
    }

    @Test
    void getBehandlingShortById() {
        Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
        Policy policy2 = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE2, createAndSaveInformationType());

        ResponseEntity<BehandlingPage> resp = restTemplate
                .postForEntity("/behandling/shortbyid",
                        List.of(policy.getProcess().getId(), policy2.getProcess().getId()),
                        BehandlingPage.class
                );

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingPage respBody = resp.getBody();
        assertThat(respBody).isNotNull();
        assertThat(respBody.getContent()).hasSize(2);
    }

    @Test
    void getLastEdits() {
        createAndSaveBehandling(BEHANDLINGSAKTIVITET_CODE1);

        AzureUserInfo userInfo = new AzureUserInfo(new Builder().claim(StandardClaimNames.NAME, "Name Nameson").claim(AzureConstants.IDENT_CLAIM, "S123456").build(), Set.of());

        MdcUtils.setUser(userInfo.getIdentName());
        for (int i = 0; i < 40; i++) {
            createAndSaveBehandling(BEHANDLINGSAKTIVITET_CODE2 + i);
        }
        var deleted = createAndSaveBehandling("deleted");
        var deleted2 = createAndSaveBehandling("deleted2");
        behandlingService.deleteById(deleted.getId(), null);
        MdcUtils.clearUser();
        behandlingService.deleteById(deleted2.getId(), null);

        MockFilter.setUser(userInfo);
        ResponseEntity<LastEditedPage> resp = restTemplate.getForEntity("/behandling/myedits", LastEditedPage.class);
        MockFilter.clearUser();

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getNumberOfElements()).isEqualTo(20L);
        assertThat(resp.getBody().getContent().get(0).getTime()).isNotNull();
        for (int i = 0; i < 20; i++) {
            assertThat(resp.getBody().getContent().get(i).getBehandling().getBehandlingsaktivitet().get(0).getCode()).isEqualTo(BEHANDLINGSAKTIVITET_CODE2 + (39 - i));
        }
    }

    @Test
    void searchBehandling() {
        Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
        ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling/search/{name}", BehandlingPage.class, policy.getProcess().getData().getNavn().toLowerCase());

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getNumberOfElements()).isEqualTo(1L);
    }

    @Nested
    class State {

        @ParameterizedTest
        @EnumSource(BehandlingField.class)
        void behandlingByStateYes(BehandlingField field) {
            var p = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
            p.getData().setLegalBases(List.of());
            policyRepository.save(p);
            p.getProcess().getData().setBehandlingsgrunnlag(List.of());
            p.getProcess().getData().setBrukerAlleOpplysningstyper(true);
            behandlingService.save(p.getProcess());

            ResponseEntity<BehandlingShortPage> resp = get(field, BehandlingState.YES);

            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(resp.getBody()).isNotNull();
            if (trueAlerts(field)) {
                assertThat(resp.getBody().getNumberOfElements()).isEqualTo(1L);
            } else {
                assertThat(resp.getBody().getNumberOfElements()).isEqualTo(0L);
            }
        }

        private boolean trueAlerts(BehandlingField field) {
            return field != BehandlingField.MISSING_ARTICLE_9 &&
                    field != BehandlingField.MISSING_LEGAL_BASIS &&
                    field != BehandlingField.EXCESS_INFO &&
                    field != BehandlingField.LAGRINGSBEHOV_LAGRINGSTID_MISSING &&
                    field != BehandlingField.PVK_REFERANSE_MISSING;
        }

        @ParameterizedTest
        @EnumSource(BehandlingField.class)
        void behandlingByStateNo(BehandlingField field) {
            var p = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
            p.getProcess().getData().setBrukerAlleOpplysningstyper(false);
            behandlingService.save(p.getProcess());

            ResponseEntity<BehandlingShortPage> resp = get(field, BehandlingState.NO);

            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(resp.getBody()).isNotNull();
            assertThat(resp.getBody().getNumberOfElements()).isEqualTo(0L);
        }

        @ParameterizedTest
        @EnumSource(BehandlingField.class)
        void behandlingByStateUnknown(BehandlingField field) {
            createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
            ResponseEntity<BehandlingShortPage> resp = get(field, BehandlingState.UNKNOWN);

            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            assertThat(resp.getBody()).isNotNull();
            assertThat(resp.getBody().getNumberOfElements()).isEqualTo(0L);
        }

        private ResponseEntity<BehandlingShortPage> get(BehandlingField field, BehandlingState yes) {
            return restTemplate
                    .getForEntity("/behandling/state?behandlingField={field}&behandlingState={state}", BehandlingShortPage.class, field, yes);
        }

    }

    @Nested
    class GetAll {

        @Test
        void getAllBehandlinger() {
            Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
            Policy policy2 = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1 + 2, createAndSaveInformationType());

            ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling", BehandlingPage.class);

            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            BehandlingPage behandlingPage = resp.getBody();
            assertThat(behandlingPage).isNotNull();

            assertThat(behandlingPage.getContent()).hasSize(2);
            // dont compare fluid values
            behandlingPage.getContent().forEach(p -> {
                p.setChangeStamp(null);
                p.setVersion(null);
            });
            assertThat(behandlingPage.getContent()).contains(
                    behandlingResponseBuilder(policy.getProcess().getId())
                            .navn("Auto_" + BEHANDLINGSAKTIVITET_CODE1)
                            .behandlingsaktivitet(List.of(CodelistStaticService.getCodelistResponse(ListName.PURPOSE, BEHANDLINGSAKTIVITET_CODE1)))
                            .build(),
                    behandlingResponseBuilder(policy2.getProcess().getId())
                            .navn("Auto_" + BEHANDLINGSAKTIVITET_CODE1 + 2)
                            .behandlingsaktivitet(List.of(CodelistStaticService.getCodelistResponse(ListName.PURPOSE, BEHANDLINGSAKTIVITET_CODE1 + 2)))
                            .build()
            );
            assertThat(behandlingPage.getContent().get(0).getBehandlingsnummer()).isEqualTo(policy2.getProcess().getData().getBehandlingsnummer());
        }

        @Test
        void getForTeam() {
            createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

            ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling?team={team}", BehandlingPage.class, "teamid1");

            assertSize(resp, 1);
        }

        @Test
        void getForProductArea() {
            createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

            ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling?productArea={productArea}", BehandlingPage.class, "productarea1");

            assertSize(resp, 1);
        }

        @Test
        void getByDocumentId() {
            Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

            ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling?documentId={documentId}", BehandlingPage.class,
                    policy.getData().getDocumentIds().get(0));

            assertSize(resp, 1);
        }

        @Test
        void getBydatabehandlerId() {
            Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

            ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling?databehandlerId={databehandlerId}", BehandlingPage.class,
                    policy.getProcess().getData().getDatabehandling().getDatabehandlere().get(0));

            assertSize(resp, 1);
        }

        @Test
        void getByGdprAndLaw() {
            createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

            assertSize(restTemplate.getForEntity("/behandling?gdprArticle={gdpr}&nationalLaw={law}", BehandlingPage.class, "ART61A", "FTRL"), 1);
            assertSize(restTemplate.getForEntity("/behandling?gdprArticle={gdpr}", BehandlingPage.class, "ART61A"), 1);
            assertSize(restTemplate.getForEntity("/behandling?nationalLaw={law}", BehandlingPage.class, "FTRL"), 1);
            assertSize(restTemplate.getForEntity("/behandling?gdprArticle={gdpr}&nationalLaw={law}", BehandlingPage.class, "ART61A", "FTRL2"), 0);
            assertSize(restTemplate.getForEntity("/behandling?gdprArticle={gdpr}&nationalLaw={law}", BehandlingPage.class, "ART61B", "FTRL"), 0);
        }

        private void assertSize(ResponseEntity<BehandlingPage> resp, int expected) {
            assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
            BehandlingPage behandlingPage = resp.getBody();
            assertThat(behandlingPage).isNotNull();

            assertThat(behandlingPage.getContent()).hasSize(expected);
        }
    }

    @Test
    void createBehandling() {
        ResponseEntity<BehandlingResponse> resp = restTemplate
                .postForEntity("/behandling", BehandlingRequest.builder().navn("newBehandling").enBehandlingsaktivitet("AAP").build(), BehandlingResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getNavn()).isEqualTo("newBehandling");
        assertThat(resp.getBody().getBehandlingsnummer()).isGreaterThan(100);
    }

    @Test
    void createBehandlingValidationError() {
        var resp = restTemplate
                    .postForEntity("/behandling", BehandlingRequest.builder().navn("newBehandling").enBehandlingsaktivitet("AAP")
                            .behandlingsgrunnlag(List.of(LegalBasisRequest.builder().gdpr("6a").nationalLaw("eksisterer-ikke").description("desc").build()))
                            .build(), String.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(resp.getBody()).contains("behandlingsgrunnlag[0].nationalLaw: EKSISTERER-IKKE code not found in codelist NATIONAL_LAW");
    }

    @Test
    void createBehandlingDuplicate() {
        var request = BehandlingRequest.builder().navn("newBehandling").enBehandlingsaktivitet("AAP").build();
        ResponseEntity<BehandlingResponse> resp = restTemplate.postForEntity("/behandling", request, BehandlingResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);

        var response = restTemplate.postForEntity("/behandling", request, String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).contains(BehandlingRequestValidator.ERROR_NAVN_AND_BEHANDLINGSAKTIVITET_EXISTS);
    }

    @Test
    void updateBehandling() {
        ResponseEntity<BehandlingResponse> resp = restTemplate
                .postForEntity("/behandling", BehandlingRequest.builder().navn("newbehandling").enBehandlingsaktivitet("AAP").build(), BehandlingResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(resp.getBody()).isNotNull();

        String id = resp.getBody().getId().toString();
        BehandlingRequest update = BehandlingRequest.builder().id(id).navn("newbehandling").enBehandlingsaktivitet("AAP")
                .organisering(OrganiseringRequest.builder().department("dep").build())
                .build();
        resp = restTemplate.exchange("/behandling/{id}", HttpMethod.PUT, new HttpEntity<>(update), BehandlingResponse.class, id);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().getOrganisering().getDepartment().getCode()).isEqualTo("DEP");
    }

    @Test
    void updateBehandlingChangePurpose() {
        ResponseEntity<BehandlingResponse> resp = restTemplate
                .postForEntity("/behandling", BehandlingRequest.builder().navn("newbehandling").enBehandlingsaktivitet("AAP").build(), BehandlingResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(resp.getBody()).isNotNull();
        ResponseEntity<PolicyPage> polResp = restTemplate
                .postForEntity("/policy", List.of(PolicyRequest.builder().processId(resp.getBody().getId().toString()).purpose("AAP")
                        .informationTypeId(createAndSaveInformationType().getId().toString())
                        .subjectCategory("BRUKER")
                        .build()), PolicyPage.class);
        assertThat(polResp.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(polResp.getBody()).isNotNull();
        assertThat(polResp.getBody().getNumberOfElements()).isEqualTo(1);

        String id = resp.getBody().getId().toString();
        BehandlingRequest update = BehandlingRequest.builder().id(id).navn("newbehandling").enBehandlingsaktivitet("KONTROLL")
                .organisering(OrganiseringRequest.builder().department("dep").build())
                .build();
        var errorResp = restTemplate.exchange("/behandling/{id}", HttpMethod.PUT, new HttpEntity<>(update), String.class, id);
        assertThat(errorResp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(errorResp.getBody()).isNotNull();
        assertThat(policyRepository.findById(polResp.getBody().getContent().get(0).getId()).orElseThrow().getData().getPurposes()).isEqualTo(List.of("KONTROLL"));
    }

    @Test
    void countBehandlingsaktivitet() {
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1 + 2, createAndSaveInformationType());

        ResponseEntity<BehandlingCountResponse> resp = restTemplate.getForEntity("/behandling/count?behandlingsaktivitet", BehandlingCountResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingCountResponse purposeResponse = resp.getBody();
        assertThat(purposeResponse).isNotNull()
                .isEqualTo(new BehandlingCountResponse(Map.of(BEHANDLINGSAKTIVITET_CODE1, 1L, BEHANDLINGSAKTIVITET_CODE1 + 2, 1L, BEHANDLINGSAKTIVITET_CODE2, 0L)));
    }

    @Test
    void countAvdeling() {
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingCountResponse> resp = restTemplate.getForEntity("/behandling/count?avdeling", BehandlingCountResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingCountResponse purposeResponse = resp.getBody();
        assertThat(purposeResponse).isNotNull()
                .isEqualTo(new BehandlingCountResponse(Map.of("AOT", 0L, "DEP", 1L)));
    }

    @Test
    void countLinja() {
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingCountResponse> resp = restTemplate.getForEntity("/behandling/count?linja", BehandlingCountResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingCountResponse behCountResp = resp.getBody();
        assertThat(behCountResp).isNotNull()
                .isEqualTo(new BehandlingCountResponse(Map.of("PEN", 0L, "SUBDEP", 1L)));
    }

    @Test
    void countTeam() {
        createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingCountResponse> resp = restTemplate.getForEntity("/behandling/count?team", BehandlingCountResponse.class);
        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingCountResponse purposeResponse = resp.getBody();
        assertThat(purposeResponse).isNotNull()
                .isEqualTo(new BehandlingCountResponse(Map.of("teamid1", 1L)));
    }
    
    @Test
    void hentBehandlingsgrunnlag() {
        Policy policy = createAndSavePolicy(BEHANDLINGSAKTIVITET_CODE1, createAndSaveInformationType());

        ResponseEntity<BehandlingPage> resp = restTemplate.getForEntity("/behandling/behandlingsaktivitet/{behandlingsaktivitet}", BehandlingPage.class, BEHANDLINGSAKTIVITET_CODE1);

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        BehandlingPage purposeResponse = resp.getBody();
        assertThat(purposeResponse).isNotNull();

        assertThat(purposeResponse.getNumberOfElements()).isOne();
        // dont compare fluid values
        purposeResponse.getContent().forEach(p -> {
            p.setChangeStamp(null);
            p.setVersion(null);
        });
        assertThat(purposeResponse.getContent().get(0)).isEqualTo(
                behandlingResponseBuilder(policy.getProcess().getId())
                        .build()
        );
    }

}