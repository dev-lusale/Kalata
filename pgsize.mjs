import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const sql = readFileSync("db/schema.sql","utf8");
let t=Date.now(); const pg = await PGlite.create(); await pg.exec(sql); console.log("create+schema ms", Date.now()-t);
t=Date.now(); const f = await pg.dumpDataDir("gzip"); console.log("dump ms", Date.now()-t, "bytes", f.size);
t=Date.now(); const pg2 = await PGlite.create({ loadDataDir: f }); await pg2.exec(sql); console.log("load ms", Date.now()-t, (await pg2.query("select count(*) from users")).rows);
