package no.nav.data.polly.behandling.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Singular;
import lombok.experimental.FieldNameConstants;
import no.nav.data.common.validator.FieldValidator;
import no.nav.data.common.validator.RequestElement;
import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingRequest;
import no.nav.data.polly.behandling.dto.sub.KiBrukRequest;
import no.nav.data.polly.behandling.dto.sub.LagringsbehovRequest;
import no.nav.data.polly.behandling.dto.sub.OrganiseringRequest;
import no.nav.data.polly.behandling.dto.sub.PvkRequest;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;

import java.util.List;
import java.util.UUID;

import static no.nav.data.common.swagger.SwaggerConfig.LOCAL_DATE;
import static no.nav.data.common.utils.DateUtil.DEFAULT_END;
import static no.nav.data.common.utils.DateUtil.ORIG_START;
import static no.nav.data.common.utils.StringUtils.formatListToUppercase;
import static no.nav.data.common.utils.StringUtils.toUpperCaseAndTrim;
import static org.apache.commons.lang3.StringUtils.trimToNull;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@FieldNameConstants
public class BehandlingRequest implements RequestElement {

    private String id;
    private String navn;
    private String formal;
    private String ytterligereBeskrivelse;
    @Singular("enBehandlingsaktivitet")
    @Schema(description = "Codelist PURPOSE")
    private List<String> behandlingsaktivitet;
    @Schema(description = "Codelist THIRD_PARTY")
    private String fellesBehandlingsansvarlig;
    private OrganiseringRequest organisering;

    @Schema(type = LOCAL_DATE, example = ORIG_START)
    private String gyldigFra;
    @Schema(type = LOCAL_DATE, example = DEFAULT_END)
    private String gyldigTil;
    private List<LegalBasisRequest> behandlingsgrunnlag;

    private boolean brukerAlleOpplysningstyper;
    private Boolean helautomatiskBehandling;
    private Boolean benyttesProfilering;
    private KiBrukRequest kiBruk;
    private DatabehandlingRequest databehandling;
    private LagringsbehovRequest lagringsbehov;
    private PvkRequest pvk;
    private BehandlingsStatus status;

    private BehandlingsNivaa behandlingsNivaa;

    private UUID overordnetBehandling;

    private boolean update;
    private int requestIndex;

    @JsonIgnore
    private int nyttBehandlingsnummer;

    private String avviksBegrunnelse;

    @Schema(description = "Versjonen klienten sist leste. Må sendes ved oppdatering (optimistisk låsing)")
    private Integer version;  // For optimistisk låsing, må sendes ved oppdatering, og ikke kopieres til entity.

    @Override
    public String getIdentifyingFields() {
        return navn;
    }

    @Override
    public void format() {
        setBehandlingsaktivitet(formatListToUppercase(getBehandlingsaktivitet()));
        setFellesBehandlingsansvarlig(toUpperCaseAndTrim(getFellesBehandlingsansvarlig()));
        setFormal(trimToNull(getFormal()));
        setYtterligereBeskrivelse(trimToNull(getYtterligereBeskrivelse()));
        setAvviksBegrunnelse(trimToNull(getAvviksBegrunnelse()));

        setOrganisering(getOrganisering() != null ? getOrganisering() : new OrganiseringRequest());
        setDatabehandling(getDatabehandling() != null ? getDatabehandling() : new DatabehandlingRequest());
        setKiBruk(getKiBruk() != null ? getKiBruk() : new KiBrukRequest());
        setLagringsbehov(getLagringsbehov() != null ? getLagringsbehov() : new LagringsbehovRequest());
        setPvk(getPvk() != null ? getPvk() : new PvkRequest());

        if (status == null) {
            setStatus(BehandlingsStatus.UNDER_ARBEID);
        }
    }

    @Override
    public void validate(FieldValidator validator) {
        validator.checkUUID(Fields.id, id);
        validator.checkId(this);
        validator.checkBlank(Fields.navn, navn);
        validator.checkRequiredCodelists(Fields.behandlingsaktivitet, behandlingsaktivitet, ListName.PURPOSE);
        validator.checkCodelist(Fields.fellesBehandlingsansvarlig, fellesBehandlingsansvarlig, ListName.THIRD_PARTY);
        validator.checkDate(Fields.gyldigFra, gyldigFra);
        validator.checkDate(Fields.gyldigTil, gyldigTil);
        validator.validateType(Fields.behandlingsgrunnlag, behandlingsgrunnlag);

        validator.validateType(Fields.organisering, organisering);
        validator.validateType(Fields.databehandling, databehandling);
        validator.validateType(Fields.lagringsbehov, lagringsbehov);
        validator.validateType(Fields.pvk, pvk);
        validator.validateType(Fields.kiBruk, kiBruk);
        validator.checkDate(Fields.gyldigTil, gyldigTil);
    }

}
