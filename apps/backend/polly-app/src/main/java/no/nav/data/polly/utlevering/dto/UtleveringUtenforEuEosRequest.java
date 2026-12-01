package no.nav.data.polly.utlevering.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;

import java.util.List;

import static no.nav.data.common.utils.StringUtils.formatList;
import static org.apache.commons.lang3.StringUtils.trimToNull;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class UtleveringUtenforEuEosRequest implements Validated {

    private Boolean utleveresPersonopplysningerUtenforEuEos;
    @Singular("leggTilLand")
    private List<String> land;
    private String trygdeavtalereferanse;
    private String trygdeomrade;

    @Override
    public void format() {
        if (Boolean.TRUE.equals(utleveresPersonopplysningerUtenforEuEos)) {
            setLand(formatList(getLand()));
            setTrygdeavtalereferanse(trimToNull(getTrygdeavtalereferanse()));
            setTrygdeomrade(trimToNull(getTrygdeomrade()));
        } else {
            setLand(null);
            setTrygdeavtalereferanse(null);
            setTrygdeomrade(null);
        }
    }

    @Override
    public void validate(FieldValidator validator) {
    }
}
