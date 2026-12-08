package no.nav.data.polly.process.dpprocess.domain; // TODO: no.nav.data.polly.behandling.dpprocess.domain

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Builder.Default;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.Databehandling;
import no.nav.data.polly.process.dpprocess.domain.sub.DpRetention;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class DpProcessData implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private String name;
    @Default
    private Organisering affiliation = new Organisering(); // TODO: organisering
    private String externalProcessResponsible;

    @NotNull
    private LocalDate start;
    @NotNull
    private LocalDate end;

    private List<String> dataProcessingAgreements;
    @Default
    private Databehandling subDataProcessing = new Databehandling(); // TODO: databehandling

    private String purposeDescription;
    private String description;

    private int dpProcessNumber;
    private Boolean art9;
    private Boolean art10;

    @Default
    private DpRetention retention = new DpRetention();

}
