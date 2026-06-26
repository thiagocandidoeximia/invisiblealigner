import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const dsn = process.env.SENTRY_DSN;
    if (dsn) {
      Sentry.init({
        dsn,
        tracesSampleRate: 0.1,
        enabled: process.env.NODE_ENV === "production",
      });
    }

    // Run migrations at boot. Default on; set RUN_MIGRATIONS=false to skip
    // (e.g. when running multiple replicas and a separate job already migrated).
    if (process.env.RUN_MIGRATIONS !== "false") {
      try {
        const { migrate } = await import(
          "drizzle-orm/node-postgres/migrator"
        );
        const { db } = await import("./lib/db");
        await migrate(db, { migrationsFolder: "./drizzle" });
        console.log("[migrate] applied");
      } catch (e) {
        console.error("[migrate] failed", e);
        process.exit(1);
      }
    }

    // Seed initial admin (idempotent). Only when explicitly enabled.
    if (
      process.env.RUN_SEED === "true" &&
      process.env.SEED_ADMIN_EMAIL &&
      process.env.SEED_ADMIN_PASSWORD
    ) {
      try {
        const bcrypt = (await import("bcryptjs")).default;
        const { eq } = await import("drizzle-orm");
        const { db } = await import("./lib/db");
        const { users } = await import("./lib/schema");
        const email = process.env.SEED_ADMIN_EMAIL.toLowerCase();
        const existing = await db
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (!existing.length) {
          const hashed = await bcrypt.hash(
            process.env.SEED_ADMIN_PASSWORD,
            12,
          );
          await db.insert(users).values({
            email,
            name: "Administrador",
            hashedPassword: hashed,
            role: "admin",
            mustChangePassword: true,
            active: true,
          });
          console.log(`[seed] admin ${email} created`);
        } else {
          console.log(`[seed] admin ${email} already exists`);
        }
      } catch (e) {
        console.error("[seed] failed", e);
      }
    }

    // In-process cron for LGPD purge. Only one replica should run it —
    // set RUN_CRON=true on a single container.
    if (process.env.RUN_CRON === "true") {
      const cron = await import("node-cron");
      const { purgeExpired } = await import("./lib/cases");
      const schedule = process.env.PURGE_CRON || "0 3 * * *";
      cron.schedule(schedule, async () => {
        try {
          const n = await purgeExpired();
          console.log(`[cron] purged ${n} expired cases`);
        } catch (e) {
          console.error("[cron] purge failed", e);
        }
      });
      console.log(`[cron] purge scheduled (${schedule})`);
    }
  } else if (process.env.NEXT_RUNTIME === "edge") {
    const dsn = process.env.SENTRY_DSN;
    if (dsn) {
      Sentry.init({
        dsn,
        tracesSampleRate: 0,
        enabled: process.env.NODE_ENV === "production",
      });
    }
  }
}

export const onRequestError = Sentry.captureRequestError;
