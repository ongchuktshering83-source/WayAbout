/* The first page after signing in: what is new, what is still missing on the
   website, and big buttons for the jobs done most often. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from './api.js';

const JOBS = [
  ['journeys', 'Change a journey', 'Photos, prices and day-by-day plan'],
  ['hotels', 'Change the hotels', 'Photos, description and facts'],
  ['media', 'Upload photos', 'Add new photos and videos'],
  ['guides', 'Change the guides', 'Names, photos and licences'],
  ['content/home', 'Change the home page', 'All other text and photos'],
  ['settings', 'Change contact details', 'Phone, email and address']
];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function Start() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([adminApi.enquiries(), adminApi.bookings(), adminApi.journeys(), adminApi.content('home'), adminApi.content('booking'), adminApi.emails()])
      .then(([enquiries, bookings, journeys, home, booking, mail]) => {
        const shown = journeys.filter(j => j.published !== false);
        const noPrice = shown.filter(j => j.baseUsd == null || j.tiers.some(t => t.usdPerNight == null)).length;
        const bank = booking.value.bank || {};
        const team = home.value.about?.team || {};
        const blank = (team.members || []).filter(m => !m.name || !m.licence).length;
        const plain = (home.value.hotels?.items || []).filter(h => h.name && !h.facts.length);
        setD({
          enquiries: enquiries.filter(e => e.status === 'new').length,
          bookings: bookings.filter(b => ['quote', 'transfer'].includes(b.status)).length,
          todo: [
            !(bank.accountName && bank.bank && bank.account && bank.swift) && ['bank', 'Add your bank details', 'Guests cannot pay you without them'],
            noPrice > 0 && ['journeys', `Add prices to ${plural(noPrice, 'journey', 'journeys')}`, 'Until then the website says “quoted on request”'],
            team.show && blank > 0 && ['guides', `Finish ${plural(blank, 'guide', 'guides')}`, 'The website shows “to be confirmed” for a missing name or licence'],
            ...plain.map(h => ['hotels', `Add key facts for ${h.name}`, 'For example rooms, dining and parking']),
            !mail.vault && ['bookings', 'Online booking is switched off', 'Your developer needs to set VAULT_KEY on the server'],
            !mail.smtp && ['emails', 'Emails are not being sent', 'Your developer needs to connect a mail server']
          ].filter(Boolean)
        });
      })
      .catch(err => setError(err.message));
  }, []);

  return (
    <div className="adm-start">
      <header className="adm-head"><h1>What would you like to do?</h1></header>
      {error && <p className="adm-error">{error}</p>}
      {d && (
        <div className="adm-start__news">
          <Link to="/admin/enquiries" className={d.enquiries ? 'is-new' : ''}><strong>{d.enquiries}</strong> new {d.enquiries === 1 ? 'enquiry' : 'enquiries'}</Link>
          <Link to="/admin/bookings" className={d.bookings ? 'is-new' : ''}><strong>{d.bookings}</strong> {d.bookings === 1 ? 'booking needs' : 'bookings need'} you</Link>
        </div>
      )}
      <ul className="adm-start__jobs">
        {JOBS.map(([to, title, text]) => <li key={to}><Link to={`/admin/${to}`}><strong>{title}</strong><span>{text}</span></Link></li>)}
      </ul>
      {d && d.todo.length > 0 && (
        <section className="adm-card adm-start__todo">
          <h2>Still to finish</h2>
          <ul>
            {d.todo.map(([to, title, text]) => <li key={title}><Link to={`/admin/${to}`}><strong>{title}</strong><span>{text}</span></Link></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
