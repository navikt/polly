package no.nav.data.polly.behandling.dto.sub;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.NomData;
import no.nav.data.polly.behandling.domain.sub.nomSeksjon;

import java.util.List;

import static no.nav.data.common.utils.StreamUtils.nullToEmptyList;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonPropertyOrder({"department", "linja", "team", "system"})
public class OrganiseringResponse {

    private CodelistResponse department; // TODO: Skal slettes
    private String nomAvdelingId;
    private String nomAvdelingNavn;
    private List<nomSeksjon> seksjoner;
    private List<NomData> fylker;
    private List<NomData> navKontorer;
    @Singular("enLinja")
    private List<CodelistResponse> linja;
    @Singular("etTeam")
    private List<String> team;
    @Singular("etSystem")
    private List<CodelistResponse> system;
    @Singular("enAvsender")
    private List<CodelistResponse> avsender;

    public static OrganiseringResponse buildFrom(Organisering organisering) {
        return OrganiseringResponse.builder()
                .department(organisering.getDepartmentCodeResponse())
                .nomAvdelingId(organisering.getNomAvdelingId())
                .nomAvdelingNavn(organisering.getNomAvdelingNavn())
                .seksjoner(nullToEmptyList(organisering.getSeksjoner()))
                .fylker(nullToEmptyList(organisering.getFylker()))
                .navKontorer(nullToEmptyList(organisering.getNavKontorer()))
                .linja(organisering.getLinjaCodeResponses())
                .team(nullToEmptyList(organisering.getTeam()))
                .system(organisering.getSystemCodeResponses())
                .avsender(organisering.getAvsenderCodeResponses())
                .build();
    }

}
