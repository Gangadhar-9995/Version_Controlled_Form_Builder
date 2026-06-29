import { useEffect, useState } from 'react';
import { CopyPlus, GitCompareArrows, Pencil, Play, Radio } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function VersionsPage() {
  const { formId } = useParams();
  const [form, setForm] = useState(null);
  const [versions, setVersions] = useState([]);
  const [selected, setSelected] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.get(`/forms/${formId}`), api.get(`/forms/${formId}/versions`)]).then(
      ([formResponse, versionResponse]) => {
        setForm(formResponse.data.data);
        setVersions(versionResponse.data.data);
      },
    );
  }, [formId]);

  const clone = async (versionId) => {
    const { data } = await api.post(`/forms/${formId}/versions`, { basedOnVersionId: versionId });
    navigate(`/app/forms/${formId}/builder/${data.data._id}`);
  };

  return (
    <div>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Version history</p>
          <h1 className="mt-2 font-display text-4xl font-bold">{form?.title || 'Loading…'}</h1>
          <p className="mt-2 text-ink/50">
            Published snapshots stay readable; drafts stay editable.
          </p>
        </div>
        <div className="flex gap-2">
          {form?.status === 'PUBLISHED' && (
            <a className="btn-secondary" href={`/f/${form.slug}`} target="_blank" rel="noreferrer">
              <Play size={17} /> Open live form
            </a>
          )}
          <button
            className="btn-primary"
            disabled={selected.length !== 2}
            onClick={() =>
              navigate(`/app/forms/${formId}/compare?from=${selected[1]}&to=${selected[0]}`)
            }
          >
            <GitCompareArrows size={17} /> Compare selected
          </button>
        </div>
      </header>
      <div className="mt-7 space-y-3">
        {versions.map((version) => (
          <article key={version._id} className="card grid gap-4 p-5 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            <label className="flex items-center">
              <input
                type="checkbox"
                className="h-4 w-4 accent-moss"
                checked={selected.includes(version._id)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? [version._id, ...current].slice(0, 2)
                      : current.filter((id) => id !== version._id),
                  )
                }
              />
            </label>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-xl font-bold">Version {version.versionNumber}</h2>
                <StatusBadge value={version.status} />
                {form?.activeVersionId === version._id && (
                  <span className="flex items-center gap-1 text-xs font-bold text-moss">
                    <Radio size={13} /> Active
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-ink/55">
                {version.changeSummary || 'No change summary provided.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink/45">
                <span>Created {new Date(version.createdAt).toLocaleString()}</span>
                <span>{version.submissionCount} submissions</span>
                {version.publishedAt && <span>Published {new Date(version.publishedAt).toLocaleString()}</span>}
                {version.basedOnVersionId && <span>Cloned from an earlier version</span>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link className="btn-secondary" to={`/app/forms/${formId}/builder/${version._id}`}>
                {version.status === 'DRAFT' ? <Pencil size={16} /> : <Play size={16} />}
                {version.status === 'DRAFT' ? 'Edit' : 'Preview'}
              </Link>
              <button className="btn-secondary" onClick={() => clone(version._id)}>
                <CopyPlus size={16} /> New version
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
