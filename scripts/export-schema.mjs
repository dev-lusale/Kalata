// Writes the database schema used by the app to db/schema.sql.
// Usage: npm run db:export
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync(new URL("../src/server/schema.ts", import.meta.url), "utf8");
const sql = src.match(/SCHEMA_SQL\s*=\s*`([\s\S]*?)`/)[1];
writeFileSync(new URL("../db/schema.sql", import.meta.url), `-- Kalata PostgreSQL schema (generated from src/server/schema.ts — edit there)\n${sql.trim()}\n`);
console.log("db/schema.sql written");
