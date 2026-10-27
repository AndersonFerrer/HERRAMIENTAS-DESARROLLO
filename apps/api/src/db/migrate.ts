import { readFile, readdir } from "node:fs/promises";
import { Client } from "pg";
import { loadConfig } from "../config.js";

const schemaFile = new URL("../../../../db/01_schema.sql", import.meta.url);
const seedFile = new URL("../../../../db/02_seed.sql", import.meta.url);
const migrationsDir = new URL("../../../../db/migrations/", import.meta.url);

const MIGRATION_RE = /^\d{4}_[\w-]+\.sql$/;

async function bootstrapSiEstaVacia(client: Client): Promise<boolean> {
  const { rows } = await client.query<{ tabla: string | null }>(
    "select to_regclass('public.usuarios') as tabla",
  );
  if (rows[0]?.tabla) return false;

  const [schema, seed] = await Promise.all([
    readFile(schemaFile, "utf8"),
    readFile(seedFile, "utf8"),
  ]);
  await client.query(schema);
  await client.query(seed);
  await client.query(
    "insert into schema_migrations (version) values ('0001_baseline') on conflict do nothing",
  );
  console.log("bootstrap: 01_schema.sql + 02_seed.sql aplicados");
  return true;
}

async function migrar(): Promise<void> {
  const config = loadConfig();
  const client = new Client({ connectionString: config.databaseUrl });
  await client.connect();

  try {
    await client.query(
      `create table if not exists schema_migrations (
         version    text primary key,
         applied_at timestamptz not null default now()
       )`,
    );

    await bootstrapSiEstaVacia(client);

    const archivos = (await readdir(migrationsDir))
      .filter((nombre) => MIGRATION_RE.test(nombre))
      .sort();

    let aplicadas = 0;
    for (const archivo of archivos) {
      const version = archivo.replace(/\.sql$/, "");
      const { rowCount } = await client.query(
        "select 1 from schema_migrations where version = $1",
        [version],
      );
      if ((rowCount ?? 0) > 0) continue;

      const sql = await readFile(new URL(archivo, migrationsDir), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "insert into schema_migrations (version) values ($1)",
          [version],
        );
        await client.query("COMMIT");
        aplicadas += 1;
        console.log(`aplicada: ${version}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }

    console.log(
      aplicadas === 0
        ? "sin migraciones pendientes"
        : `${aplicadas} migración(es) aplicada(s)`,
    );
  } finally {
    await client.end();
  }
}

try {
  await migrar();
} catch (error) {
  console.error("migración fallida:", error);
  process.exit(1);
}
