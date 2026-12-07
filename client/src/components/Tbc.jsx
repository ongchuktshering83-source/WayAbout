/* Shows a company detail from server/data/settings.json, or a highlighted
   "to be confirmed" marker while the company has not supplied it yet. */
export default function Tbc({ value, label, children }) {
  if (value) return children ? children(value) : value;
  return <span className="tbc">[to be confirmed: {label}]</span>;
}
