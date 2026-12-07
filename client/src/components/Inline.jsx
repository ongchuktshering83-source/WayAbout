/* Short text edited in the admin area (home page, journey page labels).
     *words*          italic
     **words**        bold
     [label](/page)   link
     a new line       line break                                   */
import { Fragment } from 'react';
import { Link } from './RichText.jsx';

const PARTS = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;

function line(text, keyBase) {
  return text.split(PARTS).filter(Boolean).map((part, i) => {
    const k = `${keyBase}-${i}`;
    let m;
    if ((m = part.match(/^\*\*([^*]+)\*\*$/))) return <strong key={k}>{m[1]}</strong>;
    if ((m = part.match(/^\*([^*]+)\*$/))) return <em key={k}>{m[1]}</em>;
    if ((m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/))) return <Link key={k} to={m[2]}>{m[1]}</Link>;
    return <Fragment key={k}>{part}</Fragment>;
  });
}

export default function Inline({ text }) {
  if (!text) return null;
  return String(text).split('\n').map((l, i) => (
    <Fragment key={i}>{i > 0 && <br />}{line(l, i)}</Fragment>
  ));
}

/* plain text with the formatting marks removed (for alt text, titles) */
export const plain = text => String(text || '').replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
