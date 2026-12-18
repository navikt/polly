package no.nav.data.polly.behandling.domain.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDate;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class KiBruk implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;
    private Boolean benyttesKi;
    private String rolleBeskrivelse;
    private Boolean gjenbrukesPersonopplysninger;
    private LocalDate gyldigFra;
    private LocalDate gyldigTil;
    private String modellregId;
}
