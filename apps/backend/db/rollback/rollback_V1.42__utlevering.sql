-- MANUELL tilbakerulling av V1.42__utlevering.sql. Kjøres IKKE av Flyway.
--
-- Rekkefølge ved rollback:
--   1. Stopp/skaler ned backend.
--   2. Kjør dette skriptet mot databasen (én transaksjon).
--   3. Deploy backend og frontend fra commiten før Utlevering-endringene.
--
-- Skriptet bygger DISCLOSURE tilbake fra UTLEVERING (ikke fra backupen), slik at endringer gjort etter
-- migreringen ikke går tapt. Nøkkeloversettingen er ren omdøping, så den kan reverseres eksakt.
-- Backup-tabellene fra V1.42 (DISCLOSURE_BACKUP, AUDIT_VERSION_DISCLOSURE_BACKUP) beholdes, men får et
-- tidsstempel-suffiks (f.eks. DISCLOSURE_BACKUP_RB_20261125183000), og ryddes manuelt.
-- Skriptet avbryter uten endringer hvis databasen ikke er i forventet tilstand (UTLEVERING finnes, DISCLOSURE ikke).
-- Merk: V1.42 sletter også backup-tabellene fra V1.41 (PROCESSOR_BACKUP, AUDIT_VERSION_PROCESSOR_BACKUP).
-- Disse gjenopprettes ikke av dette skriptet. rollback_V1.41 fungerer fortsatt, da den bygger fra DATABEHANDLER.

BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_key(j JSONB, old_key TEXT, new_key TEXT) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           WHEN jsonb_typeof(j) = 'object' AND (j -> old_key) IS NOT NULL
               THEN (j - old_key) || jsonb_build_object(new_key, j -> old_key)
           ELSE j
           END
$$;

CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_abroad_keys_reverse(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(j,
           'utleveresPersonopplysningerUtenforEuEos', 'abroad'),
           'land', 'countries'),
           'trygdeavtalereferanse', 'refToAgreement'),
           'trygdeomrade', 'businessArea')
$$;

CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_keys_reverse(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           -- Nestede nøkler til slutt, etter at utenforEuEos er omdøpt tilbake til abroad
           WHEN jsonb_typeof(r) = 'object' AND jsonb_typeof(r -> 'abroad') = 'object'
               THEN jsonb_set(r, '{abroad}', pg_temp.utlevering_rename_abroad_keys_reverse(r -> 'abroad'))
           ELSE r
           END
FROM (SELECT pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(
             pg_temp.utlevering_rename_key(j,
                 'navn', 'name'),
                 'ytterligereBeskrivelse', 'description'),
                 'mottaker', 'recipient'),
                 'formal', 'recipientPurpose'),
                 'gyldigFra', 'start'),
                 'gyldigTil', 'end'),
                 'p360Saksnummer', 'administrationArchiveCaseNumber'),
                 'dokumentId', 'documentId'),
                 'behandlingIder', 'processIds'),
                 'opplysningstypIder', 'informationTypeIds'),
                 'avdeling', 'department'),
                 'nomAvdelingId', 'nomDepartmentId'),
                 'nomAvdelingNavn', 'nomDepartmentName'),
                 'team', 'productTeams'),
                 'behandlingsgrunnlag', 'legalBases'),
                 'utenforEuEos', 'abroad'),
                 'unntakTaushetspliktVurdert', 'assessedConfidentiality'),
                 'unntakTaushetspliktBeskrivelse', 'confidentialityDescription') AS r) sub
$$;

DO
$$
    DECLARE
        suffix TEXT := to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');
    BEGIN
        IF to_regclass('public.utlevering') IS NULL OR to_regclass('public.disclosure') IS NOT NULL THEN
            RAISE EXCEPTION 'Rollback V1.42: forventet at UTLEVERING finnes og DISCLOSURE ikke finnes - avbryter';
        END IF;

        -- Flytt backup-tabellene unna (disclosure_backup eier bl.a. PK-navnet disclosure_pkey),
        -- slik at V1.42 kan kjøres på nytt senere uten navnekonflikt.
        IF to_regclass('public.disclosure_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE disclosure_backup RENAME CONSTRAINT disclosure_pkey TO disclosure_backup_rb_' || suffix || '_pkey';
            EXECUTE 'ALTER TABLE disclosure_backup RENAME TO disclosure_backup_rb_' || suffix;
        END IF;
        IF to_regclass('public.audit_version_disclosure_backup') IS NOT NULL THEN
            EXECUTE 'ALTER TABLE audit_version_disclosure_backup RENAME TO audit_version_disclosure_backup_rb_' || suffix;
        END IF;

        -- Gjenopprett DISCLOSURE med samme struktur og navn som før V1.42
        ALTER TABLE utlevering RENAME TO disclosure;
        ALTER TABLE disclosure RENAME COLUMN id TO disclosure_id;
        ALTER TABLE disclosure RENAME CONSTRAINT utlevering_pkey TO disclosure_pkey;
        UPDATE disclosure SET data = pg_temp.utlevering_rename_keys_reverse(data);

        -- Audit-historikk tilbake til gammelt tabellnavn og gamle nøkler (inkl. rader skrevet etter migreringen)
        UPDATE audit_version
        SET table_name = 'DISCLOSURE',
            data       = CASE
                             WHEN jsonb_typeof(data -> 'data') = 'object'
                                 THEN jsonb_set(data, '{data}', pg_temp.utlevering_rename_keys_reverse(data -> 'data'))
                             ELSE data
                END
        WHERE table_name = 'UTLEVERING';

        -- Slik at Flyway kjører V1.42 på nytt ved neste deploy av ny kode
        DELETE FROM flyway_polly_history WHERE version = '1.42';
    END
$$;

DROP FUNCTION pg_temp.utlevering_rename_keys_reverse(JSONB);
DROP FUNCTION pg_temp.utlevering_rename_abroad_keys_reverse(JSONB);
DROP FUNCTION pg_temp.utlevering_rename_key(JSONB, TEXT, TEXT);

COMMIT;
