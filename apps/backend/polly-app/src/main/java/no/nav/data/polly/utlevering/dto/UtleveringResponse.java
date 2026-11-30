package no.nav.data.polly.utlevering.dto;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.document.dto.DocumentResponse;
import no.nav.data.polly.informationtype.dto.InformationTypeShortResponse;
import no.nav.data.polly.legalbasis.dto.LegalBasisResponse;
import no.nav.data.polly.process.dto.ProcessShortResponse;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"id", "navn", "ytterligereBeskrivelse", "mottaker", "formal", "gyldigFra", "gyldigTil", "active",
        "dokumentId", "opplysningstypIder", "behandlingIder",
        "document", "opplysningstyper", "behandlinger", "behandlingsgrunnlag", "utenforEuEos"}) // TODO: dokument
public class UtleveringResponse {

    private UUID id;
    private String navn;
    private String ytterligereBeskrivelse;
    private CodelistResponse mottaker;
    private String formal;
    private LocalDate gyldigFra; // TODO: Skal fjernes
    private LocalDate gyldigTil; // TODO: Skal fjernes
    private UUID dokumentId;
    private List<UUID> opplysningstypIder;
    private List<UUID> behandlingIder;
    private DocumentResponse dokument;
    private List<ProcessShortResponse> behandlinger;
    private List<InformationTypeShortResponse> opplysningstyper;
    @Singular("leggTilBehandlingsgrunnlag")
    private List<LegalBasisResponse> behandlingsgrunnlag;
    private UtleveringUtenforEuEosResponse utenforEuEos;
    private ChangeStampResponse changeStamp;
    private Boolean thirdCountryReceiver; // TODO: Skal fjernes
    private String p360Saksnummer;
    private Boolean unntakTaushetspliktVurdert;
    private String unntakTaushetspliktBeskrivelse;
    private CodelistResponse avdeling;
    private String nomAvdelingId;
    private String nomAvdelingNavn;
    private List<String> team;
    @Schema(description = "Versjon for optimistisk låsing. Må sendes tilbake ved oppdatering")
    private Integer version; // For optimistisk låsing, kopieres fra entity (etter flush) og sendes til klienten

}
