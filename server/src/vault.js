/* Encryption for guests' passport details (blueprint §3B).

   Everything sensitive is encrypted with AES-256-GCM before it touches the
   disk: passport scans and photos (server/data/vault/<booking ref>/), and
   the passport numbers inside bookings.json. The key is VAULT_KEY in
   server/.env: 64 hexadecimal characters (32 bytes).

   KEEP A COPY OF VAULT_KEY SOMEWHERE SAFE. Without it the stored files can
   never be opened again; anyone who has it and the files can open them.
   Neither the key nor the vault folder is ever committed to git. */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const VAULT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data/vault');
const REF = /^WB-[A-Z0-9]{6}$/;
const ID = /^[a-f0-9-]{36}$/;

let cachedKey = null;
function key() {
  if (cachedKey) return cachedKey;
  const hex = String(process.env.VAULT_KEY || '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) return null;
  cachedKey = Buffer.from(hex, 'hex');
  return cachedKey;
}
export const vaultReady = () => !!key();

/* a separate key for signing guest sign-in cookies, derived from the vault key */
export const guestKey = () => createHmac('sha256', key() || Buffer.alloc(32)).update('wayabout-guest-sessions').digest();

export function encrypt(buf) {
  const k = key();
  if (!k) throw Object.assign(new Error('The document vault is not set up (VAULT_KEY is missing).'), { status: 503 });
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k, iv);
  const body = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);   // iv (12) | tag (16) | ciphertext
}

export function decrypt(buf) {
  const k = key();
  if (!k) throw Object.assign(new Error('The document vault is not set up (VAULT_KEY is missing).'), { status: 503 });
  const d = createDecipheriv('aes-256-gcm', k, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]);
}

/* short text (passport numbers) as "v1:<base64>" */
export const encryptText = s => (s ? `v1:${encrypt(Buffer.from(String(s), 'utf8')).toString('base64')}` : '');
export const decryptText = s => {
  if (!s || !String(s).startsWith('v1:')) return '';
  try { return decrypt(Buffer.from(String(s).slice(3), 'base64')).toString('utf8'); } catch { return '[cannot be read]'; }
};

const fileOf = (ref, id) => {
  if (!REF.test(ref) || !ID.test(id)) throw Object.assign(new Error('Bad document address'), { status: 400 });
  return path.join(VAULT_DIR, ref, `${id}.bin`);
};

export async function saveFile(ref, id, buf) {
  const f = fileOf(ref, id);
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, encrypt(buf));
}
export const readFile = async (ref, id) => decrypt(await fs.readFile(fileOf(ref, id)));
export const removeFile = async (ref, id) => fs.rm(fileOf(ref, id), { force: true });
export const removeAll = async ref => { if (REF.test(ref)) await fs.rm(path.join(VAULT_DIR, ref), { recursive: true, force: true }); };

/* what kind of file this really is, from its first bytes (never trust the name) */
export function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image/png', ext: 'png' };
  if (buf.length > 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { type: 'application/pdf', ext: 'pdf' };
  return null;
}
