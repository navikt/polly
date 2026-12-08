package no.nav.data.polly.behandling.dto.sub;


import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.NomData;
import no.nav.data.polly.behandling.domain.sub.nomSeksjon;

import java.util.List;

import static no.nav.data.common.utils.StreamUtils.copyOf;
import static no.nav.data.common.utils.StringUtils.formatList;
import static no.nav.data.common.utils.StringUtils.formatListToUppercase;
import static no.nav.data.common.utils.StringUtils.toUpperCaseAndTrim;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class OrganiseringRequest implements Validated {

    @Schema(description = "Codelist DEPARTMENT")
    private String department; // TODO: Skal slettes
    private String nomAvdelingId;
    private String nomAvdelingNavn;
    private List<nomSeksjon> seksjoner;
    private List<NomData> fylker;
    private List<NomData> navKontorer;
    @Singular("enLinja")
    @Schema(description = "Codelist SUB_DEPARTMENT")
    private List<String> linja;
    @Singular("etTeam")
    private List<String> team;
    @Singular("etSystem")
    @Schema(description = "Codelist SYSTEM")
    private List<String> system;
    @Singular("enAvsender")
    @Schema(description = "Codelist SYSTEM")
    private List<String> avsender;

    @Override
    public void format() {
        setDepartment(toUpperCaseAndTrim(getDepartment()));
        setNomAvdelingId(getNomAvdelingId());
        setNomAvdelingNavn(getNomAvdelingNavn());
        setLinja(formatListToUppercase(getLinja()));
        setTeam(formatList(getTeam()));
        setSystem(formatListToUppercase(getSystem()));
        setAvsender(formatListToUppercase(getAvsender()));
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkCodelist(Fields.department, department, ListName.DEPARTMENT);
        linja.forEach(sd -> validator.checkCodelist(Fields.linja, sd, ListName.SUB_DEPARTMENT));
        system.forEach(s -> validator.checkCodelist(Fields.system, s, ListName.SYSTEM));
    }
    
    public Organisering convertToOrganisering() {
        return Organisering.builder()
                .department(getDepartment())
                .nomAvdelingId(getNomAvdelingId())
                .nomAvdelingNavn(getNomAvdelingNavn())
                .seksjoner(copyOf(getSeksjoner()))
                .fylker(copyOf(getFylker()))
                .navKontorer(copyOf(getNavKontorer()))
                .linja(copyOf(getLinja()))
                .team(copyOf(getTeam()))
                .system(copyOf(getSystem()))
                .avsender(copyOf(getAvsender()))
                .build();
    }

}
