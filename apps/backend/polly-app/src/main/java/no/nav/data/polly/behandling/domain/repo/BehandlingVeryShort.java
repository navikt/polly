package no.nav.data.polly.behandling.domain.repo;

import no.nav.data.common.utils.JsonUtils;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.behandling.domain.sub.Organisering;
import no.nav.data.polly.behandling.dto.BehandlingVeryShortResponse;
import no.nav.data.polly.behandling.dto.sub.OrganiseringResponse;

import java.util.Arrays;
import java.util.UUID;

public interface BehandlingVeryShort {

    UUID getId();

    String getNavn();

    int getBehandlingsnummer();

    String getBehandlingsaktivitetJsonArray();

    String getOrganiseringJson();

    default BehandlingVeryShortResponse toResponse() {
        var behandlingsaktivitetCodes = JsonUtils.toObject(getBehandlingsaktivitetJsonArray(), String[].class);
        var organisering = JsonUtils.toObject(getOrganiseringJson(), Organisering.class);
        var behandlingsaktivitet = CodelistStaticService.getCodelistResponseList(ListName.PURPOSE, Arrays.asList(behandlingsaktivitetCodes));
        var organiseringResponse = OrganiseringResponse.buildFrom(organisering);

        return BehandlingVeryShortResponse.builder()
                .id(getId())
                .navn(getNavn())
                .behandlingsnummer(getBehandlingsnummer())
                .behandlingsaktivitet(behandlingsaktivitet)
                .organisering(organiseringResponse)
                .build();
    }

}
