package no.nav.data.polly.behandling.dto;

import lombok.Builder;
import lombok.Data;
import no.nav.data.common.template.Model;
import no.nav.data.common.template.Template;
import no.nav.data.polly.codelist.dto.CodelistResponse;

import java.util.List;
import java.util.stream.Collectors;

@Data
@Builder
public class NeedsRevisionModel implements Model {

    private final Template template;

    private final List<BehandlingData> behandlinger;
    private final String revisjonsBegrunnelse;
    private final String revisionRequestedBy;

    @Data
    @Builder
    public static class BehandlingData {

        private final String behandlingUrl;
        private final List<CodelistResponse> behandlingsaktivitet;
        private final String navn;

        public String getBehandlingsaktivitetNavn() {
            return behandlingsaktivitet.stream().map(CodelistResponse::getShortName).collect(Collectors.joining(", "));
        }

    }
}
