BEGIN;
SELECT pg_advisory_xact_lock(hashtext('studyflow_schema_migrations'));

ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "annualPrice" numeric(10, 2) DEFAULT NULL;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxRooms" integer NOT NULL DEFAULT -1;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxBranches" integer NOT NULL DEFAULT 1;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "maxStaff" integer NOT NULL DEFAULT 1;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "allowWhatsApp" boolean NOT NULL DEFAULT false;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "isPopular" boolean NOT NULL DEFAULT false;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS "isHighlighted" boolean NOT NULL DEFAULT false;

INSERT INTO schema_migrations(name) VALUES ('005-add-saas-plan-columns') ON CONFLICT DO NOTHING;
COMMIT;
