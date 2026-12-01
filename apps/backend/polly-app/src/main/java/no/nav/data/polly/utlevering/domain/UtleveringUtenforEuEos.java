package no.nav.data.polly.utlevering.domain;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.utlevering.dto.UtleveringUtenforEuEosRequest;

import java.io.Serial;
import java.io.Serializable;
import java.util.List;

import static no.nav.data.common.utils.StreamUtils.copyOf;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class UtleveringUtenforEuEos implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private Boolean utleveresPersonopplysningerUtenforEuEos;
    private List<String> land;
    private String trygdeavtalereferanse;
    private String trygdeomrade;

    // TODO: Snu avhengigheten innover
    public static UtleveringUtenforEuEos convertUtenforEuEos(UtleveringUtenforEuEosRequest request) {
        if (request == null) {
            return new UtleveringUtenforEuEos();
        }
        return UtleveringUtenforEuEos.builder()
                .utleveresPersonopplysningerUtenforEuEos(request.getUtleveresPersonopplysningerUtenforEuEos())
                .land(copyOf(request.getLand()))
                .trygdeavtalereferanse(request.getTrygdeavtalereferanse())
                .trygdeomrade(request.getTrygdeomrade())
                .build();
    }
}
