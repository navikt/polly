package no.nav.data.polly.utlevering.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import no.nav.data.common.auditing.domain.Auditable;
import no.nav.data.common.utils.DateUtil;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.UsedInInstance;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;
import no.nav.data.polly.behandling.domain.repo.BehandlingVeryShort;
import no.nav.data.polly.utlevering.dto.UtleveringRequest;
import no.nav.data.polly.utlevering.dto.UtleveringResponse;
import no.nav.data.polly.utlevering.dto.UtleveringSummaryResponse;
import no.nav.data.polly.utlevering.dto.UtleveringUtenforEuEosResponse;
import org.hibernate.annotations.Type;

import java.util.List;
import java.util.UUID;

import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.copyOf;

@Data
@Builder
@EqualsAndHashCode(callSuper = false, onlyExplicitlyIncluded = true)
@AllArgsConstructor
@NoArgsConstructor
@Entity
@Table(name = "UTLEVERING")
public class Utlevering extends Auditable {

    @Id
    @Column(name = "ID")
    @EqualsAndHashCode.Include
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @Valid
    @NotNull
    @Builder.Default
    @Type(value = JsonBinaryType.class)
    @Column(name = "DATA", nullable = false)
    private UtleveringData data = new UtleveringData();

    // TODO: Snu avhengigheten innover
    public Utlevering convertFromRequest(UtleveringRequest request) {
        data.setNavn(request.getNavn());
        data.setYtterligereBeskrivelse(request.getYtterligereBeskrivelse());
        data.setMottaker(request.getMottaker());
        data.setFormal(request.getFormal());
        data.setGyldigFra(DateUtil.parseStart(request.getGyldigFra()));
        data.setGyldigTil(DateUtil.parseEnd(request.getGyldigTil()));
        data.setBehandlingsgrunnlag(convert(request.getBehandlingsgrunnlag(), LegalBasisRequest::convertToDomain));
        data.setDokumentId(request.getDokumentId() != null ? UUID.fromString(request.getDokumentId()) : null);
        data.setOpplysningstypIder(convert(request.getOpplysningstypIder(), UUID::fromString));
        data.setBehandlingIder(convert(request.getBehandlingIder(), UUID::fromString));
        data.setUtenforEuEos(UtleveringUtenforEuEos.convertUtenforEuEos(request.getUtenforEuEos()));
        data.setP360Saksnummer(request.getP360Saksnummer());
        data.setThirdCountryReceiver(request.getThirdCountryReceiver());
        data.setUnntakTaushetspliktVurdert(request.getUnntakTaushetspliktVurdert());
        data.setUnntakTaushetspliktBeskrivelse(request.getUnntakTaushetspliktBeskrivelse());
        data.setAvdeling(request.getAvdeling());
        data.setNomAvdelingId(request.getNomAvdelingId());
        data.setNomAvdelingNavn(request.getNomAvdelingNavn());
        data.setTeam(copyOf(request.getTeam()));
        // Merk: version skal ALDRI kopieres fra requesten til entitet. 
        return this;
    }

    // TODO: Snu avhengigheten innover
    public UtleveringResponse convertToResponse() {
        return UtleveringResponse.builder()
                .id(id)
                .navn(data.getNavn())
                .ytterligereBeskrivelse(data.getYtterligereBeskrivelse())
                .mottaker(CodelistStaticService.getCodelistResponse(ListName.THIRD_PARTY, data.getMottaker()))
                .formal(data.getFormal())
                .behandlingsgrunnlag(convert(data.getBehandlingsgrunnlag(), LegalBasis::convertToResponse))
                .gyldigFra(data.getGyldigFra())
                .gyldigTil(data.getGyldigTil())
                .dokumentId(data.getDokumentId())
                .opplysningstypIder(copyOf(data.getOpplysningstypIder()))
                .behandlingIder(copyOf(data.getBehandlingIder()))
                .utenforEuEos(UtleveringUtenforEuEosResponse.buildFrom(data.getUtenforEuEos() != null ? data.getUtenforEuEos() : new UtleveringUtenforEuEos()))
                .p360Saksnummer(data.getP360Saksnummer())
                .thirdCountryReceiver(data.getThirdCountryReceiver())
                .unntakTaushetspliktVurdert(data.getUnntakTaushetspliktVurdert())
                .unntakTaushetspliktBeskrivelse(data.getUnntakTaushetspliktBeskrivelse())
                .avdeling(CodelistStaticService.getCodelistResponse(ListName.DEPARTMENT, data.getAvdeling()))
                .nomAvdelingId(data.getNomAvdelingId())
                .nomAvdelingNavn(data.getNomAvdelingNavn())
                .team(copyOf(data.getTeam()))
                .changeStamp(convertChangeStampResponse())
                .version(getVersion())
                .build();
    }

    public UsedInInstance getInstanceIdentification() {
        return new UsedInInstance(id.toString(), data.getNavn());
    }

    public UtleveringSummaryResponse convertToSummary(List<BehandlingVeryShort> behandlinger) {
        return UtleveringSummaryResponse.builder()
                .id(id)
                .navn(data.getNavn())
                .mottaker(CodelistStaticService.getCodelistResponse(ListName.THIRD_PARTY, data.getMottaker()))
                .behandlinger(convert(behandlinger, BehandlingVeryShort::toResponse))
                .behandlingsgrunnlagAntall(data.getBehandlingsgrunnlag().size())
                .build();
    }

}
