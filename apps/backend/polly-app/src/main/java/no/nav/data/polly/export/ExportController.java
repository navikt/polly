package no.nav.data.polly.export;


import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.common.exceptions.NotFoundException;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.integration.nom.NomGraphClient;
import no.nav.data.integration.nom.domain.OrgEnhet;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodelistRequestValidator;
import no.nav.data.polly.export.domain.DocumentAccess;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.teams.TeamService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StreamUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/export")
@Tag(name = "Export", description = "REST API for exports")
@RequiredArgsConstructor
public class ExportController {

    // TODO: Implementerer ikke controller → service → DB. Flytt all forretningslogikk, *Repository-aksess og @Transactional til tjenestelaget.
    
    private static final String WORDPROCESSINGML_DOCUMENT = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    private final BehandlingRepository behandlingRepository;
    private final CodelistRequestValidator codelistRequestValidator;
    private final BehandlingToDocx behandlingToDocx;
    private final UtleveringToExcel utleveringToExcel;
    private final TeamService teamService;
    private final NomGraphClient nomGraphClient;


    @Operation(summary = "Get export for behandling")
    @ApiResponse(description = "Doc fetched", content = @Content(schema = @Schema(implementation = byte[].class)))
    @Transactional(readOnly = true) // TODO: Flytt dette inn til tjenestelaget
    @SneakyThrows
    @GetMapping(value = "/behandling", produces = WORDPROCESSINGML_DOCUMENT)
    public void getExport(
            HttpServletResponse response,
            @RequestParam(name = "behandlingId", required = false) UUID behandlingId,
            @RequestParam(name = "avdeling", required = false) String avdeling,
            @RequestParam(name = "linja", required = false) String linja,
            @RequestParam(name = "system", required = false) String system,
            @RequestParam(name = "behandlingsaktivitet", required = false) String behandlingsaktivitet,
            @RequestParam(name = "seksjonId", required = false) String seksjonId,
            @RequestParam(name = "team", required = false) String team,
            @RequestParam(name = "documentAccess", required = false, defaultValue = "INTERNAL") DocumentAccess documentAccess
    ) {
        byte[] doc;
        String filename;
        if (behandlingId != null) {
            Optional<Behandling> behandling = behandlingRepository.findById(behandlingId);
            if (behandling.isEmpty()) {
                throw new NotFoundException("Couldn't find behandling " + behandlingId);
            }
            Behandling b;
            if (documentAccess == DocumentAccess.INTERNAL || (documentAccess == DocumentAccess.EXTERNAL
                    && behandling.get().getData().getStatus() == BehandlingsStatus.FERDIG)) {
                b = behandling.get();
            } else {
                throw new NotFoundException("The behandling is not completed therefore it can not be exported");
            }
            doc = behandlingToDocx.generateDocForBehandling(b, documentAccess);
            filename = "behandling_" + String.join(".", b.getData().getBehandlingsaktivitet()) + "-" + b.getData().getNavn().replaceAll("[^a-zA-Z\\d]", "-") + "_" + b.getId() + ".docx";
        } else if (seksjonId != null) {
            OrgEnhet seksjonData = nomGraphClient.getById(seksjonId);
            List<Behandling> behandlinger = behandlingRepository.findBySeksjoner(List.of(seksjonId));
            doc = behandlingToDocx.generateDocForBehandlingList(behandlinger, "Seksjon: " + StringUtils.capitalize(seksjonData.getNavn()), documentAccess);
            filename = "behandling_seksjon_" + seksjonData.getNavn() + ".docx";
        } else if (team != null) {
            List<Behandling> behandlinger = behandlingRepository.findByTeam(team);
            var teamData = teamService.getTeam(team);
            String teamName = teamData.isPresent() ? teamData.get().getName() : "";

            doc = behandlingToDocx.generateDocForBehandlingList(behandlinger, "Team: " + StringUtils.capitalize(teamName), documentAccess);
            filename = "behandling_team_" + team + ".docx";
        } else {
            ListName list;
            String code;
            if (avdeling != null) {
                list = ListName.DEPARTMENT;
                code = avdeling;
            } else if (linja != null) {
                list = ListName.SUB_DEPARTMENT;
                code = linja;
            } else if (behandlingsaktivitet != null) {
                list = ListName.PURPOSE;
                code = behandlingsaktivitet;
            } else if (system != null) {
                list = ListName.SYSTEM;
                code = system;
            } else {
                throw new ValidationException("No paramater given");
            }

            String depNameClean;
            if (list != ListName.DEPARTMENT) {
                codelistRequestValidator.validateListNameAndCode(list.name(), code);
                depNameClean = cleanCodelistName(list, code);
            } else {
                Optional<OrgEnhet> nomAvdeling = nomGraphClient.getAvdelingById(code);
                if (nomAvdeling.isPresent()) {
                    depNameClean = nomAvdeling.get().getNavn();
                } else {
                    depNameClean = code;
                }
            }

            doc = behandlingToDocx.generateDocFor(list, code, documentAccess);
            filename = "behandling_" + list.name().toLowerCase() + "_" + depNameClean + ".docx";

        }
        response.setContentType(WORDPROCESSINGML_DOCUMENT);
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + filename);
        StreamUtils.copy(doc, response.getOutputStream());
        response.flushBuffer();
    }


    @Operation(summary = "Get export for all behandlingsaktivitet")
    @ApiResponse(description = "Doc fetched", content = @Content(schema = @Schema(implementation = byte[].class)))
    @Transactional(readOnly = true) // TODO: Flytt dette inn til tjenestelaget
    @SneakyThrows
    @GetMapping(value = "/behandling/allbehandlingsaktivitet", produces = "application/zip")
    public void getExportForAllBehandlingsaktivitet(
            HttpServletResponse response,
            @RequestParam(name = "documentAccess", required = false, defaultValue = "INTERNAL") DocumentAccess documentAccess
    ) {

        byte[] zipFile = behandlingToDocx.generateZipForAllBehandlingsaktivitet(documentAccess);

        response.setContentType("application/zip");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=archive.zip");
        StreamUtils.copy(zipFile, response.getOutputStream());
        response.flushBuffer();
    }

    @Operation(summary = "Get export for all utleveringer")
    @ApiResponse(description = "Doc fetched")
    @GetMapping(value = "/utlevering/allutlevering")
    public ResponseEntity<byte[]> getExportForAllUtleveringer() {
        log.info("Exporting all utleveringer in excel format");
        ByteArrayOutputStream excelFile = utleveringToExcel.generateExcelForAllUtleveringer();

        String filename = "utleveringExport.xlsx";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentDispositionFormData("attachment", filename);
        headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));

        return ResponseEntity.ok()
                .headers(headers)
                .body(excelFile.toByteArray());
    }

    private String cleanCodelistName(ListName listName, String codelist) {
        return CodelistStaticService.getCodelist(listName, codelist).getShortName().replaceAll("[^a-zA-Z\\d]", "-");
    }

}
