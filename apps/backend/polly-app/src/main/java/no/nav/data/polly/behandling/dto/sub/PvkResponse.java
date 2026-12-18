package no.nav.data.polly.behandling.dto.sub;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.polly.behandling.domain.sub.IngenPvkArsak;

import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"behovForPvk", "referanseTilPvk", "annenBegrunnelse", "begrunnelseForIngenPvk", "innfortINav", "risikoeier", "risikoeierAnsvar"})
public class PvkResponse {

    private Boolean behovForPvk;
    private String referanseTilPvk;
    private String annenBegrunnelse;
    @Singular("enBegrunnelseForIngenPvk")
    private List<IngenPvkArsak> begrunnelseForIngenPvk;
    private boolean innfortINav;
    private String risikoeier;
    private String risikoeierAnsvar;
}
