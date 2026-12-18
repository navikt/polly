package no.nav.data.polly.behandling.domain.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovRequest;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovResponse;

import java.io.Serial;
import java.io.Serializable;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Lagringsbehov implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private Boolean omfattesAvLagringsVedtak;
    private Integer lagringstidMnd;
    private String lagresFra;
    private String referanse;

    // TODO: Snu avhengigheten innover
    public LagringsbehovResponse convertToResponse() {
        return LagringsbehovResponse.builder()
                .omfattesAvLagringsVedtak(getOmfattesAvLagringsVedtak())
                .lagringstidMnd(getLagringstidMnd())
                .lagresFra(getLagresFra())
                .referanse(getReferanse())
                .build();
    }

    // TODO: Snu avhengigheten innover
    public static Lagringsbehov convertLagringsbehov(LagringsbehovRequest lagringsbehov) {
        if (lagringsbehov == null) {
            return new Lagringsbehov();
        }
        return Lagringsbehov.builder()
                .omfattesAvLagringsVedtak(lagringsbehov.getOmfattesAvLagringsVedtak())
                .lagringstidMnd(lagringsbehov.getLagringstidMnd())
                .lagresFra(lagringsbehov.getLagresFra())
                .referanse(lagringsbehov.getReferanse())
                .build();
    }
}
