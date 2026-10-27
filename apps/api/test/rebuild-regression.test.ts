import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Client } from "pg";
import { test } from "node:test";

const execFileAsync = promisify(execFile);
const ADMIN_URL =
  process.env.TEST_ADMIN_URL ?? "postgresql://localhost:5432/postgres";
const REBUILD_DB = "algo_plataforma_rebuild_regression_test";
const REBUILD_URL = `postgresql://localhost:5432/${REBUILD_DB}`;
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

test("rebuild.sh reinicia también el ledger de migraciones", async () => {
  const admin = new Client({ connectionString: ADMIN_URL });
  await admin.connect();
  try {
    await admin.query(`drop database if exists ${REBUILD_DB} with (force)`);
    await admin.query(`create database ${REBUILD_DB}`);
  } finally {
    await admin.end();
  }

  const preparado = new Client({ connectionString: REBUILD_URL });
  await preparado.connect();
  try {
    await preparado.query(
      `create table schema_migrations (
         version    text primary key,
         applied_at timestamptz not null default now()
       )`,
    );
    await preparado.query(
      "insert into schema_migrations (version) values ('0002_obsoleta')",
    );
  } finally {
    await preparado.end();
  }

  try {
    await execFileAsync("bash", ["db/rebuild.sh"], {
      cwd: repoRoot,
      env: { ...process.env, DB: REBUILD_DB },
    });

    const check = new Client({ connectionString: REBUILD_URL });
    await check.connect();
    try {
      const { rows } = await check.query<{ tabla: string | null }>(
        "select to_regclass('public.schema_migrations') as tabla",
      );
      if (rows[0]?.tabla) {
        const versions = await check.query(
          "select version from schema_migrations",
        );
        assert.equal(versions.rowCount, 0);
      }
    } finally {
      await check.end();
    }
  } finally {
    const drop = new Client({ connectionString: ADMIN_URL });
    await drop.connect();
    try {
      await drop.query(`drop database if exists ${REBUILD_DB} with (force)`);
    } finally {
      await drop.end();
    }
  }
});
