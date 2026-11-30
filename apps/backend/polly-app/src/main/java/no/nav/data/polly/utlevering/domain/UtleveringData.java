package no.nav.data.polly.utlevering.domain;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.legalbasis.domain.LegalBasis;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class UtleveringData implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private String navn;
    private String ytterligereBeskrivelse;
    @NotNull
    private String mottaker; // codelist THIRD_PARTY
    private String formal;
    @NotNull
    private LocalDate gyldigFra; // TODO: Skal fjernes
    private String p360Saksnummer;
    @NotNull
    private LocalDate gyldigTil; // TODO: Skal fjernes
    private UUID dokumentId;
    private List<UUID> behandlingIder;
    private List<UUID> opplysningstypIder;
    private String avdeling;
    private String nomAvdelingId;
    private String nomAvdelingNavn;
    private List<String> team;

    @Valid
    private List<LegalBasis> behandlingsgrunnlag = new ArrayList<>();
    private UtleveringUtenforEuEos utenforEuEos;
    private Boolean thirdCountryReceiver; // TODO: Skal fjernes
    private Boolean unntakTaushetspliktVurdert;
    private String unntakTaushetspliktBeskrivelse;

    public UtleveringUtenforEuEos getUtenforEuEos() {
        return utenforEuEos == null ? new UtleveringUtenforEuEos() : utenforEuEos;
    }

    @SuppressWarnings("MismatchedQueryAndUpdateOfCollection")
    public static class UtleveringDataBuilder {

        private List<LegalBasis> behandlingsgrunnlag = new ArrayList<>();

        public UtleveringDataBuilder leggTilBehandlingsgrunnlag(LegalBasis legalBasis) {
            behandlingsgrunnlag.add(legalBasis);
            return this;
        }
    }
}
