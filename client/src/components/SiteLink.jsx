/* One link for the whole site.
   "/#plan" on the home page scrolls in place; any other path plays the
   page transition. `back` returns to the previous page when there is one. */
import { useSite } from '../site/SiteContext.jsx';

export default function SiteLink({ to, label, back, onClick, children, ...rest }) {
  const { goTo } = useSite();
  const handle = e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onClick) onClick(e);
    goTo(to, { label, back });
  };
  return <a href={to} onClick={handle} {...rest}>{children}</a>;
}
