package no.nav.data.polly.export;


import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import no.nav.data.polly.utlevering.UtleveringService;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.dto.UtleveringResponse;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Comparator;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class UtleveringToExcel {

    private final UtleveringService utleveringService;

    public ByteArrayOutputStream generateExcelForAllUtleveringer() {
        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            var sheet = workbook.createSheet("Utlevering export");
            List<UtleveringResponse> utleveringer = utleveringService.getAllUtleveringer().stream().map(Utlevering::convertToResponse).toList();

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_40_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            String[] headers = {"UUID", "Navn", "Mottaker", "Formål med utlevering",
                                "Ytterligere beskrivelse", "Relaterte behandling UUIDs",
                                "Opplysningstyper UUIDs", "Dokument UUIDs",
                                "Behandlingsgrunnlag for hele behandlingen",
                                "Utleveres personopplysningene til land utenfor EU/EØS?",
                                "Hjemmel for unntak fra taushetsplikt er vurdert",
                                "Hjemmel for unntak fra taushetsplikt, og ev. referanse til vurderingen",
                                "Avdeling", "Team"};

            var headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            int rowIndex = 1;
            for (UtleveringResponse utlevering : utleveringer) {
                var row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(utlevering.getId().toString());
                row.createCell(1).setCellValue(utlevering.getNavn());
                row.createCell(2).setCellValue(utlevering.getMottaker().getShortName());
                row.createCell(3).setCellValue(utlevering.getFormal());
                row.createCell(4).setCellValue(utlevering.getYtterligereBeskrivelse());
                row.createCell(5).setCellValue(utlevering.getBehandlingIder().toString());
                row.createCell(6).setCellValue(utlevering.getOpplysningstypIder().toString());
                row.createCell(7).setCellValue(utlevering.getDokumentId() != null ? utlevering.getDokumentId().toString() : "");
                row.createCell(8).setCellValue(utlevering.getBehandlingsgrunnlag().stream().sorted(Comparator.comparing(lb -> lb.getGdpr().getShortName())).map(lb -> lb.getGdpr().getShortName()).toList().toString());
                row.createCell(9).setCellValue(Boolean.TRUE.equals(utlevering.getUtenforEuEos().getUtleveresPersonopplysningerUtenforEuEos()) ? "Ja" : "Nei");
                row.createCell(10).setCellValue(utlevering.getUnntakTaushetspliktVurdert() != null ?  utlevering.getUnntakTaushetspliktVurdert() ? "Ja" : "Nei" : "Ikke angitt");
                row.createCell(11).setCellValue(utlevering.getUnntakTaushetspliktBeskrivelse() != null ? utlevering.getUnntakTaushetspliktBeskrivelse() : "Ikke angitt");
                row.createCell(12).setCellValue(utlevering.getNomAvdelingNavn() != null ? utlevering.getNomAvdelingNavn() : "");
                row.createCell(13).setCellValue(utlevering.getTeam() != null ? String.join(", ", utlevering.getTeam()) : "");
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            workbook.write(out);
            log.info("Excel file generated successfully!");
            return out;
        } catch (IOException e) {
            log.error("Error creating Excel file: {}", e.getMessage());
        }
        return null;
    }

}
