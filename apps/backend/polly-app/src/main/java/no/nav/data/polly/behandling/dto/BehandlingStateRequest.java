package no.nav.data.polly.behandling.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.alert.domain.AlertEventType;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class BehandlingStateRequest implements Validated {

    public enum BehandlingState {
        YES, NO, UNKNOWN
    }

    public enum BehandlingField {
        PVK, BENYTTES_PROFILERING, BENYTTES_KI, HELAUTOMATISK_BEHANDLING, LAGRINGSBEHOV,
        BENYTTES_DATABEHANDLER,

        // Not real true/false/null field, see repository
        PVK_REFERANSE_MISSING,
        LAGRINGSBEHOV_LAGRINGSTID_MISSING,
        FELLES_BEHANDLINGSANSVARLIG,

        // Alert events
        // TODO: Fagtermer ikke unifisert.
        EXCESS_INFO(true),
        USES_ALL_INFO_TYPE(true),
        MISSING_LEGAL_BASIS(true),
        MISSING_ARTICLE_6(true),
        MISSING_ARTICLE_9(true);

        public final boolean alertEvent;

        BehandlingField() {
            this(false);
        }

        BehandlingField(boolean alertEvent) {
            this.alertEvent = alertEvent;
            if (alertEvent) {
                AlertEventType.valueOf(name());
            }
        }
    }

    public enum BehandlingsStatusFilter {
        FERDIG(BehandlingsStatus.FERDIG),
        UNDER_ARBEID(BehandlingsStatus.UNDER_ARBEID),
        TRENGER_REVISJON(BehandlingsStatus.TRENGER_REVISJON),
        ALL;

        public final BehandlingsStatus behandlingsStatus;

        BehandlingsStatusFilter(BehandlingsStatus behandlingsStatus) {
            this.behandlingsStatus = behandlingsStatus;
        }

        BehandlingsStatusFilter() {
            behandlingsStatus = null;
        }
    }

    private BehandlingField behandlingField;
    private BehandlingState behandlingState;
    private BehandlingsStatusFilter behandlingsStatus;
    private String nomAvdelingId;
    private String seksjonId;
    private String productAreaId;

    @Override
    public void validate(FieldValidator validator) {
        validator.checkRequiredEnum(Fields.behandlingField, behandlingField);
        validator.checkRequiredEnum(Fields.behandlingState, behandlingState);
        validator.checkUUID(Fields.productAreaId, productAreaId);
    }

    @Override
    public void format() {
        behandlingsStatus = behandlingsStatus != null ? behandlingsStatus : BehandlingsStatusFilter.ALL;
    }

}
