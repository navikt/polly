package no.nav.data.polly.behandling.dto;

import java.util.List;

import org.jspecify.annotations.Nullable;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingField;
import no.nav.data.polly.behandling.dto.BehandlingStateRequest.BehandlingState;

@Data
@Builder
@AllArgsConstructor
public class StateDbRequest {

    private final BehandlingField behandlingField;
    private final BehandlingState behandlingState;
    @Nullable
    private final String nomAvdelingId;
    @Nullable
    private final String seksjonId;
    @Nullable
    private final List<String> teamIds;
    @Nullable
    private final BehandlingsStatus status;

}
