import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function SubmissionsPage() {
  const { formId } = useParams();
  const [versions, setVersions] = useState([]);
  const [versionId, setVersionId] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [stats, setStats] = useState(null);
  useEffect(() => {
    Promise.all([
      api.get(`/forms/${formId}/versions`),
      api.get(`/forms/${formId}/submissions?limit=100`),
      api.get(`/forms/${formId}/submissions/statistics`),
    ]).then(([versionResponse, submissionResponse, statsResponse]) => {
      setVersions(versionResponse.data.data);
      setVersionId(versionResponse.data.data[0]?._id || '');
      setSubmissions(submissionResponse.data.data);
      setStats(statsResponse.data.data);
    });
  }, [formId]);

  const downloadCsv = async () => {
    const response = await api.get(
      `/forms/${formId}/submissions/export?versionId=${versionId}`,
      { responseType: 'blob' },
    );
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `formflow-${formId}-responses.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Responses</p>
          <h1 className="mt-2 font-display text-4xl font-bold">Submission workspace</h1>
        </div>
        <div className="flex gap-2">
          <select className="input" value={versionId} onChange={(event) => setVersionId(event.target.value)}>
            {versions.map((version) => (
              <option key={version._id} value={version._id}>
                Version {version.versionNumber}
              </option>
            ))}
          </select>
          <button
            className="btn-primary"
            onClick={downloadCsv}
            disabled={!versionId}
          >
            <Download size={17} /> CSV
          </button>
        </div>
      </header>
      {stats && (
        <div className="mt-7 grid gap-4 lg:grid-cols-[repeat(3,160px)_1fr]">
          {[
            ['Total', stats.total],
            ['Completed', stats.completed],
            ['Completion', `${stats.completionRate}%`],
          ].map(([label, value]) => (
            <div className="card p-5" key={label}>
              <div className="text-3xl font-bold">{value}</div>
              <div className="mt-1 text-sm text-ink/50">{label}</div>
            </div>
          ))}
          <div className="card h-40 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.responsesByVersion}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="versionNumber" tickFormatter={(value) => `v${value}`} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#245c45" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
      <div className="mt-6 overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream/70 text-xs uppercase tracking-wider text-ink/50">
            <tr>
              <th className="p-4">Reference</th>
              <th className="p-4">Version</th>
              <th className="p-4">Respondent</th>
              <th className="p-4">Submitted</th>
              <th className="p-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {submissions.map((submission) => (
              <tr key={submission._id} className="border-t">
                <td className="p-4 font-mono font-bold">{submission.submissionReference}</td>
                <td className="p-4">v{submission.formVersionNumber}</td>
                <td className="p-4">{submission.respondentEmail || 'Anonymous'}</td>
                <td className="p-4">{new Date(submission.createdAt).toLocaleString()}</td>
                <td className="p-4"><StatusBadge value={submission.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
