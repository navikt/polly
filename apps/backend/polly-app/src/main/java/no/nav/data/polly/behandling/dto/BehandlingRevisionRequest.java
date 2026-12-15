package no.nav.data.polly.behandling.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.utils.StringUtils;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.codelist.domain.ListName;

import java.util.UUID;

import static org.apache.commons.lang3.StringUtils.trim;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class BehandlingRevisionRequest implements Validated {
    
    // TODO: Fagtermene her er ikke oversatt. Gjøres når vi har oversatt fagtermene i kodeverk.

    public enum BehandlingSelection {
        ALL,
        ONE,
        DEPARTMENT,
        PRODUCT_AREA,
    }

    private BehandlingSelection behandlingSelection;
    private UUID behandlingId;
    @Schema(description = "Codelist DEPARTMENT")
    private String department;
    private String productAreaId;
    private String revisjonsBegrunnelse;
    private boolean ferdigOnly;

    @Override
    public void format() {
        setDepartment(StringUtils.toUpperCaseAndTrim(department));
        setProductAreaId(trim(productAreaId));
        setRevisjonsBegrunnelse(trim(revisjonsBegrunnelse));
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkNull(Fields.behandlingSelection, behandlingSelection);
        validator.checkBlank(Fields.revisjonsBegrunnelse, revisjonsBegrunnelse);
        switch (behandlingSelection) {
            case ONE -> validator.checkNull(Fields.behandlingId, behandlingId);
            case DEPARTMENT -> validator.checkRequiredCodelist(Fields.department, department, ListName.DEPARTMENT);
            case PRODUCT_AREA -> validator.checkNull(Fields.productAreaId, productAreaId);
        }
    }
}
