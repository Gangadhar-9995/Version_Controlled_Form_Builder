import { useEffect, useState } from 'react';
import { createElement } from 'react';
import { ArrowRight, FilePlus2, FileStack, Radio, Rows3 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function DashboardPage() {
  const [forms, setForms] = useState([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const navigate = useNavigate();

  const load = () => api.get('/forms?limit=20').then(({ data }) => setForms(data.data));
  useEffect(() => {
    load();
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post('/forms', { title, description: '', tags: [] });
      navigate(`/app/forms/${data.data.form._id}/builder/${data.data.version._id}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Workspace</p>
          <h1 className="mt-2 font-display text-4xl font-bold">Your forms, with a memory.</h1>
          <p className="mt-2 text-ink/55">Draft, publish, compare, and collect without rewriting history.</p>
        </div>
        <button className="btn-primary" onClick={() => document.getElementById('create-dialog').showModal()}>
          <FilePlus2 size={18} /> New form
        </button>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Forms', value: forms.length, icon: FileStack },
          {
            label: 'Published',
            value: forms.filter((form) => form.status === 'PUBLISHED').length,
            icon: Radio,
          },
          {
            label: 'Drafts',
            value: forms.filter((form) => form.status === 'DRAFT').length,
            icon: Rows3,
          },
        ].map(({ label, value, icon }) => (
          <div key={label} className="card p-5">
            {createElement(icon, { className: 'text-moss', size: 20 })}
            <div className="mt-4 text-3xl font-bold">{value}</div>
            <div className="text-sm text-ink/50">{label}</div>
          </div>
        ))}
      </div>

      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">Recently edited</h2>
          <Link to="/app/forms" className="text-sm font-bold text-moss">
            View all
          </Link>
        </div>
        <div className="grid gap-3">
          {forms.map((form) => (
            <Link
              key={form._id}
              to={`/app/forms/${form._id}/versions`}
              className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-leaf"
            >
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-moss/10 font-display text-lg font-bold text-moss">
                {form.title.slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{form.title}</div>
                <div className="mt-1 text-xs text-ink/45">
                  Updated {new Date(form.updatedAt).toLocaleDateString()}
                </div>
              </div>
              <StatusBadge value={form.status} />
              <ArrowRight size={18} className="text-ink/35" />
            </Link>
          ))}
          {!forms.length && (
            <div className="card p-10 text-center text-ink/50">
              No forms yet. Create one and give version 1 a good life.
            </div>
          )}
        </div>
      </section>

      <dialog id="create-dialog" className="w-[min(92vw,480px)] rounded-2xl bg-white p-0 shadow-soft backdrop:bg-ink/40">
        <form onSubmit={create} className="p-6">
          <h2 className="font-display text-2xl font-bold">Create a form</h2>
          <p className="mt-1 text-sm text-ink/50">Version 1 will begin as an editable draft.</p>
          <label className="label mt-6">Form title</label>
          <input className="input" autoFocus required value={title} onChange={(event) => setTitle(event.target.value)} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => document.getElementById('create-dialog').close()}>
              Cancel
            </button>
            <button className="btn-primary" disabled={creating}>
              {creating ? 'Creating…' : 'Create draft'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
