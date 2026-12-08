package no.nav.data.polly.behandling.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class BehandlingVeryShortResponse {

    private UUID id;
    private String navn;
    private int behandlingsnummer;
    private List<CodelistResponse> behandlingsaktivitet;
    private OrganiseringResponse organisering;

}
