package no.nav.data.polly.behandling.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.common.utils.DateUtil;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.legalbasis.dto.LegalBasisResponse;
import no.nav.data.polly.policy.dto.PolicyResponse;
import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.sub.KiBruk;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingResponse;
import no.nav.data.polly.behandling.dto.sub.PvkResponse;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovResponse;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"id", "behandlingsnummer", "navn", "formal", "ytterligereBeskrivelse", "purpose", "behandlingsaktivitet", "organisering",
        "fellesBehandlingsansvarlig", "gyldigFra", "gyldigTil", "active",
        "brukerAlleOpplysningstyper", "helautomatiskBehandling", "benyttesProfilering", "databehandling", "lagringsbehov", "pvk", "status", "revisjonsBegrunnelse",
        "changeStamp", "behandlingsNivaa", "overordnetBehandling", "underordnetBehandlinger", "behandlingsgrunnlag", "policies"})
public class BehandlingResponse {

    private UUID id;
    private int behandlingsnummer;
    private String navn;
    private String formal;
    private String ytterligereBeskrivelse;
    private List<CodelistResponse> behandlingsaktivitet;
    @Schema(deprecated = true, description = "Deprecated, returns first behandlingsaktivitet, use 'behandlingsaktivitet' instead")
    private CodelistResponse purpose; // TODO: purpose → behandlingsaktivitet (deprecated)
    private OrganiseringResponse organisering;

    private CodelistResponse fellesBehandlingsansvarlig;
    private LocalDate gyldigFra;
    private LocalDate gyldigTil;

    private boolean brukerAlleOpplysningstyper;
    private Boolean helautomatiskBehandling;
    private Boolean benyttesProfilering;
    private KiBruk kiBruk;
    private DatabehandlingResponse databehandling;
    private LagringsbehovResponse lagringsbehov;
    private PvkResponse pvk;
    private BehandlingsStatus status;
    private String revisjonsBegrunnelse;
    private ChangeStampResponse changeStamp;

    private BehandlingsNivaa behandlingsNivaa;

    private BehandlingShortResponse overordnetBehandling;

    @Singular("underordnetBehandling")
    private List<BehandlingShortResponse> underordnetBehandlinger;

    private LocalDateTime relasjonsDato;

    private LocalDateTime sistGodkjentAvvikFraOverordnetBehandling;
    private String avviksBegrunnelse;

    @Singular("etBehandlingsgrunnlag")
    private List<LegalBasisResponse> behandlingsgrunnlag;
    @Schema(description = "Only set when get/create/update one behandling")
    @Singular
    private List<PolicyResponse> policies; // TODO: Opplysningstyper

    @Schema(description = "Versjon for optimistisk låsing. Må sendes tilbake ved oppdatering")
    private Integer version; // For optimistisk låsing, kopieres fra entity (etter flush) og sendes til klienten

    public boolean isActive() {
        return DateUtil.isNow(gyldigFra, gyldigTil);
    }

    public static class BehandlingResponseBuilder {

        private List<CodelistResponse> behandlingsaktivitet = new ArrayList<>();

        public BehandlingResponseBuilder behandlingsaktivitet(List<CodelistResponse> behandlingsaktivitet) {
            this.behandlingsaktivitet = new ArrayList<>(behandlingsaktivitet);
            purpose = behandlingsaktivitet.isEmpty() ? null : behandlingsaktivitet.get(0);
            return this;
        }
    }
}
