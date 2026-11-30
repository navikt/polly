package no.nav.data.polly.utlevering.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.polly.utlevering.domain.UtleveringUtenforEuEos;

import java.util.List;

import static no.nav.data.common.utils.StreamUtils.copyOf;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"utleveresPersonopplysningerUtenforEuEos", "land", "trygdeavtalereferanse", "trygdeomrade"})
public class UtleveringUtenforEuEosResponse {

    private Boolean utleveresPersonopplysningerUtenforEuEos;
    @Singular("leggTilLand")
    private List<String> land;
    private String trygdeavtalereferanse;
    private String trygdeomrade;

    public static UtleveringUtenforEuEosResponse buildFrom(UtleveringUtenforEuEos u) {
        return UtleveringUtenforEuEosResponse.builder()
                .utleveresPersonopplysningerUtenforEuEos(u.getUtleveresPersonopplysningerUtenforEuEos())
                .land(copyOf(u.getLand()))
                .trygdeavtalereferanse(u.getTrygdeavtalereferanse())
                .trygdeomrade(u.getTrygdeomrade())
                .build();
    }

}
