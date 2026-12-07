import { useEffect, useState } from 'react';
import { adminApi, fmtDateTime } from './api.js';

export default function Subscribers() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { adminApi.subscribers().then(setList).catch(err => setError(err.message)); }, []);

  const remove = async s => {
    if (!window.confirm(`Permanently remove ${s.email} from the newsletter list? This cannot be undone.`)) return;
    try { await adminApi.deleteSubscriber(s.id); setList(l => l.filter(x => x.id !== s.id)); } catch (err) { setError(err.message); }
  };

  return (
    <div>
      <header className="adm-head adm-head--row">
        <div>
          <h1>Subscribers</h1>
          <p>People who signed up for Letters from the valleys. Export the list to your email service, and remove anyone who unsubscribes or asks for deletion.</p>
        </div>
        {list?.length > 0 && <a className="adm-btn" href={adminApi.subscribersCsvUrl} download>Export CSV</a>}
      </header>
      {error && <p className="adm-error">{error}</p>}
      {list && !list.length && <p className="adm-empty">No subscribers yet.</p>}
      {list?.length > 0 && (
        <div className="adm-card adm-tablewrap">
          <table className="adm-table">
            <thead><tr><th>Email</th><th>Subscribed</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id}>
                  <td>{s.email}</td>
                  <td>{fmtDateTime(s.createdAt)}</td>
                  <td className="adm-right"><button type="button" className="adm-link adm-link--danger" onClick={() => remove(s)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="adm-foot">{list.length} subscriber{list.length === 1 ? '' : 's'}</p>
        </div>
      )}
    </div>
  );
}
