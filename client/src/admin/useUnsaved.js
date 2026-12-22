/* Warn before losing changes that have not been saved: closing or reloading
   the tab, or clicking a link to another part of the admin. */
import { useEffect } from 'react';

export function useUnsaved(dirty) {
  useEffect(() => {
    if (!dirty) return undefined;
    const leave = e => { e.preventDefault(); e.returnValue = ''; };
    const click = e => {
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank') return;
      if (!window.confirm('You have changes that are not saved. Leave without saving?')) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', leave);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', leave); document.removeEventListener('click', click, true); };
  }, [dirty]);
}
