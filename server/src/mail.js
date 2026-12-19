/* Emails to guests and alerts to the team.

   Sending: set SMTP_HOST (and SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM)
   in server/.env and emails go out through that mail server. Without
   SMTP_HOST nothing leaves the computer: every email is kept in the outbox
   instead (Admin → Emails), which is how the site is tested.

   Either way, each email is listed in the outbox so the team can see what
   was sent. Sign-in codes are not kept once they have really been sent.

   Wording comes from server/data/emails.json (Admin → Email templates).
   {name}-style placeholders are filled in; a line holding only
   [Button text](link) becomes a button. */
import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import { read, update } from './store.js';

const MAX_OUTBOX = 500;
let transport = null;

export const smtpReady = () => !!process.env.SMTP_HOST;

function getTransport() {
  if (!smtpReady()) return null;
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === '1' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
      disableFileAccess: true,
      disableUrlAccess: true
    });
  }
  return transport;
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
const safeUrl = u => (/^(https?:\/\/|mailto:)/i.test(u) ? u : '#');

/* plain text → branded HTML that reads well in Gmail, Outlook and phones */
function toHtml(text, preheader = '') {
  const blocks = [];
  let list = [];
  const flush = () => { if (list.length) { blocks.push(`<ul style="margin:0 0 18px;padding-left:20px">${list.join('')}</ul>`); list = []; } };
  const inline = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => `<a href="${esc(safeUrl(url.replace(/&amp;/g, '&')))}" style="color:#75624F">${label}</a>`);
  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    const btn = line.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (!line) { flush(); continue; }
    if (/^[*-]\s+/.test(line)) { list.push(`<li style="margin:0 0 6px">${inline(line.replace(/^[*-]\s+/, ''))}</li>`); continue; }
    flush();
    if (btn) {
      blocks.push(`<p style="margin:26px 0"><a href="${esc(safeUrl(btn[2]))}" style="display:inline-block;background:#75624F;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:14px;letter-spacing:.04em">${esc(btn[1])} &#8599;</a></p>`);
    } else {
      blocks.push(`<p style="margin:0 0 16px">${inline(line)}</p>`);
    }
  }
  flush();
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#F6F1EA;padding:32px 14px">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px">
<tr><td style="padding:0 6px 22px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:.32em;color:#75624F;text-transform:uppercase">Wayabout Bhutan</td></tr>
<tr><td style="background:#ffffff;border:1px solid #E6DCCD;padding:34px 34px 20px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#3B2F26">
${blocks.join('\n')}
</td></tr>
<tr><td style="padding:18px 6px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#8C7B6B">Unseen paths, remote villages, timeless serenity. &middot; Thimphu, Kingdom of Bhutan</td></tr>
</table></td></tr></table></body></html>`;
}

/* keep a copy in the outbox (newest first, capped) */
async function log(entry) {
  await update('outbox', all => {
    all.unshift(entry);
    if (all.length > MAX_OUTBOX) all.length = MAX_OUTBOX;
  });
}

/* send one email; never throws, so a mail problem never breaks a form */
export async function sendMail({ to, subject, text, kind = 'email', sensitive = false }) {
  const entry = { id: randomUUID(), at: new Date().toISOString(), kind, to, subject, text, delivered: 'outbox' };
  try {
    const html = toHtml(text, subject);
    const t = getTransport();
    if (t) {
      await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text: text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1: $2'), html });
      entry.delivered = 'sent';
      if (sensitive) { entry.text = '[Not kept: this email held a one-time sign-in code.]'; entry.subject = subject.replace(/\d{6}/g, '••••••'); }
    }
  } catch (err) {
    entry.delivered = 'failed';
    entry.error = String(err.message || err).slice(0, 300);
    console.error(`Email to ${to} failed:`, entry.error);
  }
  await log(entry).catch(err => console.error('Could not save to outbox:', err));
  return entry;
}

/* a guest email from the templates in emails.json */
export async function sendTemplate(key, to, vars = {}, opts = {}) {
  const all = await read('emails', {});
  const tpl = all[key] || {};
  if (tpl.send === false) return null;
  return sendMail({ to, subject: fill(tpl.subject, vars), text: fill(tpl.body, vars), kind: key, ...opts });
}

/* a short alert to the team: rows are [label, value] pairs */
export async function alertTeam(subject, rows = [], link = '') {
  const [all, settings] = await Promise.all([read('emails', {}), read('settings', {})]);
  const to = (all.team?.to || settings.email || '').trim();
  if (!to || all.team?.send === false) return null;
  const lines = rows.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `- **${k}:** ${v}`);
  const text = [`${subject}.`, '', ...lines, '', link ? `[Open in the admin](${link})` : ''].join('\n');
  return sendMail({ to, subject: `${all.team?.prefix || '[Website]'} ${subject}`, text, kind: 'team' });
}

/* the public address of the site, for links inside emails */
export const siteUrl = req => (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
