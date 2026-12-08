package no.nav.data.polly.behandling.dto.sub;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.polly.behandling.domain.sub.Databehandling;

import java.util.List;
import java.util.UUID;

import static no.nav.data.common.utils.StreamUtils.copyOf;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"benyttesDatabehandler", "databehandlere"})
public class DatabehandlingResponse {

    private Boolean benyttesDatabehandler;
    @Singular("enDatabehandler")
    private List<UUID> databehandlere;

    public static DatabehandlingResponse buildFrom(Databehandling databehandling) {
        return DatabehandlingResponse.builder()
                .benyttesDatabehandler(databehandling.getBenyttesDatabehandler())
                .databehandlere(copyOf(databehandling.getDatabehandlere()))
                .build();
    }

}
