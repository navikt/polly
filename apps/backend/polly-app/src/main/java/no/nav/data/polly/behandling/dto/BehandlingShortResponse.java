package no.nav.data.polly.behandling.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;


@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"id", "navn", "behandlingsnummer", "formal", "behandlingsaktivitet", "organisering", "fellesBehandlingsansvarlig", "status", "changeStamp"})
public class BehandlingShortResponse {

    private UUID id;
    private String navn;
    private int behandlingsnummer;
    private String formal;
    private List<CodelistResponse> behandlingsaktivitet;
    private OrganiseringResponse organisering;
    private CodelistResponse fellesBehandlingsansvarlig;
    private BehandlingsStatus status;
    private LocalDate gyldigTil;
    private ChangeStampResponse changeStamp;
    private BehandlingsNivaa behandlingsNivaa;

}
