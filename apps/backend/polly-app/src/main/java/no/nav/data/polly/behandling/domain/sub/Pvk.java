package no.nav.data.polly.behandling.domain.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.behandling.dto.sub.PvkRequest;
import no.nav.data.polly.behandling.dto.sub.PvkResponse;

import java.io.Serial;
import java.io.Serializable;
import java.util.List;

import static no.nav.data.common.utils.StreamUtils.copyOf;

/**
 * Data protection impact assessment - PVK
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Pvk implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private Boolean behovForPvk;
    private String referanseTilPvk;
    private String annenBegrunnelse;
    private List<IngenPvkArsak> begrunnelseForIngenPvk;
    private boolean innfortINav;
    private String risikoeier;
    private String risikoeierAnsvar;

    // TODO: Snu avhengigheten innover
    public PvkResponse convertToResponse() {
        return PvkResponse.builder()
                .behovForPvk(getBehovForPvk())
                .referanseTilPvk(getReferanseTilPvk())
                .annenBegrunnelse(getAnnenBegrunnelse())
                .begrunnelseForIngenPvk(copyOf(getBegrunnelseForIngenPvk()))
                .innfortINav(isInnfortINav())
                .risikoeier(getRisikoeier())
                .risikoeierAnsvar(getRisikoeierAnsvar())
                .build();
    }

    // TODO: Snu avhengigheten innover
    public static Pvk convertPvk(PvkRequest pvk) {
        if (pvk == null) {
            return new Pvk();
        }
        return Pvk.builder()
                .behovForPvk(pvk.getBehovForPvk())
                .referanseTilPvk(pvk.getReferanseTilPvk())
                .annenBegrunnelse(pvk.getAnnenBegrunnelse())
                .begrunnelseForIngenPvk(copyOf(pvk.getBegrunnelseForIngenPvk()))
                .innfortINav(pvk.isInnfortINav())
                .risikoeier(pvk.getRisikoeier())
                .risikoeierAnsvar(pvk.getRisikoeierAnsvar())
                .build();
    }
}
