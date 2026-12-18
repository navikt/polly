package no.nav.data.polly.behandling.domain;

public enum BehandlingAuditField {

    BEHANDLINGSGRUNNLAG("behandlingsgrunnlag", "Behandlingsgrunnlag for hele behandlingen"),
    BEHANDLINGSAKTIVITET("behandlingsaktivitet", "Behandlingsaktivitet"),
    HELAUTOMATISK_BEHANDLING("helautomatiskBehandling", "Automatisk behandling"),
    BENYTTES_PROFILERING("benyttesProfilering", "Profilering"),
    DATABEHANDLING("databehandling", "Databehandling"),
    LAGRINGSBEHOV("lagringsbehov", "Oppbevaringstid"),
    PVK("pvk", "PVK"),
    ORGANISERING("organisering", "Organisering"),
    ORGANISERING_AVDELING("organisering,nomAvdelingId", "Avdeling"),
    ORGANISERING_LINJA("organisering,linja", "Linja"),
    ORGANISERING_TEAM("organisering,team", "Team"),
    FELLES_BEHANDLINGSANSVARLIG("fellesBehandlingsansvarlig", "Felles behandlingsansvarlig"),
    KI_BRUK("kiBruk", "Kunstig intelligens"),
    BENYTTES_KI("kiBruk,benyttesKi", "Benyttes KI-systemer"),
    GJENBRUKES_PERSONOPPLYSNINGER("kiBruk,gjenbrukesPersonopplysninger", "Gjenbrukes personopplysningene til å utvikle KI-systemer?");

    public final String jsonKey;
    public final String displayName;

    BehandlingAuditField(String jsonKey, String displayName) {
        this.jsonKey = jsonKey;
        this.displayName = displayName;
    }
}
