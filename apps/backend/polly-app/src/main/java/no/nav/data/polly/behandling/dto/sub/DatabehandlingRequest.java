package no.nav.data.polly.behandling.dto.sub;


import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.Validated;
import no.nav.data.polly.behandling.domain.sub.Databehandling;

import java.util.List;
import java.util.UUID;

import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StringUtils.formatList;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class DatabehandlingRequest implements Validated {

    private Boolean benyttesDatabehandler;
    @Singular("enDatabehandler")
    private List<String> databehandlere;

    @Override
    public void format() {
        setDatabehandlere(formatList(getDatabehandlere()));
        if (Boolean.FALSE.equals(getBenyttesDatabehandler())) {
            setDatabehandlere(List.of());
        }
    }

    @Override
    public void validate(FieldValidator validator) {
        databehandlere.forEach(databehandler -> validator.checkUUID(Fields.databehandlere, databehandler));
    }
    
    public Databehandling convertToDatabehandling() {
        return Databehandling.builder()
                .benyttesDatabehandler(getBenyttesDatabehandler())
                .databehandlere(convert(getDatabehandlere(), UUID::fromString))
                .build();
    }

    public static Databehandling convertToDatabehandlingNullSafe(DatabehandlingRequest request) {
        if (request == null) {
            return new Databehandling();
        }
        return request.convertToDatabehandling();
    }

    
}
