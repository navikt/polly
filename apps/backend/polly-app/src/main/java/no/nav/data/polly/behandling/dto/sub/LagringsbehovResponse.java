package no.nav.data.polly.behandling.dto.sub;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"omfattesAvLagringsVedtak", "lagringstidMnd", "lagresFra", "referanse"})
public class LagringsbehovResponse {

    private Boolean omfattesAvLagringsVedtak;
    private Integer lagringstidMnd;
    private String lagresFra;
    private String referanse;
}
