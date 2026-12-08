package no.nav.data.polly.dashboard.dto;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonInclude.Include;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DashResponse {

    @Builder.Default
    private DashCount all = new DashCount();
    @Builder.Default
    private List<DashCount> departments = new ArrayList<>();
    @Builder.Default
    private List<DashCount> productAreas = new ArrayList<>();
    @Builder.Default
    private List<DashCount> seksjoner = new ArrayList<>();

    @JsonIgnore
    @Builder.Default
    private Map<String, DashCount> dashDepartmentMap = new HashMap<>();
    @JsonIgnore
    @Builder.Default
    private Map<String, DashCount> dashTeamMap = new HashMap<>();
    @JsonIgnore
    @Builder.Default
    private Map<String, DashCount> dashProductAreaMap = new HashMap<>();
    @JsonIgnore
    @Builder.Default
    private Map<String, DashCount> dashSeksjonMap = new HashMap<>();

    public DashCount department(String department) {
        return dashDepartmentMap.computeIfAbsent(department, s -> {
            var dash = new DashCount();
            dash.setDepartment(department);
            departments.add(dash);
            return dash;
        });
    }

    public DashCount registerTeam(String teamId, String productAreaId) {
        if (productAreaId == null) {
            return null;
        }
        return dashTeamMap.computeIfAbsent(teamId, t -> dashProductAreaMap.computeIfAbsent(productAreaId, p -> {
            var dash = new DashCount();
            dash.setProductAreaId(productAreaId);
            productAreas.add(dash);
            return dash;
        }));
    }

    public DashCount team(String team) {
        return dashTeamMap.get(team);
    }

    public DashCount seksjon(String seksjonId, String seksjonName) {
        return dashSeksjonMap.computeIfAbsent(seksjonId, s -> {
            var dash = new DashCount();
            dash.setSeksjonId(seksjonId);
            dash.setSeksjonName(seksjonName);
            seksjoner.add(dash);
            return dash;
        });
    }

    public DashCount noSeksjonForDepartment(String departmentId) {
        var key = "__NO_SEKSJON__" + departmentId;
        return dashSeksjonMap.computeIfAbsent(key, s -> {
            var dash = new DashCount();
            dash.setSeksjonId("__INGEN_SEKSJON__");
            dash.setSeksjonName("Ikke valgt seksjon");
            dash.setDepartment(departmentId);
            seksjoner.add(dash);
            return dash;
        });
    }

    @Data
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    @JsonInclude(Include.NON_NULL)
    public static class DashCount {

        private String department;
        private String productAreaId;
        private String seksjonId;
        private String seksjonName;
        private long behandlinger;
        private long dpProcesses;

        private long utleveringer; // TODO: utleveringer
        private long utleveringerIncomplete; // TODO: utleveringerIncomplete

        private long behandlingerFerdig;
        private long behandlingerUnderArbeid;
        private long behandlingerTrengerRevisjon;

        private long behandlingerMissingLegalBases;
        private long behandlingerMissingArt6;
        private long behandlingerMissingArt9;

        private long behandlingerUsingAllInfoTypes;

        @Builder.Default
        private Counter aiUsage = new Counter(); // TODO: benyttesKi
        @Builder.Default
        private Counter dpia = new Counter(); // TODO: Pvk
        private long pvkReferanseMissing; // TODO: pvkReferanseMissing
        @Builder.Default
        private Counter profiling = new Counter(); // TODO: benyttesProfilering
        @Builder.Default
        private Counter automation = new Counter();
        @Builder.Default
        private Counter retention = new Counter();
        private long retentionDataIncomplete;
        @Builder.Default
        private Counter dataProcessor = new Counter(); // TODO: ?? databehandlerBenyttes
        private long commonExternalProcessResponsible; // TODO: fellesEksternBehandlingsansvarlig

        public void behandlinger() {
            behandlinger++;
        }

        public void dpProcesses() {
            dpProcesses++;
        }

        public void utleveringer() {
            utleveringer++;
        }

        public void utleveringerIncomplete() {
            utleveringerIncomplete++;
        }

        public void behandlingerFerdig() {
            behandlingerFerdig++;
        }

        public void behandlingerUnderArbeid() {
            behandlingerUnderArbeid++;
        }

        public void behandlingerTrengerRevisjon() {
            behandlingerTrengerRevisjon++;
        }

        public void behandlingerMissingLegalBases() {
            behandlingerMissingLegalBases++;
        }

        public void behandlingerMissingArt6() {
            behandlingerMissingArt6++;
        }

        public void behandlingerMissingArt9() {
            behandlingerMissingArt9++;
        }

        public void behandlingerUsingAllInfoTypes() {
            behandlingerUsingAllInfoTypes++;
        }

        public void pvkReferanseMissing() { // TODO: pvkReferanseMissing
            pvkReferanseMissing++;
        }

        public void retentionDataIncomplete() {
            retentionDataIncomplete++;
        }

        public void commonExternalProcessResponsible() {
            commonExternalProcessResponsible++;
        }

    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class Counter {

        private long yes;
        private long no;
        private long unknown;

        public void yes() {
            yes++;
        }

        public void no() {
            no++;
        }

        public void unknown() {
            unknown++;
        }

    }
}
