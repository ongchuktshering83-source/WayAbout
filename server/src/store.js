/* Tiny JSON-file store. Each collection is one file in server/data.
   Writes go to a temp file first, then replace the original, so a crash
   mid-write never leaves a half-written file behind. Swap this module for
   a real database later without touching the routes. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
const queues = new Map();   // one write at a time per collection

const file = name => path.join(DATA_DIR, `${name}.json`);

export async function read(name, fallback = []) {
  try {
    return JSON.parse(await fs.readFile(file(name), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

export async function write(name, value) {
  const target = file(name);
  const tmp = `${target}.${process.pid}.tmp`;
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, target);
}

/* read-modify-write, serialised per collection */
export function update(name, fn, fallback = []) {
  const prev = queues.get(name) || Promise.resolve();
  const next = prev.catch(() => {}).then(async () => {
    const data = await read(name, fallback);
    const result = await fn(data);
    await write(name, data);
    return result;
  });
  queues.set(name, next);
  return next;
}
