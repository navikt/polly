package no.nav.data.polly.behandling.domain.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serial;
import java.io.Serializable;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Databehandling implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private Boolean benyttesDatabehandler;
    private List<UUID> databehandlere;

}
