package no.nav.data.polly.alert.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.polly.alert.domain.AlertEventLevel;
import no.nav.data.polly.alert.domain.AlertEventType;
import no.nav.data.polly.informationtype.dto.InformationTypeShortResponse;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
import no.nav.data.polly.utlevering.dto.UtleveringResponse;

import java.util.UUID;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class AlertEventResponse {

    private UUID id;
    private BehandlingShortResponse process; // TODO: process → behandling
    private InformationTypeShortResponse informationType;
    private UtleveringResponse disclosure; // TODO: utlevering
    private AlertEventType type;
    private AlertEventLevel level;

    private ChangeStampResponse changeStamp;
}
