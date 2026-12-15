package no.nav.data.polly.export;

import static java.util.Comparator.comparing;
import static java.util.stream.Collectors.toList;
import static no.nav.data.common.utils.StreamUtils.convert;
import static no.nav.data.common.utils.StreamUtils.copyOf;
import static no.nav.data.common.utils.StreamUtils.filter;
import static org.docx4j.com.google.common.base.Strings.nullToEmpty;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.text.SimpleDateFormat;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import no.nav.data.polly.behandling.domain.BehandlingsNivaa;
import org.apache.commons.lang3.BooleanUtils;
import org.docx4j.com.google.common.base.Function;
import org.docx4j.jaxb.Context;
import org.docx4j.model.properties.table.tr.TrCantSplit;
import org.docx4j.model.table.TblFactory;
import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.docx4j.openpackaging.parts.WordprocessingML.FooterPart;
import org.docx4j.openpackaging.parts.WordprocessingML.MainDocumentPart;
import org.docx4j.openpackaging.parts.WordprocessingML.NumberingDefinitionsPart;
import org.docx4j.wml.BooleanDefaultTrue;
import org.docx4j.wml.Br;
import org.docx4j.wml.CTBorder;
import org.docx4j.wml.CTLanguage;
import org.docx4j.wml.HdrFtrRef;
import org.docx4j.wml.HpsMeasure;
import org.docx4j.wml.JcEnumeration;
import org.docx4j.wml.Lvl;
import org.docx4j.wml.NumFmt;
import org.docx4j.wml.NumberFormat;
import org.docx4j.wml.Numbering;
import org.docx4j.wml.ObjectFactory;
import org.docx4j.wml.P;
import org.docx4j.wml.PPr;
import org.docx4j.wml.PPrBase.Ind;
import org.docx4j.wml.PPrBase.PBdr;
import org.docx4j.wml.PPrBase.NumPr;
import org.docx4j.wml.PPrBase.NumPr.Ilvl;
import org.docx4j.wml.PPrBase.NumPr.NumId;
import org.docx4j.wml.PPrBase.Spacing;
import org.docx4j.wml.R;
import org.docx4j.wml.RPr;
import org.docx4j.wml.STBrType;
import org.docx4j.wml.STBorder;
import org.docx4j.wml.Tbl;
import org.docx4j.wml.Tc;
import org.docx4j.wml.Text;
import org.docx4j.wml.Tr;
import org.docx4j.wml.TrPr;
import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import no.nav.data.common.exceptions.ValidationException;
import no.nav.data.common.rest.ChangeStampResponse;
import no.nav.data.common.utils.StreamUtils;
import no.nav.data.common.utils.ZipUtils;
import no.nav.data.integration.nom.NomGraphClient;
import no.nav.data.integration.nom.domain.OrgEnhet;
import no.nav.data.polly.alert.AlertService;
import no.nav.data.polly.alert.dto.PolicyAlert;
import no.nav.data.polly.codelist.CodelistStaticService;
import no.nav.data.polly.codelist.commoncode.CommonCodeService;
import no.nav.data.polly.codelist.commoncode.dto.CommonCodeResponse;
import no.nav.data.polly.codelist.domain.Codelist;
import no.nav.data.polly.codelist.domain.ListName;
import no.nav.data.polly.export.domain.DocumentAccess;
import no.nav.data.polly.export.domain.FileData;
import no.nav.data.polly.legalbasis.domain.LegalBasis;
import no.nav.data.polly.policy.domain.Policy;
import no.nav.data.polly.policy.domain.PolicyData;
import no.nav.data.polly.behandling.domain.Behandling;
import no.nav.data.polly.behandling.domain.BehandlingData;
import no.nav.data.polly.behandling.domain.BehandlingsStatus;
import no.nav.data.polly.behandling.domain.repo.BehandlingRepository;
import no.nav.data.polly.behandling.domain.sub.KiBruk;
import no.nav.data.polly.behandling.domain.sub.Databehandling;
import no.nav.data.polly.behandling.domain.sub.Pvk;
import no.nav.data.polly.behandling.domain.sub.IngenPvkArsak;
import no.nav.data.polly.behandling.domain.sub.Lagringsbehov;
import no.nav.data.polly.databehandler.domain.Databehandler;
import no.nav.data.polly.databehandler.domain.repo.DatabehandlerRepository;
import no.nav.data.polly.teams.ResourceService;
import no.nav.data.polly.teams.TeamService;
import no.nav.data.polly.teams.domain.Team;
import no.nav.data.polly.teams.dto.Resource;

@Service
@RequiredArgsConstructor
public class BehandlingToDocx {

    private static final ObjectFactory fac = Context.getWmlObjectFactory();
    private static final DateTimeFormatter dtf = DateTimeFormatter.ofLocalizedDateTime(FormatStyle.LONG, FormatStyle.MEDIUM).localizedBy(Locale.forLanguageTag("nb"));
    private static final DateTimeFormatter df = DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).localizedBy(Locale.forLanguageTag("nb"));

    private final AlertService alertService;
    private final ResourceService resourceService;
    private final TeamService teamService;
    private final BehandlingRepository behandlingRepository;
    private final DatabehandlerRepository databehandlerRepository;
    private final CommonCodeService commonCodeService;
    private static final String headingBehandlingList = "Dokumentet inneholder følgende behandlinger (%s)";
    private static final String headingExternalBehandlingList = "Dokumentet inneholder følgende ferdigstilte behandlinger (%s)";
    private final NomGraphClient nomGraphClient;


    public byte[] generateZipForAllBehandlingsaktivitet(DocumentAccess documentAccess) throws IOException {
        ZipUtils zipUtils = new ZipUtils();
        List<FileData> zipFiles = new ArrayList<>();
        List<Codelist> alleBehandlingsaktiviteter = CodelistStaticService.getCodelists(ListName.PURPOSE);

        alleBehandlingsaktiviteter.forEach((behandlingsaktivitet) -> {
            String wordFileName = "Behandlinger_for_" + behandlingsaktivitet.getShortName().replace(' ', '_') + ".docx";
            byte[] document = generateDocFor(ListName.PURPOSE, behandlingsaktivitet.getCode(), documentAccess);

            zipFiles.add(FileData.builder()
                            .fileName(wordFileName)
                            .file(document)
                    .build());

        });

        return zipUtils.zipOutputStream(zipFiles);
    }


    public byte[] generateDocForBehandling(Behandling behandling, DocumentAccess documentAccess) {
        var doc = new DocumentBuilder();
        Date date = new Date();
        SimpleDateFormat formatter = new SimpleDateFormat("dd'.' MMMM yyyy 'kl 'HH:mm");
        doc.addTitle("Behandling: " + behandling.getData().getNavn() + " (Behandlingsnummer: B" + behandling.getData().getBehandlingsnummer() + ")");
        doc.addText("Eksportert " + formatter.format(date));
        doc.generate(behandling, documentAccess);
        generateDocForUnderordnetBehandlinger(behandling, documentAccess, doc);
        return doc.build();
    }

    public byte[] generateDocForBehandlingList(List<Behandling> behandlinger, String title, DocumentAccess documentAccess) {
        List<Behandling> behandlingList = getBehandlinger(behandlinger, documentAccess);
        List<Behandling> overOrdnetOgVanligeBehandlinger = behandlinger.stream().filter(p -> !p.getBehandlingsNivaa().equals(BehandlingsNivaa.UNDERORDNET)).toList();

        Date date = new Date();
        SimpleDateFormat formatter = new SimpleDateFormat("dd'.' MMMM yyyy 'kl 'HH:mm");

        var doc = new DocumentBuilder();
        doc.addTitle(title);
        doc.addText("Eksportert " + formatter.format(date));

        if (documentAccess.equals(DocumentAccess.INTERNAL)) {
            doc.addHeading1(String.format(headingBehandlingList, behandlingList.size()));
        } else {
            doc.addHeading1(String.format(headingExternalBehandlingList, behandlingList.size()));
        }

        doc.addToc(overOrdnetOgVanligeBehandlinger);

        for (int i = 0; i < overOrdnetOgVanligeBehandlinger.size(); i++) {
            if (i != overOrdnetOgVanligeBehandlinger.size() - 1) {
                doc.pageBreak();
            }
            doc.generate(overOrdnetOgVanligeBehandlinger.get(i), documentAccess);
            generateDocForUnderordnetBehandlinger(overOrdnetOgVanligeBehandlinger.get(i), documentAccess, doc);
        }

        return doc.build();
    }



    private List<Behandling> getBehandlinger(List<Behandling> behandlinger, DocumentAccess documentAccess) {
        List<Behandling> behandlingList;
        if (documentAccess == DocumentAccess.EXTERNAL) {
            behandlingList = new ArrayList<>(behandlinger.stream().filter(p -> p.getData().getStatus().equals(BehandlingsStatus.FERDIG)).toList());
        } else {
            behandlingList = new ArrayList<>(behandlinger);
        }

        Comparator<Behandling> comparator = Comparator.<Behandling, String>comparing(p -> p.getData().getBehandlingsaktivitet().stream().sorted().collect(Collectors.joining(".")))
                .thenComparing(p -> p.getData().getNavn());
        behandlingList.sort(comparator);

        return behandlingList;
    }

    public byte[] generateDocFor(ListName list, String code, DocumentAccess documentAccess) {
        List<Behandling> behandlinger;
        Date date = new Date();
        SimpleDateFormat formatter = new SimpleDateFormat("dd'.' MMMM yyyy 'kl 'HH:mm");

        String title;
        switch (list) {
            case DEPARTMENT -> {
                title = "Avdeling";
                behandlinger = behandlingRepository.findByAvdeling(code);
            }
            case SUB_DEPARTMENT -> {
                title = "Linja (Ytre etat)";
                behandlinger = behandlingRepository.findByLinja(code);
            }
            case PURPOSE -> {
                title = "Behandlingsaktivitet";
                behandlinger = behandlingRepository.findByBehandlingsaktivitet(code);
            }
            case SYSTEM -> {
                title = "System";
                behandlinger = behandlingRepository.findBySystem(code);
            }
            default -> throw new ValidationException("no list given");
        }

        behandlinger = getBehandlinger(behandlinger, documentAccess);
        List<Behandling> overOrdnetOgVanligeBehandlinger = behandlinger.stream().filter(p -> !p.getBehandlingsNivaa().equals(BehandlingsNivaa.UNDERORDNET)).toList();

        String subtitle;
        String description;
        if (list != ListName.DEPARTMENT) {
            Codelist codelist = CodelistStaticService.getCodelist(list, code);
            subtitle = codelist.getShortName();
            description = codelist.getDescription();
        } else {
            Optional<OrgEnhet> orgEnhet = nomGraphClient.getAvdelingById(code);
            description = "Ingen beskrivelse for nom avdeling";
            if (orgEnhet.isPresent()) {
                subtitle = orgEnhet.get().getNavn();
            } else {
                subtitle = code;
            }
        }

        var doc = new DocumentBuilder();
        doc.addTitle(title + ": " + subtitle);
        doc.addText("Eksportert " + formatter.format(date));
        if(list == ListName.DEPARTMENT) {
            doc.addText(description);
        }

        if (documentAccess.equals(DocumentAccess.INTERNAL)) {
            doc.addHeading1(String.format(headingBehandlingList, behandlinger.size()));
        } else {
            doc.addHeading1(String.format(headingExternalBehandlingList, behandlinger.size()));
        }
        doc.addToc(overOrdnetOgVanligeBehandlinger);

        for (int i = 0; i < overOrdnetOgVanligeBehandlinger.size(); i++) {
            if (i != overOrdnetOgVanligeBehandlinger.size() - 1) {
                doc.pageBreak();
            }
            doc.generate(overOrdnetOgVanligeBehandlinger.get(i), documentAccess);
            generateDocForUnderordnetBehandlinger(overOrdnetOgVanligeBehandlinger.get(i), documentAccess, doc);
        }

        return doc.build();
    }

    private void generateDocForUnderordnetBehandlinger (Behandling behandling, DocumentAccess documentAccess, DocumentBuilder doc) {
        if(behandling.getBehandlingsNivaa().equals(BehandlingsNivaa.OVERORDNET) && behandling.getUnderordnetBehandlinger() != null && !behandling.getUnderordnetBehandlinger().isEmpty()) {
            doc.lineBreaks(1);
            doc.addHeading1("Underordnede behandlinger for B" + behandling.getData().getBehandlingsnummer());
            List<Behandling> underOrdnetBehandlinger = Optional.ofNullable(behandling.getUnderordnetBehandlinger()).orElse(List.of())
                    .stream()
                    .sorted(Comparator.comparing(b -> b.getData().getNavn(), String.CASE_INSENSITIVE_ORDER))
                    .toList();
            for (int j = 0; j < underOrdnetBehandlinger.size(); j++) {
                doc.generate(underOrdnetBehandlinger.get(j), documentAccess);
                doc.addBottomBorder();
                if (j == underOrdnetBehandlinger.size() - 1) {
                    doc.pageBreak();
                }
            }
        }
    }

    class DocumentBuilder {

        public static final String TITLE = "Title";
        public static final String HEADING_1 = "Heading1";
        public static final String HEADING_2 = "Heading2";
        public static final String HEADING_4 = "Heading4";
        public static final String HEADING_5 = "Heading5";

        WordprocessingMLPackage pack;
        MainDocumentPart main;
        long listId = 1;
        long bookmarkId = 1;

        @SneakyThrows
        public DocumentBuilder() {
            pack = WordprocessingMLPackage.createPackage();
            main = pack.getMainDocumentPart();

            addNumbering();
            addFooter();
        }

        @SneakyThrows
        private void addNumbering() {
            NumberingDefinitionsPart ndp = new NumberingDefinitionsPart();
            main.addTargetPart(ndp);

            Numbering numbering = fac.createNumbering();

            Numbering.AbstractNum abstractNum = fac.createNumberingAbstractNum();
            abstractNum.setAbstractNumId(BigInteger.ZERO);
            abstractNum.getLvl().add(createNumberingLevel(0, "%1.", 360));
            abstractNum.getLvl().add(createNumberingLevel(1, "%1.%2", 1080));
            numbering.getAbstractNum().add(abstractNum);

            Numbering.Num num = fac.createNumberingNum();
            num.setNumId(BigInteger.ONE);
            Numbering.Num.AbstractNumId abstractNumId = fac.createNumberingNumAbstractNumId();
            abstractNumId.setVal(BigInteger.ZERO);
            num.setAbstractNumId(abstractNumId);
            numbering.getNum().add(num);

            ndp.setJaxbElement(numbering);
        }

        private Lvl createNumberingLevel(int level, String lvlText, int indentLeft) {
            Lvl lvl = fac.createLvl();
            lvl.setIlvl(BigInteger.valueOf(level));

            Lvl.Start start = fac.createLvlStart();
            start.setVal(BigInteger.ONE);
            lvl.setStart(start);

            NumFmt numFmt = fac.createNumFmt();
            numFmt.setVal(NumberFormat.DECIMAL);
            lvl.setNumFmt(numFmt);

            Lvl.LvlText text = fac.createLvlLvlText();
            text.setVal(lvlText);
            lvl.setLvlText(text);

            PPr pPr = fac.createPPr();
            Ind ind = fac.createPPrBaseInd();
            ind.setLeft(BigInteger.valueOf(indentLeft));
            ind.setHanging(BigInteger.valueOf(360));
            pPr.setInd(ind);
            lvl.setPPr(pPr);

            return lvl;
        }

        public void generate(Behandling behandling, DocumentAccess documentAccess) {
            BehandlingData data = behandling.getData();
            String purposeNames = shortNames(ListName.PURPOSE, data.getBehandlingsaktivitet());


            P header;
            String behandlingName = purposeNames + ": " + behandling.getData().getNavn() + " (Behandlingsnummer: B" + behandling.getData().getBehandlingsnummer() + ")";
            if (behandling.getBehandlingsNivaa().equals(BehandlingsNivaa.UNDERORDNET)) {
                header = addHeading2(behandlingName);
            } else {
               header = addHeading1(behandlingName);
            }

            addBookmark(header, behandling.getId().toString());
            //addText(periodText(behandling.getData().toPeriod()));

            addHeading4("Behandlingsnummer");
            addText("B" + behandling.getData().getBehandlingsnummer());

            data.getBehandlingsaktivitet().forEach(purpose -> {
                addHeading4("Behandlingsaktivitet: " + shortName(ListName.PURPOSE, purpose));
                addText(CodelistStaticService.getCodelist(ListName.PURPOSE, purpose).getDescription());
            });

            addHeading4("Formål med behandlingen");
            addText(data.getFormal());

            addHeading2("Egenskaper ved behandling");

            addHeading4("Rettslig grunnlag for behandlingen");
            addTexts(data.getBehandlingsgrunnlag().stream().map(this::mapLegalBasis).collect(toList()));

            addHeading4("Status");
            addText(behandlingsStatusText(data));

            addHeading4("Er behandlingen implementert i virksomheten?");
            addText(boolToText(data.getPvk() == null ? null : data.getPvk().isInnfortINav()));


            addHeading4("Gyldighetsperiode for behandlingen");
            if (data.getGyldigTil().format(df).contains("9999")) {
                addText(data.getGyldigFra().format(df), " - ", "(ingen sluttdato satt)");
            } else {
                addText(data.getGyldigFra().format(df), " - ", data.getGyldigTil().format(df));
            }

            addHeading4("Personkategorier oppsummert");
            var categories = behandling.getPolicies().stream()
                    .map(Policy::getData)
                    .map(PolicyData::getSubjectCategories)
                    .flatMap(Collection::stream)
                    .sorted().distinct()
                    .map(c -> shortName(ListName.SUBJECT_CATEGORY, c))
                    .collect(Collectors.joining(", "));
            addText(categories);

            organising(behandling.getData(), documentAccess);

            addHeading4("System");
            addText(convert(data.getOrganisering().getSystem(), p -> shortName(ListName.SYSTEM, p)));

            addHeading4("Automatisering");
            addTexts(
                    text("Helautomatisk behandling: ", boolToText(data.getHelautomatiskBehandling())),
                    text("Profilering: ", boolToText(data.getBenyttesProfilering()))
            );
            kiBruk(behandling.getData().getKiBruk(), documentAccess);
            List<UUID> databehandlerIds = behandling.getData().getDatabehandling().getDatabehandlere();
            var databehandlerListe = behandling.getData().getDatabehandling().getBenyttesDatabehandler() == Boolean.TRUE ? databehandlerRepository.findAllById(databehandlerIds) : List.<Databehandler>of();
            databehandling(behandling.getData().getDatabehandling(), databehandlerListe, documentAccess);
            lagringsbehov(behandling.getData().getLagringsbehov(), documentAccess);
            pvk(behandling.getData().getPvk(), documentAccess);

            policies(behandling);

            addHeading2("Sist endret");
            ChangeStampResponse changeStamp = behandling.convertChangeStampResponse();
            addTexts(
                    /* text("Av: ", changeStamp.getLastModifiedBy()),*/
                    text("Tid: ", changeStamp.getLastModifiedDate().format(dtf))
            );
        }

        private void organising(BehandlingData data, DocumentAccess documentAccess) {
            addHeading4("Organisering");
            var teamNames = data.getOrganisering().getTeam().stream()
                    .map(teamId -> Map.entry(teamId, teamService.getTeam(teamId)))
                    .map(t -> t.getValue().map(Team::getName).orElse(t.getKey()))
                    .collect(toList());
            var seksjoner = data.getOrganisering().getSeksjoner();
            var seksjonNames = (seksjoner == null || seksjoner.isEmpty()) ? "Ikke angitt" :
                    seksjoner.stream()
                            .map(s -> s.getNomSeksjonName())
                            .filter(Objects::nonNull)
                            .collect(Collectors.joining(", "));
            var departmentName = data.getOrganisering().getNomAvdelingNavn() != null
                    ? data.getOrganisering().getNomAvdelingNavn()
                    : "Ikke angitt";
            var linjaNames = convert(data.getOrganisering().getLinja(), sd -> shortName(ListName.SUB_DEPARTMENT, sd));
            var linjaText = linjaNames.isEmpty() ? "Ikke angitt" : String.join(", ", linjaNames);
            addTexts(
                    text("Avdeling: ", departmentName),
                    text("Seksjon: ", seksjonNames),
                    text("Linja (Ytre etat): ", linjaText),
                    documentAccess.equals(DocumentAccess.INTERNAL) ? text("Team: ", String.join(", ", teamNames)) : text(""),
                    text("Felles behandlingsansvarlig: ", data.getFellesBehandlingsansvarlig() == null ? "Nei" : shortName(ListName.THIRD_PARTY, data.getFellesBehandlingsansvarlig()))
            );
        }

        private Text mapLegalBasis(LegalBasis lb) {
            return text(
                    shortName(ListName.GDPR_ARTICLE, lb.getGdpr()),
                    ", ",
                    shortName(ListName.NATIONAL_LAW, lb.getNationalLaw()),
                    " ",
                    lb.getDescription()
            );
        }

        private void policies(Behandling behandling) {
            addHeading2("Opplysningstyper");
            if (behandling.getData().isBrukerAlleOpplysningstyper()) {
                addText("Bruker alle opplysningstyper");
            } else if (behandling.getPolicies().isEmpty()) {
                addText("Ingen opplysningstyper");
            }
            if (behandling.getPolicies().isEmpty()) {
                return;
            }

            Tbl table = createTable(behandling.getPolicies().size() + 1, 3);
            var rows = table.getContent();
            createPolicyHeader(rows);

            var alerts = alertService.checkAlertsForProcess(behandling); // TODO: Process → Behandling
            var policies = new ArrayList<>(behandling.getPolicies());
            policies.sort(comparing(Policy::getInformationTypeName));
            for (int i = 0; i < policies.size(); i++) {
                Policy policy = policies.get(i);
                var alert = StreamUtils.find(alerts.getPolicies(), pa -> pa.getPolicyId().equals(policy.getId()));
                addPolicy(policy, alert.orElse(null), (Tr) rows.get(i + 1));
            }
        }

        private void createPolicyHeader(List<Object> rows) {
            var header = ((Tr) rows.get(0));
            P opplysningstype = paragraph(text("Opplysningstype"));
            ((R) opplysningstype.getContent().get(0)).setRPr(bold());
            P personkategorier = paragraph(text("Personkategorier"));
            ((R) personkategorier.getContent().get(0)).setRPr(bold());
            P rettsligGrunnlag = paragraph(text("Rettslig grunnlag"));
            ((R) rettsligGrunnlag.getContent().get(0)).setRPr(bold());
            ((Tc) header.getContent().get(0)).getContent().add(opplysningstype);
            ((Tc) header.getContent().get(1)).getContent().add(personkategorier);
            ((Tc) header.getContent().get(2)).getContent().add(rettsligGrunnlag);
        }

        private RPr bold() {
            RPr rPr = createRpr();
            rPr.setB(new BooleanDefaultTrue());
            return rPr;
        }

        private RPr createRpr() {
            RPr rPr = fac.createRPr();
            CTLanguage ctLang = fac.createCTLanguage();
            ctLang.setVal("no-NB");
            rPr.setLang(ctLang);
            return rPr;
        }

        private void addPolicy(Policy pol, PolicyAlert alert, Tr row) {
            TrPr trPr = fac.createTrPr();
            new TrCantSplit().set(trPr);
            row.setTrPr(trPr);

            List<Object> cells = row.getContent();
            Text infoTypeName = text(pol.getInformationTypeName());
            Text subjCats = text(shortNames(ListName.SUBJECT_CATEGORY, pol.getData().getSubjectCategories()));
            ((Tc) cells.get(0)).getContent().add(paragraph(infoTypeName));
            ((Tc) cells.get(1)).getContent().add(paragraph(subjCats));
            List<Object> legalBasisCell = ((Tc) cells.get(2)).getContent();
            pol.getData().getLegalBases().stream()
                    .map(this::mapLegalBasis)
                    .map(this::paragraph)
                    .forEach(legalBasisCell::add);
            if (alert != null) {
                if (alert.isMissingLegalBasis()) {
                    legalBasisCell.add(paragraph(text("Rettslig grunnlag er ikke avklart")));
                }
                if (alert.isExcessInfo()) {
                    legalBasisCell.add(paragraph(text("Overskuddsinformasjon")));
                }
                if (alert.isMissingArt6()) {
                    legalBasisCell.add(paragraph(text("Rettslig grunnlag for artikkel 6 mangler")));
                }
                if (alert.isMissingArt9()) {
                    legalBasisCell.add(paragraph(text("Rettslig grunnlag for artikkel 9 mangler")));
                }
            }
        }

        private void pvk(Pvk data, DocumentAccess documentAccess) {
            if (data == null) {
                return;
            }
            addHeading4("Er det behov for personvernkonsekvensvurdering (PVK)?");
            addText(boolToText(data.getBehovForPvk()));
            if (boolToText(data.getBehovForPvk()).equals("Nei")) {
                addText("Begrunnelse: ");
                if (data.getBegrunnelseForIngenPvk() != null) {
                    data.getBegrunnelseForIngenPvk().forEach(ingenPvkArsak -> {
                        addText(ingenPvkArsakToString(ingenPvkArsak));
                    });
                }
            }
            addTexts(
                    //text("Risiko eier: ", risikoeier, StringUtils.isNotBlank(data.getRisikoeierAnsvar()) ? " i funksjon " + data.getRisikoeierAnsvar() : ""),
                    documentAccess.equals(DocumentAccess.INTERNAL) ? text("PVK referanse: ", data.getReferanseTilPvk()) : null
            );
        }

        private String ingenPvkArsakToString(IngenPvkArsak ingenPvkArsak){
            return switch (ingenPvkArsak) {
                case INGEN_SAERLIGE_KATEGORI -> " • Ingen særlige kategorier personopplysninger behandles";
                case SMA_SKALA_BEHANDLING -> " • Behandlingen skjer ikke i stor skala (få personopplysninger eller registrerte)";
                case INGEN_SAMMENSTILLING_AV_DATASET -> " • Ingen sammenstilling av datasett på tvers av formål";
                case INGEN_NY_TEKNOLOGI -> " • Ingen bruk av teknologi på nye måter eller ny teknologi";
                case IKKE_PROFILERING_AUTOMATISERING -> " • Ingen bruk av profilering eller automatisering";
                case ANNET -> " • Annet";
            };
        }

        private void kiBruk(KiBruk kiBruk, DocumentAccess documentAccess) {
            if (documentAccess.equals(DocumentAccess.EXTERNAL) ) {
                return;
            } else {
                addHeading4("Kunstig intelligens");

                var textList = new ArrayList<Text>();
                textList.add(text("KI-systemer benyttes: ", boolToText(kiBruk.getBenyttesKi())));

                if (kiBruk.getBenyttesKi() != null && kiBruk.getBenyttesKi().equals(true)) {
                    textList.add(text("Hvilken rolle har KI-systemet? ", kiBruk.getRolleBeskrivelse()));
                }

                textList.add(text("Personopplysninger gjenbrukes til å utvikle KI-systemer: ",boolToText(kiBruk.getGjenbrukesPersonopplysninger())));

               if (kiBruk.getGyldigFra() == null  && kiBruk.getGyldigTil() == null) {
                   textList.add(text("Dato for bruk av KI-systemer: Ingen dato satt"));
               }
               else if (kiBruk.getGyldigFra() != null && kiBruk.getGyldigTil() != null) {
                   textList.add(text("Dato for bruk av KI-systemer: ", kiBruk.getGyldigFra().format(df), " - ", kiBruk.getGyldigTil().format(df) ));
               }
               else if (kiBruk.getGyldigFra() != null && kiBruk.getGyldigTil() == null) {
                   textList.add(text("Dato for bruk av KI-systemer: ",kiBruk.getGyldigFra().format(df), " - Uavklart" ));
               }   else {
                   textList.add(text("Dato for bruk av KI-systemer: ", "Uavklart - ", kiBruk.getGyldigTil().format(df) ));
               }

                if (kiBruk.getGjenbrukesPersonopplysninger() != null && kiBruk.getGjenbrukesPersonopplysninger().equals(true)) {
                    textList.add(text("Registreringsnummer i modellregister:", kiBruk.getModellregId()));
                }

                addTexts(textList);
            }
        }

        private void databehandling(Databehandling data, List<Databehandler> databehandlerListe, DocumentAccess documentAccess) {
            if (data == null) {
                return;
            }
            addHeading4("Databehandlere");

            addTexts(
                    text("Databehandler benyttes: ", boolToText(data.getBenyttesDatabehandler()))
            );
            var resources = new ArrayList<String>();
            databehandlerListe.forEach(d -> {
                if (d.getData().getAvtaleeier() != null) {
                    resources.add(d.getData().getAvtaleeier());
                }
                resources.addAll(copyOf(d.getData().getFagansvarlig()));
            });
            var resourceInfo = resourceService.getResources(resources);
            Function<String, String> navn = (ident) -> Optional.ofNullable(resourceInfo.get(ident)).map(Resource::getFullName).orElse(ident);

            databehandlerListe.forEach(databehandler -> {
                var dbh = databehandler.getData();
                var transferGrounds = Boolean.TRUE.equals(dbh.getBehandlingUtenforEuEos()) ?
                        text("Overføringsgrunnlag for behandling utenfor EU/EØS: ",
                                shortName(ListName.TRANSFER_GROUNDS_OUTSIDE_EU, dbh.getOverforingsgrunnlagUtenforEuEos()), // TODO: overforingsgrunnlagUtenforEuEos
                                Optional.ofNullable(dbh.getOverforingsgrunnlagUtenforEuEosAnnet()).map(s -> ": " + s).orElse(""))
                        : text("");

                if (documentAccess.equals(DocumentAccess.INTERNAL)) {
                    addHeading4(" • " + dbh.getNavn());
                    addTexts(
                            text("Ref. til databehandleravtale: ", nullToEmpty(dbh.getAvtalereferanse())),
                            text("Avtaleeier: ", navn.apply(dbh.getAvtaleeier())),
                            text("Fagansvarlig: ", String.join(", ", convert(dbh.getFagansvarlig(), navn))),
                            text("Merknad: ", nullToEmpty(dbh.getMerknad())),
                            text("Personopplysningene behandles utenfor EU/EØS: ", boolToText(dbh.getBehandlingUtenforEuEos())),
                            transferGrounds,
                            text("Overføres til land: ", String.join(", ", convert(dbh.getLandDataOverforesTil(), BehandlingToDocx.this::countryName)))
                    );
                } else {
                    addText(" • " + dbh.getNavn());
                }
            });
        }

        private void lagringsbehov(Lagringsbehov lagringsbehov, DocumentAccess documentAccess) {
            if (lagringsbehov == null) {
                return;
            }
            addHeading4("Lagringsbehov");
            var ret1 = text("Omfattes av Navs bevarings- og kassasjonsvedtak? ", boolToText(lagringsbehov.getOmfattesAvLagringsVedtak()));
            var ret3 = documentAccess.equals(DocumentAccess.INTERNAL) ? text("Referanse til relevant dokumentasjon: ", lagringsbehov.getReferanse()) : null;

            boolean lagringstid = lagringsbehov.getLagringstidMnd() != null && lagringsbehov.getLagringstidMnd() != 0;
            boolean years = lagringstid && lagringsbehov.getLagringstidMnd() >= 12;
            boolean months = lagringstid && lagringsbehov.getLagringstidMnd() % 12 != 0;
            var yearsText = years ? lagringsbehov.getLagringstidMnd() / 12 + " år " : null;
            var binderText = years && months ? "og " : null;
            var monthsText = months ? lagringsbehov.getLagringstidMnd() % 12 + " måneder " : null;
            var descText = lagringsbehov.getLagresFra() == null ? "" : " fra " + lagringsbehov.getLagresFra();
            var ret2 = lagringstid ? text("Lagres i ", yearsText, binderText, monthsText, descText) : null;

            addTexts(ret1, ret2, ret3);
        }

        private void addTitle(String text) {
            P p = main.addStyledParagraphOfText(TITLE, text);
            ((R) p.getContent().get(0)).setRPr(createRpr());
        }

        private P addHeading1(String text) {
            P p = main.addStyledParagraphOfText(HEADING_1, text);
            ((R) p.getContent().get(0)).setRPr(createRpr());
            return p;
        }

        private P addHeading2(String text) {
            P p = main.addStyledParagraphOfText(HEADING_2, text);
            ((R) p.getContent().get(0)).setRPr(createRpr());
            return p;
        }

        private void addHeading4(String text) {
            P p = main.addStyledParagraphOfText(HEADING_4, text);
            ((R) p.getContent().get(0)).setRPr(createRpr());
        }

        private Text text(String... values) {
            List<String> strings = filter(Arrays.asList(values), Objects::nonNull);
            if (strings.isEmpty()) {
                return null;
            }
            Text text = fac.createText();
            text.setValue(String.join("", strings).replaceAll("[\\s]+", " "));
            return text;
        }

        private P paragraph(Text... values) {
            return paragraph(Arrays.asList(values));
        }

        private P paragraph(Collection<Text> values) {
            var texts = filter(values, Objects::nonNull);
            P p = fac.createP();
            R r = fac.createR();
            r.setRPr(createRpr());
            for (int i = 0; i < texts.size(); i++) {
                Text txt = texts.get(i);
                r.getContent().add(txt);
                if (i != texts.size() - 1) {
                    r.getContent().add(fac.createBr());
                }
            }
            p.getContent().add(r);
            return p;
        }

        private void addTexts(Text... values) {
            addTexts(Arrays.asList(values));
        }

        private void addTexts(Collection<Text> values) {
            main.addObject(paragraph(values));
        }

        private void addText(Collection<String> values) {
            addText(String.join(", ", values));
        }

        private void addText(String... values) {
            main.addObject(paragraph(text(values)));
        }

        private void addToc(List<Behandling> overOrdnetOgVanligeBehandlinger) {
            long currListId = listId++;

            for (Behandling behandling : overOrdnetOgVanligeBehandlinger) {
                addListItem(behandlingTocName(behandling), currListId, behandling.getId().toString());
                if (behandling.getBehandlingsNivaa().equals(BehandlingsNivaa.OVERORDNET)) {
                    Optional.ofNullable(behandling.getUnderordnetBehandlinger())
                            .orElse(List.of())
                            .stream()
                            .sorted(Comparator.comparing(this::behandlingTocName, String.CASE_INSENSITIVE_ORDER))
                            .forEach(underOrdnetBehandling -> addListItem(behandlingTocName(underOrdnetBehandling), currListId, underOrdnetBehandling.getId().toString(), true));
                }
            }
        }

        private String behandlingTocName(Behandling behandling) {
            return shortNames(ListName.PURPOSE, behandling.getData().getBehandlingsaktivitet()) + ": " + behandling.getData().getNavn() + " (Behandlingsnummer: B" + behandling.getData().getBehandlingsnummer() + ")";
        }

        private void addListItem(String text, long listId, String bookmark) {
            addListItem(text, listId, bookmark, false);
        }

        private void addListItem(String text, long listId, String bookmark, boolean indented) {
            var p = paragraph();
            PPr pPr = fac.createPPr();
            NumPr numPr = fac.createPPrBaseNumPr();
            NumId numId = fac.createPPrBaseNumPrNumId();
            Ilvl ilvl = fac.createPPrBaseNumPrIlvl();
            Spacing pPrBaseSpacing = fac.createPPrBaseSpacing();
            p.setPPr(pPr);
            pPr.setNumPr(numPr);

            // Remove spacing
            pPrBaseSpacing.setBefore(BigInteger.ZERO);
            pPrBaseSpacing.setAfter(BigInteger.ZERO);
            pPr.setSpacing(pPrBaseSpacing);

            ilvl.setVal(BigInteger.valueOf(indented ? 1 : 0));
            numPr.setIlvl(ilvl);
            numPr.setNumId(numId);
            numId.setVal(BigInteger.valueOf(listId));
            main.getContent().add(p);

            if (bookmark != null) {
                var h = MainDocumentPart.hyperlinkToBookmark(bookmark, text);
                p.getContent().add(h);
            } else {
                p.getContent().add(text(text));
            }
        }

        private void pageBreak() {
            P p = fac.createP();
            R r = fac.createR();
            Br br = fac.createBr();
            br.setType(STBrType.PAGE);
            p.getContent().add(r);
            r.getContent().add(br);
            main.getContent().add(p);
        }

        private void lineBreaks(int count) {
            P p = fac.createP();
            R r = fac.createR();
            for (int i = 0; i < count; i++) {
                r.getContent().add(fac.createBr());
            }
            p.getContent().add(r);
            main.getContent().add(p);
        }

        private void addBottomBorder() {
            P p = fac.createP();
            PPr ppr = fac.createPPr();
            PBdr pbdr = new PBdr();
            CTBorder border = new CTBorder();
            border.setVal(STBorder.SINGLE);
            border.setSz(BigInteger.valueOf(6));
            border.setSpace(BigInteger.valueOf(1));
            border.setColor("auto");
            pbdr.setBottom(border);
            ppr.setPBdr(pbdr);
            p.setPPr(ppr);
            main.getContent().add(p);
        }

        private Tbl createTable(int rows, int cols) {
            var twips = pack.getDocumentModel().getSections().get(0).getPageDimensions().getWritableWidthTwips();
            Tbl table = TblFactory.createTable(rows, cols, twips / cols);
            main.getContent().add(table);
            return table;
        }

        @SneakyThrows
        private void addFooter() {
            var p = fac.createP();
            var r = fac.createR();

            var rpr = createRpr();
            var size = new HpsMeasure();
            size.setVal(BigInteger.valueOf(16));
            rpr.setSz(size);
            rpr.setNoProof(new BooleanDefaultTrue());
            r.setRPr(rpr);

            var ppr = fac.createPPr();
            var jc = fac.createJc();
            jc.setVal(JcEnumeration.RIGHT);
            ppr.setJc(jc);
            p.setPPr(ppr);

            var pgnum = fac.createCTSimpleField();
            pgnum.setInstr(" PAGE \\* MERGEFORMAT ");
            var fldSimple = fac.createPFldSimple(pgnum);
            p.getContent().add(fldSimple);

            var footer = fac.createFtr();
            footer.getContent().add(p);

            var footerPart = new FooterPart();
            footerPart.setJaxbElement(footer);
            var ftrRel = main.addTargetPart(footerPart);
            pack.getParts().put(footerPart);

            var ftrRef = fac.createFooterReference();
            ftrRef.setId(ftrRel.getId());
            ftrRef.setType(HdrFtrRef.DEFAULT);
            var sectPr = pack.getDocumentModel().getSections().iterator().next().getSectPr();
            sectPr.getEGHdrFtrReferences().add(ftrRef);
        }

        private void addBookmark(P p, String name) {
            var id = BigInteger.valueOf(bookmarkId++);
            var size = p.getContent().size();

            // Add bookmark end first
            var mr = fac.createCTMarkupRange();
            mr.setId(id);
            var bmEnd = fac.createBodyBookmarkEnd(mr);
            p.getContent().add(size, bmEnd);

            // Next, bookmark start
            var bm = fac.createCTBookmark();
            bm.setId(id);
            bm.setName(name);
            var bmStart = fac.createBodyBookmarkStart(bm);
            p.getContent().add(0, bmStart);
        }

        @SneakyThrows
        public byte[] build() {
            var outStream = new ByteArrayOutputStream();
            pack.save(outStream);
            return outStream.toByteArray();
        }
    }

    private static String boolToText(Boolean aBoolean) {
        return BooleanUtils.toString(aBoolean, "Ja", "Nei", "Uavklart");
    }

    private static String shortNames(ListName listName, List<String> codes) {
        return codes.stream().map(code -> shortName(listName, code)).collect(Collectors.joining(", "));
    }

    private static String shortName(ListName listName, String code) {
        return code == null ? "" : CodelistStaticService.getCodelist(listName, code).getShortName();
    }

    private static String behandlingsStatusText(BehandlingData data) {
        return switch (data.getStatus()) {
            case FERDIG -> "Ferdig dokumentert";
            case UNDER_ARBEID -> "Under arbeid";
            case TRENGER_REVISJON -> "Trenger revidering";
        };
    }

    private String countryName(String countryCode) {
        return Optional.ofNullable(commonCodeService.getCountry(countryCode))
                .map(CommonCodeResponse::getDescription).orElse(countryCode);
    }

}
