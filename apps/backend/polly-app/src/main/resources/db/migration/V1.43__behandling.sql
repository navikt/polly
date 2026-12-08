-- Behandling (tidligere Process) får norske fagtermer.
--
-- * PROCESS beholdes uendret, men omdøpes til PROCESS_BACKUP (med sine egne indekser/constraints).
-- * Ny tabell BEHANDLING (PK-kolonne ID) fylles med data fra backup, der JSON-nøklene i DATA er oversatt.
--   BEHANDLING får samme indekser og constraints som PROCESS, med oversatte navn.
-- * Fremmednøkkelen POLICY.PROCESS_ID -> PROCESS droppes og opprettes på nytt mot BEHANDLING (fk_policy_behandling).
--   Kolonnen POLICY.PROCESS_ID beholder navnet.
-- * AUDIT_VERSION-rader for Process tas backup av i AUDIT_VERSION_PROCESS_BACKUP, og oversettes deretter
--   (TABLE_NAME 'PROCESS' -> 'BEHANDLING', samme nøkkeloversetting under DATA.data).
-- * DP_PROCESS: Feltene affiliation og subDataProcessing beholder navnet, men nøklene inne i dem oversettes
--   (samme typer som Behandling bruker: Organisering og Databehandling). Gjelder både DP_PROCESS.DATA og
--   audit-radene for DP_PROCESS. Backup i DP_PROCESS_BACKUP og AUDIT_VERSION_DP_PROCESS_BACKUP.
-- * Sekvensen PROCESS_NUMBER (V1.32) omdøpes til BEHANDLINGSNUMMER. Nåverdien beholdes, så nummereringen
--   fortsetter der den slapp. DP_PROCESS_NUMBER røres ikke.
-- * Andre tabeller røres ikke (f.eks. GENERIC_STORAGE med alert-events som har nøkkelen processId,
--   POLICY.DATA og Policy-audit som refererer process).
--
-- Kun de kjente nøklene endres. Verdiene endres ikke, med unntak av de oversatte enum-verdiene
-- (status: ProcessStatus -> BehandlingsStatus, pvk.begrunnelseForIngenPvk: NoDpiaReason -> IngenPvkArsak),
-- som ellers ikke kan leses av ny kode. Ukjente nøkler og ukjente enum-verdier beholdes. Rader der en nøkkel
-- mangler, eller DATA (eller et nestet objekt) ikke er et objekt, blir stående som de er.
-- En nøkkel med verdi null beholdes som null under nytt navn.
--
-- Migreringen er idempotent: den gjør ingenting dersom PROCESS ikke finnes eller BEHANDLING allerede finnes.
-- Flyway kjører hele skriptet i én transaksjon.
-- Manuell tilbakerulling: se apps/backend/db/rollback/rollback_V1.43__behandling.sql
-- Backup-tabellene slettes manuelt senere.

-- Omdøper nøkler i et JSON-objekt. pairs = [gammel1, ny1, gammel2, ny2, ...]
CREATE OR REPLACE FUNCTION pg_temp.bh_rename_keys(j JSONB, pairs TEXT[]) RETURNS JSONB
    LANGUAGE plpgsql IMMUTABLE AS
$$
DECLARE
    i INT;
BEGIN
    IF j IS NULL OR jsonb_typeof(j) <> 'object' THEN
        RETURN j;
    END IF;
    FOR i IN 1 .. coalesce(array_length(pairs, 1), 0) BY 2
        LOOP
            -- (j ? key) er sann også når verdien er JSON null
            IF j ? pairs[i] THEN
                j := (j - pairs[i]) || jsonb_build_object(pairs[i + 1], j -> pairs[i]);
            END IF;
        END LOOP;
    RETURN j;
END
$$;

-- Omdøper nøkler i det nestede objektet j -> parent (hvis det er et objekt)
CREATE OR REPLACE FUNCTION pg_temp.bh_rename_nested(j JSONB, parent TEXT, pairs TEXT[]) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           WHEN jsonb_typeof(j) = 'object' AND jsonb_typeof(j -> parent) = 'object'
               THEN jsonb_set(j, ARRAY [parent], pg_temp.bh_rename_keys(j -> parent, pairs))
           ELSE j
           END
$$;

-- Oversetter en enum-verdi (JSON-streng). pairs = [gammel1, ny1, ...]. Ukjente verdier beholdes.
CREATE OR REPLACE FUNCTION pg_temp.bh_map_enum(v JSONB, pairs TEXT[]) RETURNS JSONB
    LANGUAGE plpgsql IMMUTABLE AS
$$
DECLARE
    i INT;
BEGIN
    IF v IS NULL OR jsonb_typeof(v) <> 'string' THEN
        RETURN v;
    END IF;
    FOR i IN 1 .. coalesce(array_length(pairs, 1), 0) BY 2
        LOOP
            IF v #>> '{}' = pairs[i] THEN
                RETURN to_jsonb(pairs[i + 1]);
            END IF;
        END LOOP;
    RETURN v;
END
$$;

-- Oversetter enum-verdiene i en JSON-liste, rekkefølgen beholdes
CREATE OR REPLACE FUNCTION pg_temp.bh_map_enum_array(v JSONB, pairs TEXT[]) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           WHEN jsonb_typeof(v) = 'array'
               THEN (SELECT coalesce(jsonb_agg(pg_temp.bh_map_enum(e, pairs) ORDER BY ord), '[]'::JSONB)
                     FROM jsonb_array_elements(v) WITH ORDINALITY AS t(e, ord))
           ELSE v
           END
$$;

-- Organisering (tidligere Affiliation). department, seksjoner, fylker og navKontorer beholdes.
CREATE OR REPLACE FUNCTION pg_temp.bh_organisering_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'nomDepartmentId', 'nomAvdelingId',
           'nomDepartmentName', 'nomAvdelingNavn',
           'subDepartments', 'linja',
           'productTeams', 'team',
           'products', 'system',
           'disclosureDispatchers', 'avsender'
           ]
$$;

-- Databehandling (tidligere DataProcessing)
CREATE OR REPLACE FUNCTION pg_temp.bh_databehandling_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'dataProcessor', 'benyttesDatabehandler',
           'processors', 'databehandlere'
           ]
$$;

-- KiBruk (tidligere AiUsageDescription)
CREATE OR REPLACE FUNCTION pg_temp.bh_kibruk_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'aiUsage', 'benyttesKi',
           'description', 'rolleBeskrivelse',
           'reusingPersonalInformation', 'gjenbrukesPersonopplysninger',
           'startDate', 'gyldigFra',
           'endDate', 'gyldigTil',
           'registryNumber', 'modellregId'
           ]
$$;

-- Lagringsbehov (tidligere Retention)
CREATE OR REPLACE FUNCTION pg_temp.bh_lagringsbehov_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'retentionPlan', 'omfattesAvLagringsVedtak',
           'retentionMonths', 'lagringstidMnd',
           'retentionStart', 'lagresFra',
           'retentionDescription', 'referanse'
           ]
$$;

-- Pvk (tidligere Dpia)
CREATE OR REPLACE FUNCTION pg_temp.bh_pvk_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'processImplemented', 'innfortINav',
           'riskOwner', 'risikoeier',
           'riskOwnerFunction', 'risikoeierAnsvar',
           'needForDpia', 'behovForPvk',
           'refToDpia', 'referanseTilPvk',
           'noDpiaReasons', 'begrunnelseForIngenPvk',
           'grounds', 'annenBegrunnelse'
           ]
$$;

-- Enum IngenPvkArsak (tidligere NoDpiaReason)
CREATE OR REPLACE FUNCTION pg_temp.bh_ingen_pvk_arsak_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'NO_SPECIAL_CATEGORY_PI', 'INGEN_SAERLIGE_KATEGORI',
           'SMALL_SCALE', 'SMA_SKALA_BEHANDLING',
           'NO_DATASET_CONSOLIDATION', 'INGEN_SAMMENSTILLING_AV_DATASET',
           'NO_NEW_TECH', 'INGEN_NY_TEKNOLOGI',
           'NO_PROFILING_OR_AUTOMATION', 'IKKE_PROFILERING_AUTOMATISERING',
           'OTHER', 'ANNET'
           ]
$$;

-- Enum BehandlingsStatus (tidligere ProcessStatus)
CREATE OR REPLACE FUNCTION pg_temp.bh_status_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'IN_PROGRESS', 'UNDER_ARBEID',
           'NEEDS_REVISION', 'TRENGER_REVISJON',
           'COMPLETED', 'FERDIG'
           ]
$$;

-- BehandlingData (tidligere ProcessData), toppnivå. status, avviksBegrunnelse, relasjonsDato og
-- sistGodkjentAvvikFraOverordnetBehandling beholder navnet.
CREATE OR REPLACE FUNCTION pg_temp.bh_behandling_pairs() RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY [
           'name', 'navn',
           'purposes', 'behandlingsaktivitet',
           'number', 'behandlingsnummer',
           'description', 'formal',
           'additionalDescription', 'ytterligereBeskrivelse',
           'start', 'gyldigFra',
           'end', 'gyldigTil',
           'commonExternalProcessResponsible', 'fellesBehandlingsansvarlig',
           'legalBases', 'behandlingsgrunnlag',
           'usesAllInformationTypes', 'brukerAlleOpplysningstyper',
           'automaticProcessing', 'helautomatiskBehandling',
           'profiling', 'benyttesProfilering',
           'revisionText', 'revisjonsBegrunnelse',
           'affiliation', 'organisering',
           'aiUsageDescription', 'kiBruk',
           'dataProcessing', 'databehandling',
           'retention', 'lagringsbehov',
           'dpia', 'pvk'
           ]
$$;

-- Oversetter hele ProcessData -> BehandlingData
CREATE OR REPLACE FUNCTION pg_temp.bh_translate_behandling(j JSONB) RETURNS JSONB
    LANGUAGE plpgsql IMMUTABLE AS
$$
BEGIN
    IF j IS NULL OR jsonb_typeof(j) <> 'object' THEN
        RETURN j;
    END IF;
    -- Enum-verdier
    IF j ? 'status' THEN
        j := jsonb_set(j, '{status}', pg_temp.bh_map_enum(j -> 'status', pg_temp.bh_status_pairs()));
    END IF;
    IF jsonb_typeof(j -> 'dpia') = 'object' AND (j -> 'dpia') ? 'noDpiaReasons' THEN
        j := jsonb_set(j, '{dpia,noDpiaReasons}',
                       pg_temp.bh_map_enum_array(j #> '{dpia,noDpiaReasons}', pg_temp.bh_ingen_pvk_arsak_pairs()));
    END IF;
    -- Nestede nøkler (under gamle navn), deretter toppnivå
    j := pg_temp.bh_rename_nested(j, 'affiliation', pg_temp.bh_organisering_pairs());
    j := pg_temp.bh_rename_nested(j, 'aiUsageDescription', pg_temp.bh_kibruk_pairs());
    j := pg_temp.bh_rename_nested(j, 'dataProcessing', pg_temp.bh_databehandling_pairs());
    j := pg_temp.bh_rename_nested(j, 'retention', pg_temp.bh_lagringsbehov_pairs());
    j := pg_temp.bh_rename_nested(j, 'dpia', pg_temp.bh_pvk_pairs());
    RETURN pg_temp.bh_rename_keys(j, pg_temp.bh_behandling_pairs());
END
$$;

-- DpProcessData: kun nøklene inne i affiliation og subDataProcessing oversettes
CREATE OR REPLACE FUNCTION pg_temp.bh_translate_dp_process(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT pg_temp.bh_rename_nested(
               pg_temp.bh_rename_nested(j, 'affiliation', pg_temp.bh_organisering_pairs()),
               'subDataProcessing', pg_temp.bh_databehandling_pairs())
$$;

DO
$$
    DECLARE
        unexpected TEXT;
        fk         RECORD;
    BEGIN
        IF to_regclass('public.process') IS NULL OR to_regclass('public.behandling') IS NOT NULL THEN
            RAISE NOTICE 'V1.43: PROCESS finnes ikke eller BEHANDLING finnes allerede - ingenting å gjøre';
            RETURN;
        END IF;

        IF to_regclass('public.process_backup') IS NOT NULL
            OR to_regclass('public.audit_version_process_backup') IS NOT NULL
            OR to_regclass('public.dp_process_backup') IS NOT NULL
            OR to_regclass('public.audit_version_dp_process_backup') IS NOT NULL THEN
            RAISE EXCEPTION 'V1.43: PROCESS_BACKUP/AUDIT_VERSION_PROCESS_BACKUP/DP_PROCESS_BACKUP/AUDIT_VERSION_DP_PROCESS_BACKUP finnes allerede - gi dem nytt navn eller slett dem først';
        END IF;

        IF to_regclass('public.process_number') IS NULL THEN
            RAISE EXCEPTION 'V1.43: Sekvensen PROCESS_NUMBER finnes ikke';
        END IF;
        IF to_regclass('public.behandlingsnummer') IS NOT NULL THEN
            RAISE EXCEPTION 'V1.43: BEHANDLINGSNUMMER finnes allerede - gi den nytt navn eller slett den først';
        END IF;

        -- Sikkerhetsnett: BEHANDLING under får PK, indeksen og selv-fremmednøkkelen på overordnet_behandling (V1.39),
        -- og POLICY.PROCESS_ID peker på den (V1.1). Finnes det andre indekser/constraints/fremmednøkler,
        -- avbrytes migreringen i stedet for å miste dem.
        SELECT string_agg(i.relname::TEXT, ', ')
        INTO unexpected
        FROM pg_index x
                 JOIN pg_class i ON i.oid = x.indexrelid
        WHERE x.indrelid = 'public.process'::regclass
          AND NOT x.indisprimary
          AND i.relname <> 'ix_process_overordnet_behandling';
        IF unexpected IS NOT NULL THEN
            RAISE EXCEPTION 'V1.43: PROCESS har ukjente indekser som må overføres til BEHANDLING: %', unexpected;
        END IF;

        SELECT string_agg(conrelid::regclass::TEXT || '.' || conname, ', ')
        INTO unexpected
        FROM pg_constraint
        WHERE (conrelid = 'public.process'::regclass
            AND contype NOT IN ('p', 'n')
            AND conname <> 'fk_process_overordnet_behandling')
           OR (confrelid = 'public.process'::regclass
            AND conrelid NOT IN ('public.process'::regclass, 'public.policy'::regclass));
        IF unexpected IS NOT NULL THEN
            RAISE EXCEPTION 'V1.43: PROCESS har ukjente constraints som må overføres til BEHANDLING: %', unexpected;
        END IF;

        -- Fremmednøkkelen fra POLICY følger med ved omdøping til backup, så den droppes (og opprettes på nytt under)
        FOR fk IN SELECT conname
                  FROM pg_constraint
                  WHERE conrelid = 'public.policy'::regclass
                    AND confrelid = 'public.process'::regclass
                    AND contype = 'f'
            LOOP
                EXECUTE format('ALTER TABLE policy DROP CONSTRAINT %I', fk.conname);
            END LOOP;

        -- a. Behold gammel tabell uendret som backup
        ALTER TABLE process RENAME TO process_backup;

        -- b. Ny tabell (tilsvarer PROCESS etter V1.1, V1.7, V1.33, V1.39 og V1.40)
        CREATE TABLE behandling
        (
            id                    UUID      NOT NULL,
            overordnet_behandling UUID,
            behandlingsnivaa      TEXT      NOT NULL DEFAULT 'VANLIG',
            data                  JSONB     NOT NULL,
            created_by            TEXT      NOT NULL,
            created_date          TIMESTAMP NOT NULL,
            last_modified_by      TEXT,
            last_modified_date    TIMESTAMP,
            version               INTEGER   NOT NULL DEFAULT 0,
            CONSTRAINT behandling_pkey PRIMARY KEY (id)
        );

        -- c. Kopier data med oversatte JSON-nøkler
        INSERT INTO behandling (id, created_by, created_date, last_modified_by, last_modified_date, data,
                                overordnet_behandling, behandlingsnivaa, version)
        SELECT process_id,
               created_by,
               created_date,
               last_modified_by,
               last_modified_date,
               pg_temp.bh_translate_behandling(data),
               overordnet_behandling,
               behandlingsnivaa,
               version
        FROM process_backup;

        ALTER TABLE behandling
            ADD CONSTRAINT fk_behandling_overordnet_behandling
                FOREIGN KEY (overordnet_behandling) REFERENCES behandling (id);
        CREATE INDEX ix_behandling_overordnet_behandling ON behandling (overordnet_behandling);

        -- Fremmednøkkel fra POLICY mot ny tabell (kolonnen beholder navnet PROCESS_ID)
        ALTER TABLE policy
            ADD CONSTRAINT fk_policy_behandling FOREIGN KEY (process_id) REFERENCES behandling (id);

        -- d. DP_PROCESS: oversett nøklene inne i affiliation og subDataProcessing
        CREATE TABLE dp_process_backup AS
        SELECT *
        FROM dp_process;

        UPDATE dp_process
        SET data = pg_temp.bh_translate_dp_process(data)
        WHERE data IS DISTINCT FROM pg_temp.bh_translate_dp_process(data);

        -- e. Backup av audit-historikken for Process og DpProcess
        CREATE TABLE audit_version_process_backup AS
        SELECT *
        FROM audit_version
        WHERE table_name = 'PROCESS';

        CREATE TABLE audit_version_dp_process_backup AS
        SELECT *
        FROM audit_version
        WHERE table_name = 'DP_PROCESS';

        -- f. Oversett audit-historikken. TABLE_NAME er @Table-navnet til entiteten ('PROCESS' / 'DP_PROCESS').
        --    Entiteten serialiseres som {"id": .., "data": {..}, "policies": [..], "createdBy": .., ..},
        --    så nøklene ligger under data.data. Eventuelle nøkler på toppnivå fra eldre format røres ikke.
        UPDATE audit_version
        SET table_name = 'BEHANDLING',
            data       = CASE
                             WHEN jsonb_typeof(data -> 'data') = 'object'
                                 THEN jsonb_set(data, '{data}', pg_temp.bh_translate_behandling(data -> 'data'))
                             ELSE data
                END
        WHERE table_name = 'PROCESS';

        UPDATE audit_version
        SET data = jsonb_set(data, '{data}', pg_temp.bh_translate_dp_process(data -> 'data'))
        WHERE table_name = 'DP_PROCESS'
          AND jsonb_typeof(data -> 'data') = 'object'
          AND (data -> 'data') IS DISTINCT FROM pg_temp.bh_translate_dp_process(data -> 'data');

        -- g. Sekvensen for behandlingsnummer (nåverdi, minvalue og rettigheter følger med)
        ALTER SEQUENCE process_number RENAME TO behandlingsnummer;
    END
$$;

DROP FUNCTION pg_temp.bh_translate_dp_process(JSONB);
DROP FUNCTION pg_temp.bh_translate_behandling(JSONB);
DROP FUNCTION pg_temp.bh_behandling_pairs();
DROP FUNCTION pg_temp.bh_status_pairs();
DROP FUNCTION pg_temp.bh_ingen_pvk_arsak_pairs();
DROP FUNCTION pg_temp.bh_pvk_pairs();
DROP FUNCTION pg_temp.bh_lagringsbehov_pairs();
DROP FUNCTION pg_temp.bh_kibruk_pairs();
DROP FUNCTION pg_temp.bh_databehandling_pairs();
DROP FUNCTION pg_temp.bh_organisering_pairs();
DROP FUNCTION pg_temp.bh_map_enum_array(JSONB, TEXT[]);
DROP FUNCTION pg_temp.bh_map_enum(JSONB, TEXT[]);
DROP FUNCTION pg_temp.bh_rename_nested(JSONB, TEXT, TEXT[]);
DROP FUNCTION pg_temp.bh_rename_keys(JSONB, TEXT[]);
