import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function AdminPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    Promise.all([
      api.get('/admin/statistics'),
      api.get('/admin/users?limit=20'),
      api.get('/admin/audit-logs?limit=20'),
    ]).then(([statsResponse, userResponse, logResponse]) => {
      setStats(statsResponse.data.data);
      setUsers(userResponse.data.data);
      setLogs(logResponse.data.data);
    });
  }, []);
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">Administration</p>
      <h1 className="mt-2 font-display text-4xl font-bold">Platform overview</h1>
      {stats && (
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(stats).map(([key, value]) => (
            <div className="card p-4" key={key}>
              <div className="text-2xl font-bold">{value}</div>
              <div className="text-xs text-ink/50">{key.replace(/([A-Z])/g, ' $1')}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-7 grid gap-6 xl:grid-cols-2">
        <section className="card overflow-hidden">
          <h2 className="border-b p-4 font-display text-xl font-bold">Users</h2>
          {users.map((user) => (
            <div className="flex items-center gap-3 border-b p-4 last:border-0" key={user._id}>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{user.name}</div>
                <div className="truncate text-xs text-ink/45">{user.email}</div>
              </div>
              <span className="text-xs font-bold">{user.role}</span>
              <StatusBadge value={user.isActive ? 'PUBLISHED' : 'ARCHIVED'} />
            </div>
          ))}
        </section>
        <section className="card overflow-hidden">
          <h2 className="border-b p-4 font-display text-xl font-bold">Audit trail</h2>
          {logs.map((log) => (
            <div className="border-b p-4 last:border-0" key={log._id}>
              <div className="font-bold">{log.action.replaceAll('_', ' ')}</div>
              <div className="mt-1 text-xs text-ink/45">
                {log.actorId?.email || 'System'} · {new Date(log.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
