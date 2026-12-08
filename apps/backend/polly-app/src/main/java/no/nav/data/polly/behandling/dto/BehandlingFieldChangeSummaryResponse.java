package no.nav.data.polly.behandling.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.behandling.domain.BehandlingAuditField;

import java.time.LocalDate;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"field", "fieldDisplayName", "from", "to", "totalBehandlinger", "changedCount"})
public class BehandlingFieldChangeSummaryResponse {

    private BehandlingAuditField field;
    private String fieldDisplayName;
    private LocalDate from;
    private LocalDate to;
    private long totalBehandlinger;
    private long changedCount;
}
