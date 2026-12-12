import dns from 'node:dns';
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import sequelize from './config/database';
import { getJwtSecret } from './config/auth';
import { CronService } from './services/cron.service';

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    getJwtSecret();
    // Authenticate database connection
    await sequelize.authenticate();
    console.log('[Database] Connection has been established successfully.');

    if (process.env.DB_SYNC === 'true') {
      // Pre-sync cleanup for Postgres enum default casting issue when altering string columns to enum
      try {
        await sequelize.query(`
          DO $$
          BEGIN
            IF EXISTS (
              SELECT 1 FROM information_schema.columns
              WHERE table_name = 'student_profiles' AND column_name = 'status'
              AND data_type != 'USER-DEFINED'
            ) THEN
              ALTER TABLE "student_profiles" ALTER COLUMN "status" DROP DEFAULT;

              IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_student_profiles_status') THEN
                CREATE TYPE "public"."enum_student_profiles_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'WAITLISTED');
              END IF;

              ALTER TABLE "student_profiles"
                ALTER COLUMN "status" TYPE "public"."enum_student_profiles_status"
                USING ("status"::text::"public"."enum_student_profiles_status");

              ALTER TABLE "student_profiles"
                ALTER COLUMN "status" SET DEFAULT 'PENDING'::"public"."enum_student_profiles_status";
            END IF;
          END$$;
        `);
      } catch (e) {
        console.warn('[Database Pre-Sync Warning]', e);
      }

      await sequelize.sync({ alter: true });
      console.log('[Database] Models synchronized successfully.');
    } else {
      console.log('[Database] Startup schema synchronization disabled.');
    }

    // Initialize Cron Jobs
    if (process.env.CRON_ENABLED !== 'false') {
      CronService.init();
    }

    // Start Express server
    app.listen(PORT, () => {
      console.log(
        `[StudyFlow Backend] Server running on http://localhost:${PORT}/api`,
      );
    });
  } catch (error) {
    const hint = getDatabaseErrorHint(error);
    console.error(
      '[Server] Unable to connect to the database or start server:',
      error,
    );
    if (hint) {
      console.error(`\n[Database Hint] ${hint}\n`);
    }
    process.exit(1);
  }
}

function getDatabaseErrorHint(error: unknown): string | null {
  const err = error as {
    message?: string;
    parent?: { message?: string };
    original?: { message?: string };
  };
  const message = [
    err?.message,
    err?.parent?.message,
    err?.original?.message,
  ]
    .filter(Boolean)
    .join(' ');

  if (/tenant\/user\s+.+\s+not found/i.test(message)) {
    return (
      'Supabase pooler could not find this project/user. ' +
      'Your Supabase project may be paused (restore it from the Supabase Dashboard), ' +
      'deleted, or DATABASE_URL in .env has the wrong project reference or pooler region.'
    );
  }

  if (/password authentication failed/i.test(message)) {
    return (
      'Database password authentication failed. ' +
      'Verify the password in DATABASE_URL (.env) and ensure special characters are URL-encoded.'
    );
  }

  if (/ECONNREFUSED/i.test(message)) {
    return (
      'Database connection was refused. ' +
      'Verify that the database host and port in DATABASE_URL are correct and reachable.'
    );
  }

  if (/ENOTFOUND/i.test(message)) {
    return (
      'Database host could not be resolved (ENOTFOUND). ' +
      'Check your internet connection and verify the host in DATABASE_URL.'
    );
  }

  return null;
}

startServer();
