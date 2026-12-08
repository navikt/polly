package no.nav.data.polly.behandling.domain.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodelistResponse;

import java.io.Serial;
import java.io.Serializable;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Organisering implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private String department; // TODO: Skal slettes
    private String nomAvdelingId;
    private String nomAvdelingNavn;
    private List<nomSeksjon> seksjoner;
    private List<NomData> fylker;
    private List<NomData> navKontorer;
    private List<String> linja;
    private List<String> team;
    private List<String> system;
    private List<String> avsender;

    // TODO: Avhengighet utover
    public CodelistResponse getDepartmentCodeResponse() {
        return CodelistStaticService.getCodelistResponse(ListName.DEPARTMENT, getDepartment());
    }

    // TODO: Avhengighet utover
    public List<CodelistResponse> getLinjaCodeResponses() {
        return CodelistStaticService.getCodelistResponseList(ListName.SUB_DEPARTMENT, getLinja());
    }

    // TODO: Avhengighet utover
    public List<CodelistResponse> getSystemCodeResponses() {
        return CodelistStaticService.getCodelistResponseList(ListName.SYSTEM, getSystem());
    }

    // TODO: Avhengighet utover
    public List<CodelistResponse> getAvsenderCodeResponses() {
        return CodelistStaticService.getCodelistResponseList(ListName.SYSTEM, getAvsender());
    }

}
