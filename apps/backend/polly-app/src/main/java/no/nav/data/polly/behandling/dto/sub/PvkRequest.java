package no.nav.data.polly.behandling.dto.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.behandling.domain.sub.IngenPvkArsak;

import java.util.List;
import java.util.regex.Pattern;

import static org.apache.commons.lang3.StringUtils.trimToNull;
import static org.apache.commons.lang3.StringUtils.upperCase;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class PvkRequest implements Validated {

    public static final Pattern NAV_IDENT_PATTERN = Pattern.compile("[A-Z][0-9]{6}");

    private Boolean behovForPvk;
    private String referanseTilPvk;
    private String annenBegrunnelse;
    @Singular("enBegrunnelseForIngenPvk")
    private List<IngenPvkArsak> begrunnelseForIngenPvk;
    private boolean innfortINav;
    private String risikoeier;
    private String risikoeierAnsvar;

    @Override
    public void format() {
        setAnnenBegrunnelse(trimToNull(getAnnenBegrunnelse()));
        setReferanseTilPvk(trimToNull(getReferanseTilPvk()));
        setRisikoeier(upperCase(trimToNull(getRisikoeier())));
        setRisikoeierAnsvar(trimToNull(getRisikoeierAnsvar()));
        if (!Boolean.FALSE.equals(behovForPvk)) {
            setBegrunnelseForIngenPvk(List.of());
        }
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkPattern(Fields.risikoeier, risikoeier, NAV_IDENT_PATTERN);
    }
}
