package no.nav.data.common.template;

import no.nav.data.common.security.SecurityProperties;
import no.nav.data.common.template.FreemarkerConfig.FreemarkerService;
import no.nav.data.common.utils.MdcUtils;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.dto.NeedsRevisionModel;
import no.nav.data.polly.behandling.dto.NeedsRevisionModel.BehandlingData;
import org.springframework.stereotype.Service;

import java.util.List;

import static no.nav.data.common.utils.StreamUtils.convert;

@Service
public class TemplateService {

    private final FreemarkerService freemarkerService;
    private final String baseUrl;

    public TemplateService(FreemarkerService freemarkerService, SecurityProperties securityProperties) {
        this.freemarkerService = freemarkerService;
        baseUrl = securityProperties.findBaseUrl();
    }

    public String needsRevision(List<Behandling> behandlinger) {
        var behandlingDataList = convert(behandlinger, b -> BehandlingData.builder()
                .behandlingUrl(baseUrl + "/behandling/" + b.getId())
                .behandlingsaktivitet(b.getBehandlingsaktivitetCodeResponses())
                .navn(b.getData().getNavn())
                .build());

        var model = NeedsRevisionModel.builder()
                .template(Template.BEHANDLING_NEEDS_REVISION)
                .behandlinger(behandlingDataList)
                .revisjonsBegrunnelse(behandlinger.get(0).getData().getRevisjonsBegrunnelse())
                .revisionRequestedBy(MdcUtils.getUser())
                .build();

        return freemarkerService.generate(model);
    }

}
