-- Utlevering (tidligere Disclosure) får norske fagtermer.
--
-- * DISCLOSURE beholdes uendret, men omdøpes til DISCLOSURE_BACKUP.
-- * Ny tabell UTLEVERING (PK-kolonne ID) fylles med data fra backup, der JSON-nøklene i DATA er oversatt.
-- * AUDIT_VERSION-rader for Disclosure tas backup av i AUDIT_VERSION_DISCLOSURE_BACKUP, og oversettes deretter
--   (TABLE_NAME 'DISCLOSURE' -> 'UTLEVERING', samme nøkkeloversetting under DATA.data).
-- * Andre tabeller røres ikke (f.eks. GENERIC_STORAGE med alert-events som har nøkkelen disclosureId,
--   og PROCESS.data.affiliation.disclosureDispatchers).
--
-- Kun de kjente nøklene endres (18 på toppnivå + 4 i det nestede objektet abroad -> utenforEuEos).
-- thirdCountryReceiver beholdes. Nøkler inne i behandlingsgrunnlag (LegalBasis: gdpr, nationalLaw, ...) beholdes.
-- Verdiene endres ikke, ukjente nøkler beholdes, og rader der en nøkkel mangler eller DATA ikke er et objekt,
-- blir stående som de er. En nøkkel med verdi null beholdes som null under nytt navn.
--
-- Migreringen er idempotent: den gjør ingenting dersom DISCLOSURE ikke finnes eller UTLEVERING allerede finnes.
-- Flyway kjører hele skriptet i én transaksjon.
-- Manuell tilbakerulling: se apps/backend/db/rollback/rollback_V1.42__utlevering.sql
-- Backup-tabellene slettes manuelt senere.
-- I tillegg slettes backup-tabellene fra V1.41 (PROCESSOR_BACKUP, AUDIT_VERSION_PROCESSOR_BACKUP).

CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_key(j JSONB, old_key TEXT, new_key TEXT) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT CASE
           -- (j -> old_key) er SQL NULL kun når nøkkelen mangler; en JSON null-verdi gir 'null'::jsonb
           WHEN jsonb_typeof(j) = 'object' AND (j -> old_key) IS NOT NULL
               THEN (j - old_key) || jsonb_build_object(new_key, j -> old_key)
           ELSE j
           END
$$;

-- Nøkler i det nestede objektet abroad (blir utenforEuEos)
CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_abroad_keys(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(
       pg_temp.utlevering_rename_key(j,
           'abroad', 'utleveresPersonopplysningerUtenforEuEos'),
           'countries', 'land'),
           'refToAgreement', 'trygdeavtalereferanse'),
           'businessArea', 'trygdeomrade')
$$;

CREATE OR REPLACE FUNCTION pg_temp.utlevering_rename_keys(j JSONB) RETURNS JSONB
    LANGUAGE sql IMMUTABLE AS
$$
SELECT pg_temp.utlevering_rename_key(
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
       pg_temp.utlevering_rename_key(
           -- Nestede nøkler først, deretter selve objektet (abroad -> utenforEuEos)
           CASE
               WHEN jsonb_typeof(j) = 'object' AND jsonb_typeof(j -> 'abroad') = 'object'
                   THEN jsonb_set(j, '{abroad}', pg_temp.utlevering_rename_abroad_keys(j -> 'abroad'))
               ELSE j
               END,
           'name', 'navn'),
           'description', 'ytterligereBeskrivelse'),
           'recipient', 'mottaker'),
           'recipientPurpose', 'formal'),
           'start', 'gyldigFra'),
           'end', 'gyldigTil'),
           'administrationArchiveCaseNumber', 'p360Saksnummer'),
           'documentId', 'dokumentId'),
           'processIds', 'behandlingIder'),
           'informationTypeIds', 'opplysningstypIder'),
           'department', 'avdeling'),
           'nomDepartmentId', 'nomAvdelingId'),
           'nomDepartmentName', 'nomAvdelingNavn'),
           'productTeams', 'team'),
           'legalBases', 'behandlingsgrunnlag'),
           'abroad', 'utenforEuEos'),
           'assessedConfidentiality', 'unntakTaushetspliktVurdert'),
           'confidentialityDescription', 'unntakTaushetspliktBeskrivelse')
$$;

DO
$$
    DECLARE
        unexpected TEXT;
    BEGIN
        IF to_regclass('public.disclosure') IS NULL OR to_regclass('public.utlevering') IS NOT NULL THEN
            RAISE NOTICE 'V1.42: DISCLOSURE finnes ikke eller UTLEVERING finnes allerede - ingenting å gjøre';
            RETURN;
        END IF;

        IF to_regclass('public.disclosure_backup') IS NOT NULL OR to_regclass('public.audit_version_disclosure_backup') IS NOT NULL THEN
            RAISE EXCEPTION 'V1.42: DISCLOSURE_BACKUP/AUDIT_VERSION_DISCLOSURE_BACKUP finnes allerede - gi dem nytt navn eller slett dem først';
        END IF;

        -- Sikkerhetsnett: UTLEVERING under får kun PK (som DISCLOSURE har i dag, jf. V1.15).
        -- Finnes det andre indekser/constraints/fremmednøkler på DISCLOSURE, avbrytes migreringen i stedet for å miste dem.
        SELECT string_agg(i.relname::TEXT, ', ') INTO unexpected
        FROM pg_index x
                 JOIN pg_class i ON i.oid = x.indexrelid
        WHERE x.indrelid = 'public.disclosure'::regclass
          AND NOT x.indisprimary;
        IF unexpected IS NOT NULL THEN
            RAISE EXCEPTION 'V1.42: DISCLOSURE har ukjente indekser som må overføres til UTLEVERING: %', unexpected;
        END IF;

        SELECT string_agg(conname, ', ') INTO unexpected
        FROM pg_constraint
        WHERE (conrelid = 'public.disclosure'::regclass AND contype NOT IN ('p', 'n'))
           OR confrelid = 'public.disclosure'::regclass;
        IF unexpected IS NOT NULL THEN
            RAISE EXCEPTION 'V1.42: DISCLOSURE har ukjente constraints som må overføres til UTLEVERING: %', unexpected;
        END IF;

        -- a. Behold gammel tabell uendret som backup
        ALTER TABLE disclosure RENAME TO disclosure_backup;

        -- b. Ny tabell (tilsvarer DISCLOSURE fra V1.15 + VERSION fra V1.40)
        CREATE TABLE utlevering
        (
            id                 UUID      NOT NULL,
            data               JSONB     NOT NULL,
            created_by         TEXT      NOT NULL,
            created_date       TIMESTAMP NOT NULL,
            last_modified_by   TEXT,
            last_modified_date TIMESTAMP,
            version            INTEGER   NOT NULL DEFAULT 0,
            CONSTRAINT utlevering_pkey PRIMARY KEY (id)
        );

        -- c. Kopier data med oversatte JSON-nøkler
        INSERT INTO utlevering (id, data, created_by, created_date, last_modified_by, last_modified_date, version)
        SELECT disclosure_id,
               pg_temp.utlevering_rename_keys(data),
               created_by,
               created_date,
               last_modified_by,
               last_modified_date,
               version
        FROM disclosure_backup;

        -- d. Backup av audit-historikken for Disclosure
        CREATE TABLE audit_version_disclosure_backup AS
        SELECT *
        FROM audit_version
        WHERE table_name = 'DISCLOSURE';

        -- e. Oversett audit-historikken. TABLE_NAME er @Table-navnet til entiteten ('DISCLOSURE').
        --    Entiteten serialiseres som {"id": .., "data": {..}, "createdBy": .., ..}, så nøklene ligger under data.data.
        --    Eventuelle nøkler på toppnivå fra eldre format røres ikke.
        UPDATE audit_version
        SET table_name = 'UTLEVERING',
            data       = CASE
                             WHEN jsonb_typeof(data -> 'data') = 'object'
                                 THEN jsonb_set(data, '{data}', pg_temp.utlevering_rename_keys(data -> 'data'))
                             ELSE data
                END
        WHERE table_name = 'DISCLOSURE';
    END
$$;

-- Rydd bort backup-tabellene fra V1.41 (Processor -> Databehandler). Kjøres uavhengig av blokken over.
-- Eventuelle tabeller med suffiks _rb_<tidsstempel> fra manuell rollback av V1.41 røres ikke.
DROP TABLE IF EXISTS processor_backup;
DROP TABLE IF EXISTS audit_version_processor_backup;

DROP FUNCTION pg_temp.utlevering_rename_keys(JSONB);
DROP FUNCTION pg_temp.utlevering_rename_abroad_keys(JSONB);
DROP FUNCTION pg_temp.utlevering_rename_key(JSONB, TEXT, TEXT);
