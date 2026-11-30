package no.nav.data.polly.utlevering.dto;


import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.With;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.RequestElement;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;

import java.util.ArrayList;
import java.util.List;

import static no.nav.data.common.swagger.SwaggerConfig.LOCAL_DATE;
import static no.nav.data.common.utils.DateUtil.DEFAULT_END;
import static no.nav.data.common.utils.DateUtil.ORIG_START;
import static no.nav.data.common.utils.StringUtils.formatList;
import static no.nav.data.common.utils.StringUtils.toUpperCaseAndTrim;
import static org.apache.commons.lang3.StringUtils.trimToNull;

@With
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class UtleveringRequest implements RequestElement {

    private String id;
    private String navn;
    private String ytterligereBeskrivelse;
    @Schema(description = "Codelist THIRD_PARTY")
    private String mottaker;
    private String formal;
    @Schema(type = LOCAL_DATE, example = ORIG_START)
    private String gyldigFra; // TODO: Skal fjernes
    @Schema(type = LOCAL_DATE, example = DEFAULT_END)
    private String gyldigTil; // TODO: Skal fjernes
    @Singular("leggTilBehandlingsgrunnlag")
    private List<LegalBasisRequest> behandlingsgrunnlag = new ArrayList<>();
    private String dokumentId;
    private List<String> behandlingIder;
    private List<String> opplysningstypIder;
    private UtleveringUtenforEuEosRequest utenforEuEos;
    private Boolean thirdCountryReceiver; // TODO: Skal fjernes
    private String p360Saksnummer;
    private Boolean unntakTaushetspliktVurdert;
    private String unntakTaushetspliktBeskrivelse;
    private String avdeling;
    private String nomAvdelingId;
    private String nomAvdelingNavn;

    private List<String> team;

    private boolean update;
    private int requestIndex;

    @Schema(description = "Versjonen klienten sist leste. Må sendes ved oppdatering (optimistisk låsing)")
    private Integer version; // For optimistisk låsing, må sendes ved oppdatering, og ikke kopieres til entity.

    @Override
    public String getIdentifyingFields() {
        return getId();
    }

    @Override
    public void format() {
        setMottaker(toUpperCaseAndTrim(getMottaker()));
        setNavn(trimToNull(getNavn()));
        setYtterligereBeskrivelse(trimToNull(getYtterligereBeskrivelse()));
        setFormal(trimToNull(getFormal()));
        setDokumentId(trimToNull(getDokumentId()));
        setBehandlingIder(formatList(getBehandlingIder()));
        setOpplysningstypIder(formatList(getOpplysningstypIder()));
        setP360Saksnummer(trimToNull(getP360Saksnummer()));
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkUUID(Fields.id, id);
        validator.checkId(this);
        validator.checkBlank(Fields.navn, navn);
        validator.checkRequiredCodelist(Fields.mottaker, mottaker, ListName.THIRD_PARTY);
        validator.checkDate(Fields.gyldigFra, gyldigFra);
        validator.checkDate(Fields.gyldigTil, gyldigTil);
        validator.validateType(Fields.behandlingsgrunnlag, behandlingsgrunnlag);
        validator.checkUUID(Fields.dokumentId, dokumentId);
        getBehandlingIder().forEach(it -> validator.checkUUID(Fields.behandlingIder, it));
        getOpplysningstypIder().forEach(it -> validator.checkUUID(Fields.opplysningstypIder, it));
    }
}
