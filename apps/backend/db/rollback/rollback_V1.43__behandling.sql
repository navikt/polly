-- MANUELL tilbakerulling av V1.43__behandling.sql. Kjøres IKKE av Flyway.
--
-- Rekkefølge ved rollback:
--   1. Stopp/skaler ned backend.
--   2. Kjør dette skriptet mot databasen (én transaksjon).
--   3. Deploy backend og frontend fra commiten før Behandling-endringene.
--
-- Skriptet bygger PROCESS tilbake fra BEHANDLING (ikke fra backupen), slik at endringer gjort etter
-- migreringen ikke går tapt. Nøkkel- og enum-oversettingen er ren omdøping, så den kan reverseres eksakt.
-- Tilsvarende reverseres nøklene i DP_PROCESS.DATA (affiliation, subDataProcessing) og i audit-historikken,
-- og sekvensen BEHANDLINGSNUMMER omdøpes tilbake til PROCESS_NUMBER.
-- Backup-tabellene fra V1.43 (PROCESS_BACKUP, AUDIT_VERSION_PROCESS_BACKUP, DP_PROCESS_BACKUP,
-- AUDIT_VERSION_DP_PROCESS_BACKUP) beholdes, men får et tidsstempel-suffiks
-- (f.eks. PROCESS_BACKUP_RB_20261204183000), og ryddes manuelt.
-- Skriptet avbryter uten endringer hvis databasen ikke er i forventet tilstand (BEHANDLING finnes, PROCESS ikke).

BEGIN;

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
            IF j ? pairs[i] THEN
                j := (j - pairs[i]) || jsonb_build_object(pairs[i + 1], j -> pairs[i]);
            END IF;
        END LOOP;
    RETURN j;
END
$$;

CREATE OR REPLACE FUNCTION pg_temp.bh_rename_nested(j JSONB, parent TEXT, pairs TEXT[]) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           WHEN jsonb_typeof(j) = 'object' AND jsonb_typeof(j -> parent) = 'object'
               THEN jsonb_set(j, ARRAY [parent], pg_temp.bh_rename_keys(j -> parent, pairs))
           ELSE j
           END
$$;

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

-- Bytter om gammel/ny i et par-array: [a, b, c, d] -> [b, a, d, c]
CREATE OR REPLACE FUNCTION pg_temp.bh_reverse(pairs TEXT[]) RETURNS TEXT[]
    LANGUAGE sql IMMUTABLE AS
$$
SELECT array_agg(CASE WHEN i % 2 = 1 THEN pairs[i + 1] ELSE pairs[i - 1] END ORDER BY i)
FROM generate_subscripts(pairs, 1) AS i
$$;

-- Samme par som i V1.43 (gammel, ny)
CREATE OR REPLACE FUNCTION pg_temp.bh_organisering_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['nomDepartmentId', 'nomAvdelingId', 'nomDepartmentName', 'nomAvdelingNavn', 'subDepartments', 'linja',
           'productTeams', 'team', 'products', 'system', 'disclosureDispatchers', 'avsender']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_databehandling_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['dataProcessor', 'benyttesDatabehandler', 'processors', 'databehandlere']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_kibruk_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['aiUsage', 'benyttesKi', 'description', 'rolleBeskrivelse',
           'reusingPersonalInformation', 'gjenbrukesPersonopplysninger', 'startDate', 'gyldigFra',
           'endDate', 'gyldigTil', 'registryNumber', 'modellregId']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_lagringsbehov_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['retentionPlan', 'omfattesAvLagringsVedtak', 'retentionMonths', 'lagringstidMnd',
           'retentionStart', 'lagresFra', 'retentionDescription', 'referanse']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_pvk_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['processImplemented', 'innfortINav', 'riskOwner', 'risikoeier', 'riskOwnerFunction', 'risikoeierAnsvar',
           'needForDpia', 'behovForPvk', 'refToDpia', 'referanseTilPvk', 'noDpiaReasons', 'begrunnelseForIngenPvk',
           'grounds', 'annenBegrunnelse']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_ingen_pvk_arsak_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['NO_SPECIAL_CATEGORY_PI', 'INGEN_SAERLIGE_KATEGORI', 'SMALL_SCALE', 'SMA_SKALA_BEHANDLING',
           'NO_DATASET_CONSOLIDATION', 'INGEN_SAMMENSTILLING_AV_DATASET', 'NO_NEW_TECH', 'INGEN_NY_TEKNOLOGI',
           'NO_PROFILING_OR_AUTOMATION', 'IKKE_PROFILERING_AUTOMATISERING', 'OTHER', 'ANNET']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_status_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['IN_PROGRESS', 'UNDER_ARBEID', 'NEEDS_REVISION', 'TRENGER_REVISJON', 'COMPLETED', 'FERDIG']
$$;
CREATE OR REPLACE FUNCTION pg_temp.bh_behandling_pairs() RETURNS TEXT[] LANGUAGE sql IMMUTABLE AS
$$
SELECT ARRAY ['name', 'navn', 'purposes', 'behandlingsaktivitet', 'number', 'behandlingsnummer',
           'description', 'formal', 'additionalDescription', 'ytterligereBeskrivelse', 'start', 'gyldigFra',
           'end', 'gyldigTil', 'commonExternalProcessResponsible', 'fellesBehandlingsansvarlig',
           'legalBases', 'behandlingsgrunnlag', 'usesAllInformationTypes', 'brukerAlleOpplysningstyper',
           'automaticProcessing', 'helautomatiskBehandling', 'profiling', 'benyttesProfilering',
           'revisionText', 'revisjonsBegrunnelse', 'affiliation', 'organisering', 'aiUsageDescription', 'kiBruk',
           'dataProcessing', 'databehandling', 'retention', 'lagringsbehov', 'dpia', 'pvk']
$$;

-- Omvendt av V1.43: først toppnivå tilbake til gamle navn, deretter nestede nøkler og enum-verdier
CREATE OR REPLACE FUNCTION pg_temp.bh_translate_behandling_reverse(j JSONB) RETURNS JSONB
    LANGUAGE plpgsql IMMUTABLE AS
$$
BEGIN
    IF j IS NULL OR jsonb_typeof(j) <> 'object' THEN
        RETURN j;
    END IF;
    j := pg_temp.bh_rename_keys(j, pg_temp.bh_reverse(pg_temp.bh_behandling_pairs()));
    j := pg_temp.bh_rename_nested(j, 'affiliation', pg_temp.bh_reverse(pg_temp.bh_organisering_pairs()));
    j := pg_temp.bh_rename_nested(j, 'aiUsageDescription', pg_temp.bh_reverse(pg_temp.bh_kibruk_pairs()));
    j := pg_temp.bh_rename_nested(j, 'dataProcessing', pg_temp.bh_reverse(pg_temp.bh_databehandling_pairs()));
    j := pg_temp.bh_rename_nested(j, 'retention', pg_temp.bh_reverse(pg_temp.bh_lagringsbehov_pairs()));
    j := pg_temp.bh_rename_nested(j, 'dpia', pg_temp.bh_reverse(pg_temp.bh_pvk_pairs()));
    IF j ? 'status' THEN
        j := jsonb_set(j, '{status}', pg_temp.bh_map_enum(j -> 'status', pg_temp.bh_reverse(pg_temp.bh_status_pairs())));
    END IF;
    IF jsonb_typeof(j -> 'dpia') = 'object' AND (j -> 'dpia') ? 'noDpiaReasons' THEN
        j := jsonb_set(j, '{dpia,noDpiaReasons}',
                       pg_temp.bh_map_enum_array(j #> '{dpia,noDpiaReasons}',
                                                 pg_temp.bh_reverse(pg_temp.bh_ingen_pvk_arsak_pairs())));
    END IF;
    RETURN j;
END
$$;

CREATE OR REPLACE FUNCTION pg_temp.bh_translate_dp_process_reverse(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT pg_temp.bh_rename_nested(
               pg_temp.bh_rename_nested(j, 'affiliation', pg_temp.bh_reverse(pg_temp.bh_organisering_pairs())),
               'subDataProcessing', pg_temp.bh_reverse(pg_temp.bh_databehandling_pairs()))
$$;

DO
$$
    DECLARE
        suffix TEXT := to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');
    BEGIN
        IF to_regclass('public.behandling') IS NULL OR to_regclass('public.process') IS NOT NULL THEN
            RAISE EXCEPTION 'Rollback V1.43: forventet at BEHANDLING finnes og PROCESS ikke finnes - avbryter';
        END IF;

        -- Flytt backup-tabellene unna (process_backup eier PK-navnet process_pkey og indeksen
        -- ix_process_overordnet_behandling), slik at V1.43 kan kjøres på nytt senere uten navnekonflikt.
        IF to_regclass('public.process_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE process_backup DROP CONSTRAINT IF EXISTS fk_process_overordnet_behandling';
            EXECUTE 'ALTER INDEX IF EXISTS ix_process_overordnet_behandling RENAME TO ix_process_backup_rb_' || suffix || '_overordnet';
            EXECUTE 'ALTER TABLE process_backup RENAME CONSTRAINT process_pkey TO process_backup_rb_' || suffix || '_pkey';
            EXECUTE 'ALTER TABLE process_backup RENAME TO process_backup_rb_' || suffix;
        END IF;
        IF to_regclass('public.audit_version_process_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE audit_version_process_backup RENAME TO audit_version_process_backup_rb_' || suffix;
        END IF;
        IF to_regclass('public.dp_process_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE dp_process_backup RENAME TO dp_process_backup_rb_' || suffix;
        END IF;
        IF to_regclass('public.audit_version_dp_process_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE audit_version_dp_process_backup RENAME TO audit_version_dp_process_backup_rb_' || suffix;
        END IF;

        -- Gjenopprett PROCESS med samme struktur og navn som før V1.43
        ALTER TABLE behandling RENAME TO process;
        ALTER TABLE process RENAME COLUMN id TO process_id;
        ALTER TABLE process RENAME CONSTRAINT behandling_pkey TO process_pkey;
        ALTER TABLE process RENAME CONSTRAINT fk_behandling_overordnet_behandling TO fk_process_overordnet_behandling;
        ALTER INDEX ix_behandling_overordnet_behandling RENAME TO ix_process_overordnet_behandling;
        ALTER TABLE policy RENAME CONSTRAINT fk_policy_behandling TO policy_process_id_fkey;
        UPDATE process SET data = pg_temp.bh_translate_behandling_reverse(data);

        UPDATE dp_process SET data = pg_temp.bh_translate_dp_process_reverse(data);

        -- Sekvensen tilbake til gammelt navn (nåverdien beholdes)
        IF to_regclass('public.behandlingsnummer') IS NOT NULL AND to_regclass('public.process_number') IS NULL THEN
            ALTER SEQUENCE behandlingsnummer RENAME TO process_number;
        END IF;

        -- Audit-historikk tilbake til gammelt tabellnavn og gamle nøkler (inkl. rader skrevet etter migreringen)
        UPDATE audit_version
        SET table_name = 'PROCESS',
            data       = CASE
                             WHEN jsonb_typeof(data -> 'data') = 'object'
                                 THEN jsonb_set(data, '{data}', pg_temp.bh_translate_behandling_reverse(data -> 'data'))
                             ELSE data
                END
        WHERE table_name = 'BEHANDLING';

        UPDATE audit_version
        SET data = jsonb_set(data, '{data}', pg_temp.bh_translate_dp_process_reverse(data -> 'data'))
        WHERE table_name = 'DP_PROCESS'
          AND jsonb_typeof(data -> 'data') = 'object';

        -- Slik at Flyway kjører V1.43 på nytt ved neste deploy av ny kode
        DELETE FROM flyway_polly_history WHERE version = '1.43';
    END
$$;

COMMIT;
