/** Recria do zero o banco dos testes do portal, com migrations e seed. */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import pg from "pg";
import { DATABASE_URL } from "./config.ts";

const url = new URL(DATABASE_URL);
const name = url.pathname.slice(1);
// Trava: este script apaga o banco inteiro.
if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error(`Recusei recriar o banco "${name}": o nome precisa terminar em "_test".`);

const admin = new URL(url);
admin.pathname = "/postgres";
admin.search = "";
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await client.query(`CREATE DATABASE "${name}"`);
await client.end();

const options = { cwd: resolve(import.meta.dirname, "../../api"), env: { ...process.env, DATABASE_URL }, stdio: "inherit" } as const;
execFileSync("npx", ["prisma", "migrate", "deploy"], options);
execFileSync("npx", ["prisma", "db", "seed"], options);
