import { readFile, readdir } from "node:fs/promises";
import { Client, Pool } from "pg";

export const TEST_DB = "algo_plataforma_test";
const ADMIN_URL = process.env.TEST_ADMIN_URL ?? "postgresql://localhost:5432/postgres";

const schemaFile = new URL("../../../../db/01_schema.sql", import.meta.url);
const seedFile = new URL("../../../../db/02_seed.sql", import.meta.url);
const migrationsDir = new URL("../../../../db/migrations/", import.meta.url);
const MIGRATION_RE = /^\d{4}_[\w-]+\.sql$/;

/** Crea la base de prueba desde cero y carga esquema + datos. */
export async function resetTestDatabase(
  nombre: string = TEST_DB,
): Promise<Pool> {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${nombre}`);
  } finally {
    await admin.end();
  }

  const pool = new Pool({ connectionString: testDatabaseUrl(nombre), max: 4 });
  const [schema, seed] = await Promise.all([
    readFile(schemaFile, "utf8"),
    readFile(seedFile, "utf8"),
  ]);
  await pool.query(schema);
  await pool.query(seed);

  const migraciones = (await readdir(migrationsDir))
    .filter((nombre) => MIGRATION_RE.test(nombre))
    .sort();
  for (const archivo of migraciones) {
    await pool.query(await readFile(new URL(archivo, migrationsDir), "utf8"));
  }

  return pool;
}

export function testDatabaseUrl(nombre: string = TEST_DB): string {
  return process.env.TEST_DATABASE_URL ?? `postgresql://localhost:5432/${nombre}`;
}
