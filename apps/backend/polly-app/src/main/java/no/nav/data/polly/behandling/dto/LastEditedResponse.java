package no.nav.data.polly.behandling.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"time", "behandling"})
public class LastEditedResponse {

    private LocalDateTime time;
    private BehandlingShortResponse behandling;

}
