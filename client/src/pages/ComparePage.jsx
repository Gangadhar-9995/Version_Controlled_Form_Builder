import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';

const labels = {
  FIELD_ADDED: 'Added',
  FIELD_REMOVED: 'Removed',
  FIELD_MODIFIED: 'Modified',
  FIELD_MOVED: 'Moved',
  SECTION_ADDED: 'Section added',
  SECTION_REMOVED: 'Section removed',
  SECTION_MODIFIED: 'Section modified',
  SECTION_MOVED: 'Section moved',
  FORM_MODIFIED: 'Form changed',
};

function Value({ value }) {
  return (
    <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-cream p-2 text-xs">
      {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function ComparePage() {
  const { formId } = useParams();
  const [params] = useSearchParams();
  const [comparison, setComparison] = useState(null);
  useEffect(() => {
    api
      .get(`/forms/${formId}/versions/compare?from=${params.get('from')}&to=${params.get('to')}`)
      .then(({ data }) => setComparison(data.data));
  }, [formId, params]);

  if (!comparison) return <div>Loading comparison…</div>;
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Semantic diff</p>
      <h1 className="mt-2 font-display text-4xl font-bold">What changed?</h1>
      <div className="mt-7 grid gap-3 sm:grid-cols-5">
        {Object.entries(comparison.summary).map(([key, value]) => (
          <div className="card p-4" key={key}>
            <div className="text-2xl font-bold">{value}</div>
            <div className="mt-1 text-xs text-ink/50">{key.replace(/([A-Z])/g, ' $1')}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 space-y-3">
        {comparison.changes.map((change, index) => (
          <article key={`${change.type}-${change.fieldId || change.sectionId}-${index}`} className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-moss/10 px-2.5 py-1 text-xs font-bold text-moss">
                {labels[change.type] || change.type}
              </span>
              <strong>{change.fieldLabel || change.sectionId || change.property}</strong>
              {change.property && <code className="text-xs text-ink/45">{change.property}</code>}
            </div>
            {(change.oldValue !== undefined || change.newValue !== undefined) && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div>
                  <div className="label">Before</div>
                  <Value value={change.oldValue} />
                </div>
                <div>
                  <div className="label">After</div>
                  <Value value={change.newValue} />
                </div>
              </div>
            )}
          </article>
        ))}
        {!comparison.changes.length && <div className="card p-10 text-center">These versions are identical.</div>}
      </div>
    </div>
  );
}
