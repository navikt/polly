package no.nav.data.polly.behandling.dto.sub;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;

import static org.apache.commons.lang3.StringUtils.trimToNull;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class LagringsbehovRequest implements Validated {

    private Boolean omfattesAvLagringsVedtak;
    private Integer lagringstidMnd;
    private String lagresFra;
    private String referanse;

    @Override
    public void format() {
        setLagresFra(trimToNull(getLagresFra()));
        setReferanse(trimToNull(getReferanse()));
    }

    @Override
    public void validate(FieldValidator validator) {

    }
}
