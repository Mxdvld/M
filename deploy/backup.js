// Saves a dated copy of the database and photos in DATA_DIR/backups and keeps the newest 14.
import { DatabaseSync } from 'node:sqlite';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const data = process.env.DATA_DIR, root = join(data, 'backups');
const dir = join(root, new Date().toISOString().slice(0, 19).replaceAll(':', '-'));
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(join(data, 'store.db'));
db.exec(`PRAGMA busy_timeout = 10000; VACUUM INTO '${join(dir, 'store.db').replaceAll("'", "''")}'`);
db.close();
if (existsSync(join(data, 'uploads'))) cpSync(join(data, 'uploads'), join(dir, 'uploads'), { recursive: true });
for (const old of readdirSync(root).filter((n) => /^\d{4}-\d\d-\d\dT/.test(n)).sort().slice(0, -14)) rmSync(join(root, old), { recursive: true });
console.log(`Saved ${dir}`);
