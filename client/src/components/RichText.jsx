/* Renders the plain-text format used for text edited in the admin
   (policy pages, footer). Kept deliberately small and safe: no HTML.

     blank line          new paragraph
     line break          line break inside a paragraph
     - item              bullet list (consecutive lines)
     **bold**            bold
     [text](/privacy)    link (site paths, https://, mailto:, tel:)
     {{email}}           company detail from Company settings
     {{companyDetails}}  the company name / licence / contact block (own paragraph)
     {{refundTable}}     the cancellation schedule table (own paragraph)
     {{companyCancellation}} on its own paragraph keeps the setting's own bullets
*/
import { Fragment } from 'react';
import SiteLink from './SiteLink.jsx';
import Tbc from './Tbc.jsx';

export const DETAILS = {
  brandName: 'brand name',
  legalName: 'registered company name',
  licenceNumber: 'licence number',
  registrationNumber: 'GST number',
  address: 'business address',
  email: 'contact email',
  phone: 'phone number',
  privacyEmail: 'privacy contact email',
  governingLaw: 'governing law and courts',
  retention: 'how long enquiries are kept',
  companyCancellation: 'what happens if Wayabout Bhutan cancels',
  refundTiming: 'how quickly refunds are paid'
};
export const BLOCKS = { companyDetails: 'company details block', refundTable: 'cancellation schedule table' };

/* A setting may hold several emails (separated by commas) or several phone
   numbers (separated by " / "); each becomes its own link. */
const list = (v, sep, joiner, link) => String(v).split(sep).map(x => x.trim()).filter(Boolean)
  .map((x, i) => <Fragment key={i}>{i > 0 && joiner}{link(x)}</Fragment>);
export const mail = v => list(v, /[,;]/, ' or ', x => <a href={`mailto:${x}`}>{x}</a>);
export const tel = v => list(v, /\s\/\s|,/, ' / ', x => <a href={`tel:${x.replace(/[^\d+]/g, '')}`}>{x}</a>);

function detail(key, s) {
  const value = key === 'privacyEmail' ? (s.privacyEmail || s.email) : s[key];
  if (!(key in DETAILS)) return `{{${key}}}`;
  const render = key === 'email' || key === 'privacyEmail' ? mail : key === 'phone' ? tel : undefined;
  return <Tbc value={value} label={DETAILS[key]}>{render}</Tbc>;
}

export function Link({ to, children }) {
  if (to.startsWith('/')) return <SiteLink to={to} label={typeof children === 'string' ? children : ''}>{children}</SiteLink>;
  if (/^(https?:|mailto:|tel:)/i.test(to)) {
    const external = /^https?:/i.test(to);
    return <a href={to} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
  }
  return children;
}

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|\{\{\s*\w+\s*\}\})/g;

export function inline(text, s) {
  return text.split(INLINE).filter(Boolean).map((part, i) => {
    let m;
    if ((m = part.match(/^\*\*([^*]+)\*\*$/))) return <strong key={i}>{inline(m[1], s)}</strong>;
    if ((m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/))) return <Link key={i} to={m[2]}>{m[1]}</Link>;
    if ((m = part.match(/^\{\{\s*(\w+)\s*\}\}$/))) return <Fragment key={i}>{detail(m[1], s)}</Fragment>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const lines = (text, s) => text.split('\n').map((l, i, all) => <Fragment key={i}>{inline(l, s)}{i < all.length - 1 && <br />}</Fragment>);

function CompanyDetails({ s }) {
  return (
    <>
      <p>
        This website is operated by <Tbc value={s.legalName} label="registered company name" />,{s.legalName !== (s.brandName || 'Wayabout Bhutan') && <> trading as {s.brandName || 'Wayabout Bhutan'},</>}{' '}
        a licensed tour operator in the Kingdom of Bhutan (tour operator licence <Tbc value={s.licenceNumber} label="licence number" />{s.registrationNumber && <>, GST No. {s.registrationNumber}</>}).
      </p>
      <p>
        Address: <Tbc value={s.address} label="business address" /><br />
        Email: <Tbc value={s.email} label="contact email">{mail}</Tbc><br />
        Phone / WhatsApp: <Tbc value={s.phone} label="phone number">{tel}</Tbc>
      </p>
    </>
  );
}

function RefundTable({ s }) {
  const rows = Array.isArray(s.refundSchedule) ? s.refundSchedule : [];
  return (
    <table className="ltable">
      <thead><tr><th>Notice before arrival</th><th>Refund</th></tr></thead>
      <tbody>
        {rows.length
          ? rows.map((r, i) => <tr key={i}><td>{r.period}</td><td>{r.refund}</td></tr>)
          : <tr><td colSpan={2}><Tbc value="" label="cancellation schedule" /></td></tr>}
      </tbody>
    </table>
  );
}

export default function RichText({ text = '', settings = {} }) {
  const blocks = String(text).replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  return blocks.map((b, i) => {
    if (/^\{\{\s*companyDetails\s*\}\}$/.test(b)) return <CompanyDetails key={i} s={settings} />;
    if (/^\{\{\s*refundTable\s*\}\}$/.test(b)) return <RefundTable key={i} s={settings} />;
    // a company setting on its own paragraph may hold paragraphs and bullet lists of its own
    const own = b.match(/^\{\{\s*(companyCancellation)\s*\}\}$/);
    if (own && settings[own[1]]) return <Fragment key={i}><RichText text={settings[own[1]]} settings={{}} /></Fragment>;
    const ls = b.split('\n');
    if (ls.every(l => /^\s*[-•]\s+/.test(l))) {
      return <ul key={i}>{ls.map((l, n) => <li key={n}>{inline(l.replace(/^\s*[-•]\s+/, ''), settings)}</li>)}</ul>;
    }
    return <p key={i}>{lines(b, settings)}</p>;
  });
}
