package no.nav.data.polly.utlevering.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.behandling.dto.BehandlingVeryShortResponse;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"id", "navn", "mottaker", "behandlinger", "behandlingsgrunnlagAntall"})
public class UtleveringSummaryResponse {

    private UUID id;
    private String navn;
    private CodelistResponse mottaker;
    private List<BehandlingVeryShortResponse> behandlinger;
    private Integer behandlingsgrunnlagAntall;

}
