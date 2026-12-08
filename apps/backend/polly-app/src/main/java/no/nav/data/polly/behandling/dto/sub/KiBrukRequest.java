package no.nav.data.polly.behandling.dto.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.utils.DateUtil;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.behandling.domain.sub.KiBruk;

import static org.apache.commons.lang3.StringUtils.trimToNull;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class KiBrukRequest implements Validated {
    private Boolean benyttesKi;
    private String rolleBeskrivelse;
    private Boolean gjenbrukesPersonopplysninger;
    private String gyldigFra;
    private String gyldigTil;
    private String modellregId;

    @Override
    public void format() {
        setRolleBeskrivelse(trimToNull(rolleBeskrivelse));
        setModellregId(trimToNull(modellregId));
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkDate(Fields.gyldigFra, gyldigFra);
        validator.checkDate(Fields.gyldigTil, gyldigTil);
    }

    public KiBruk convertToKiBruk() {
        return KiBruk.builder()
                .benyttesKi(benyttesKi)
                .rolleBeskrivelse(rolleBeskrivelse)
                .gjenbrukesPersonopplysninger(gjenbrukesPersonopplysninger)
                .gyldigFra(DateUtil.parse(gyldigFra))
                .gyldigTil(DateUtil.parse(gyldigTil))
                .modellregId(modellregId)
                .build();
    }
}
