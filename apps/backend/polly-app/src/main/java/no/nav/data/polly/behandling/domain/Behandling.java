package no.nav.data.polly.behandling.domain;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import kotlin.uuid.Uuid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;
import no.nav.data.common.auditing.domain.Auditable;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.common.utils.DateUtil;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.codelist.dto.CodelistResponse;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.legalbasis.dto.LegalBasisRequest;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.domain.sub.KiBruk;
import no.nav.data.polly.behandling.dto.BehandlingRequest;
import no.nav.data.polly.behandling.dto.BehandlingResponse;
import no.nav.data.polly.behandling.dto.BehandlingShortResponse;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingRequest;
import no.nav.data.polly.behandling.dto.sub.DatabehandlingResponse;
import org.hibernate.annotations.Type;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static java.util.Comparator.comparing;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.safeStream;
import static no.nav.data.polly.behandling.domain.sub.Pvk.convertPvk;
import static no.nav.data.polly.behandling.domain.sub.Lagringsbehov.convertLagringsbehov;

@Data
@Builder
@ToString(exclude = {"policies"})
@EqualsAndHashCode(callSuper = false, onlyExplicitlyIncluded = true)
@AllArgsConstructor
@NoArgsConstructor
@Entity
@Table(name = "BEHANDLING")
public class Behandling extends Auditable {

    @Id
    @Column(name = "ID")
    @EqualsAndHashCode.Include
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @Valid
    @Builder.Default
    @NotNull
    @Type(value = JsonBinaryType.class)
    @Column(name = "DATA", nullable = false)
    private BehandlingData data = new BehandlingData();

    @Builder.Default
    @OneToMany(mappedBy = "process") // TODO: process → behandling
    private Set<Policy> policies = new HashSet<>(); // TODO: Opplysningstyper

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "BEHANDLINGSNIVAA", nullable = false)
    private BehandlingsNivaa behandlingsNivaa = BehandlingsNivaa.VANLIG;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "OVERORDNET_BEHANDLING")
    private Behandling overordnetBehandling;

    @OneToMany(fetch = FetchType.LAZY, mappedBy = "overordnetBehandling")
    private List<Behandling> underordnetBehandlinger;

    // Added outside builder to enforce backreference
    public void addPolicy(Policy policy) {
        if (policy != null) {
            policies.add(policy);
            policy.setProcess(this); // TODO: process → behandling
        }
    }

    public boolean isActive() {
        return DateUtil.isNow(data.getGyldigFra(), data.getGyldigTil());
    }

    // TODO: Snu avhengigheten innover
    public BehandlingResponse convertToResponse() {
        return BehandlingResponse.builder()
                .id(id)
                .behandlingsnummer(data.getBehandlingsnummer())
                .navn(data.getNavn())
                .formal(data.getFormal())
                .ytterligereBeskrivelse(data.getYtterligereBeskrivelse())
                .behandlingsaktivitet(getBehandlingsaktivitetCodeResponses())
                .organisering(OrganiseringResponse.buildFrom(data.getOrganisering()))
                .fellesBehandlingsansvarlig(getFellesBehandlingsansvarligCodeResponse())
                .gyldigFra(data.getGyldigFra())
                .gyldigTil(data.getGyldigTil())
                .behandlingsgrunnlag(convert(data.getBehandlingsgrunnlag(), LegalBasis::convertToResponse))
                .brukerAlleOpplysningstyper(data.isBrukerAlleOpplysningstyper())
                .helautomatiskBehandling(data.getHelautomatiskBehandling())
                .benyttesProfilering(data.getBenyttesProfilering())
                .kiBruk(data.getKiBruk())
                .databehandling(DatabehandlingResponse.buildFrom(data.getDatabehandling()))
                .lagringsbehov(data.getLagringsbehov().convertToResponse())
                .pvk(data.getPvk().convertToResponse())
                // If we dont include policies avoid loading them all from DB
                .changeStamp(ChangeStampResponse.from(this))
                .status(data.getStatus())
                .revisjonsBegrunnelse(data.getRevisjonsBegrunnelse())
                .overordnetBehandling(overordnetBehandling == null ? null : overordnetBehandling.convertToShortResponse())
                .behandlingsNivaa(behandlingsNivaa)
                .relasjonsDato(data.getRelasjonsDato())
                .sistGodkjentAvvikFraOverordnetBehandling(data.getSistGodkjentAvvikFraOverordnetBehandling())
                .avviksBegrunnelse(data.getAvviksBegrunnelse())
                .version(getVersion())
                .build();
    }

    // TODO: Snu avhengigheten innover
    public BehandlingResponse convertToResponseWithPoliciesAndUnderordnetBehandlinger() {
        var response = convertToResponse();
        response.setPolicies(convert(policies, policy -> policy.convertToResponse(false)));
        response.setUnderordnetBehandlinger(convert(underordnetBehandlinger, Behandling::convertToShortResponse));
        response.setChangeStamp(convertChangeStampResponse());
        return response;
    }

    // TODO: Snu avhengigheten innover
    public Behandling copyFieldsFrom(BehandlingRequest request) {
        if (!request.isUpdate()) {
            data.setBehandlingsnummer(request.getNyttBehandlingsnummer());
        }

        data.setNavn(request.getNavn());
        behandlingsNivaa = request.getBehandlingsNivaa() == null ? BehandlingsNivaa.VANLIG : request.getBehandlingsNivaa();
        data.setBehandlingsaktivitet(List.copyOf(request.getBehandlingsaktivitet()));
        data.setFormal(request.getFormal());
        data.setYtterligereBeskrivelse(request.getYtterligereBeskrivelse());
        data.setOrganisering(request.getOrganisering() == null ? new Organisering() : request.getOrganisering().convertToOrganisering());
        data.setFellesBehandlingsansvarlig(request.getFellesBehandlingsansvarlig());
        data.setGyldigFra(DateUtil.parseStart(request.getGyldigFra()));
        data.setGyldigTil(DateUtil.parseEnd(request.getGyldigTil()));
        data.setBehandlingsgrunnlag(convert(request.getBehandlingsgrunnlag(), LegalBasisRequest::convertToDomain));
        data.setBrukerAlleOpplysningstyper(request.isBrukerAlleOpplysningstyper());
        data.setAvviksBegrunnelse(request.getAvviksBegrunnelse());
        data.setHelautomatiskBehandling(request.getHelautomatiskBehandling());
        data.setBenyttesProfilering(request.getBenyttesProfilering());
        data.setKiBruk(request.getKiBruk() == null ? new KiBruk() : request.getKiBruk().convertToKiBruk());
        data.setDatabehandling(DatabehandlingRequest.convertToDatabehandlingNullSafe(request.getDatabehandling()));
        data.setLagringsbehov(convertLagringsbehov(request.getLagringsbehov()));
        data.setPvk(convertPvk(request.getPvk()));
        if (request.getStatus() == BehandlingsStatus.TRENGER_REVISJON && data.getStatus() != BehandlingsStatus.TRENGER_REVISJON) {
            data.setStatus(BehandlingsStatus.UNDER_ARBEID);
        } else {
            data.setStatus(request.getStatus());
        }
        if (request.getStatus() != BehandlingsStatus.TRENGER_REVISJON) {
            data.setRevisjonsBegrunnelse(null);
        }
        // Merk: version skal ALDRI kopieres fra requesten til entitet. 
        return this;
    }

    // TODO: Snu avhengigheten innover
    public BehandlingShortResponse convertToShortResponse() {
        return BehandlingShortResponse.builder()
                .id(getId())
                .navn(data.getNavn())
                .behandlingsnummer(data.getBehandlingsnummer())
                .formal(data.getFormal())
                .behandlingsaktivitet(getBehandlingsaktivitetCodeResponses())
                .organisering(OrganiseringResponse.buildFrom(data.getOrganisering()))
                .fellesBehandlingsansvarlig(getFellesBehandlingsansvarligCodeResponse())
                .status(getData().getStatus())
                .gyldigTil(getData().getGyldigTil())
                .changeStamp(super.convertChangeStampResponse())
                .behandlingsNivaa(behandlingsNivaa)
                .build();
    }

    // TODO: Snu avhengigheten innover
    public List<CodelistResponse> getBehandlingsaktivitetCodeResponses() {
        return CodelistStaticService.getCodelistResponseList(ListName.PURPOSE, data.getBehandlingsaktivitet());
    }

    // TODO: Snu avhengigheten innover
    private CodelistResponse getFellesBehandlingsansvarligCodeResponse() {
        return CodelistStaticService.getCodelistResponse(ListName.THIRD_PARTY, data.getFellesBehandlingsansvarlig());
    }

    @Override
    public ChangeStampResponse convertChangeStampResponse() {
        ChangeStampResponse cs = super.convertChangeStampResponse();
        var policyCs = safeStream(getPolicies()).map(Auditable::convertChangeStampResponse).max(comparing(ChangeStampResponse::getLastModifiedDate));
        return policyCs.isPresent() && policyCs.get().getLastModifiedDate().isAfter(cs.getLastModifiedDate()) ? policyCs.get() : cs;
    }

}
