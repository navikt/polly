package no.nav.data.polly.process.dpprocess.dto; // TODO: no.nav.data.polly.behandling.dpprocess.dto

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.common.utils.DateUtil;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.process.dpprocess.dto.sub.DpRetentionResponse;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingResponse;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"id", "name", "affiliation", "externalProcessResponsible", "start", "end", "active",
        "dataProcessingAgreements", "subDataProcessing",
        "purposeDescription", "description", "art9", "art10", "retention", "changeStamp"})
public class DpProcessResponse {

    private UUID id;
    private String name;
    private OrganiseringResponse affiliation; // TODO: organisering
    private CodelistResponse externalProcessResponsible;
    private LocalDate start;
    private LocalDate end;

    @Singular
    private List<String> dataProcessingAgreements;
    private DatabehandlingResponse subDataProcessing; // TODO: databehandling

    private String purposeDescription;
    private String description;
    private Boolean art9;
    private Boolean art10;

    private DpRetentionResponse retention;
    private int dpProcessNumber;

    private ChangeStampResponse changeStamp;
    private Integer version; // For optimistisk låsing, kopieres fra entity (etter flush) og sendes til klienten


    public boolean isActive() {
        return DateUtil.isNow(start, end);
    }
}
