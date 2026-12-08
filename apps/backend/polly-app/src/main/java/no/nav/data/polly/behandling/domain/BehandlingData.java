package no.nav.data.polly.behandling.domain;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Builder.Default;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.polly.Period;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.behandling.domain.sub.*;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class BehandlingData implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @NotNull
    private String navn;
    @NotNull
    @Singular("enBehandlingsaktivitet")
    private List<String> behandlingsaktivitet;
    private int behandlingsnummer;
    private String formal;
    private String ytterligereBeskrivelse;

    @NotNull
    private LocalDate gyldigFra;
    @NotNull
    private LocalDate gyldigTil;

    private Organisering organisering;

    private String fellesBehandlingsansvarlig;

    @Valid
    @Singular("etBehandlingsgrunnlag")
    private List<LegalBasis> behandlingsgrunnlag = new ArrayList<>();

    private boolean brukerAlleOpplysningstyper;
    private Boolean helautomatiskBehandling;
    private Boolean benyttesProfilering;
    @Default
    private KiBruk kiBruk = new KiBruk();
    @Default
    private Databehandling databehandling = new Databehandling();
    @Default
    private Lagringsbehov lagringsbehov = new Lagringsbehov();
    @Default
    private Pvk pvk = new Pvk();
    @Default
    private BehandlingsStatus status = BehandlingsStatus.UNDER_ARBEID;
    private String revisjonsBegrunnelse;

    private LocalDateTime relasjonsDato;

    private LocalDateTime sistGodkjentAvvikFraOverordnetBehandling;
    private String avviksBegrunnelse;

    public Period toPeriod() {
        return new Period(gyldigFra, gyldigTil);
    }

    public KiBruk getKiBruk() {
        if (kiBruk == null) {
            kiBruk = new KiBruk();
        }
        return kiBruk;
    }

    public Databehandling getDatabehandling() {
        if (databehandling == null) {
            databehandling = new Databehandling();
        }
        return databehandling;
    }

    public Lagringsbehov getLagringsbehov() {
        if (lagringsbehov == null) {
            lagringsbehov = new Lagringsbehov();
        }
        return lagringsbehov;
    }

    public Pvk getPvk() {
        if (pvk == null) {
            pvk = new Pvk();
        }
        return pvk;
    }

    public Organisering getOrganisering() {
        if (organisering == null) {
            organisering = new Organisering();
        }
        return organisering;
    }
    
}
