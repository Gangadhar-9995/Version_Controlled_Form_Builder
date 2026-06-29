import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function FormsPage({ responsePicker = false }) {
  const [forms, setForms] = useState([]);
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      api.get(`/forms?limit=100&search=${encodeURIComponent(search)}`).then(({ data }) => setForms(data.data));
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div>
      <h1 className="font-display text-4xl font-bold">
        {responsePicker ? 'Choose a form' : 'All forms'}
      </h1>
      <p className="mt-2 text-ink/55">
        {responsePicker ? 'Open its response workspace.' : 'Every form identity and its full version history.'}
      </p>
      <input
        className="input mt-7 max-w-md"
        placeholder="Search forms"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="mt-5 overflow-hidden rounded-2xl border bg-white">
        {forms.map((form) => (
          <Link
            key={form._id}
            to={
              responsePicker
                ? `/app/forms/${form._id}/submissions`
                : `/app/forms/${form._id}/versions`
            }
            className="grid gap-3 border-b p-4 transition last:border-0 hover:bg-cream/60 sm:grid-cols-[1fr_auto_auto] sm:items-center"
          >
            <div>
              <div className="font-bold">{form.title}</div>
              <div className="mt-1 text-xs text-ink/45">{form.slug}</div>
            </div>
            <StatusBadge value={form.status} />
            <span className="text-xs text-ink/45">v{form.latestVersionNumber}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
