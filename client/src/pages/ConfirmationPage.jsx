import { useEffect, useState } from 'react';
import { CheckCircle2, Printer } from 'lucide-react';
import { useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Logo } from '../components/common/Logo.jsx';

export function ConfirmationPage() {
  const { reference } = useParams();
  const location = useLocation();
  const [data, setData] = useState(location.state);
  useEffect(() => {
    if (!data) {
      api.get(`/public/submissions/${reference}/confirmation`).then(({ data: response }) => setData(response.data));
    }
  }, [data, reference]);
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="card w-full max-w-lg p-8 text-center">
        <div className="flex justify-center">
          <Logo compact />
        </div>
        <CheckCircle2 size={54} className="mx-auto mt-8 text-leaf" />
        <h1 className="mt-5 font-display text-3xl font-bold">Response recorded</h1>
        <p className="mt-3 text-ink/55">
          {data?.confirmationMessage || data?.form?.settings?.confirmationMessage || 'Thank you for your response.'}
        </p>
        <div className="mt-6 rounded-xl bg-cream p-4">
          <div className="label">Receipt reference</div>
          <div className="font-mono text-xl font-bold tracking-wider">{reference}</div>
        </div>
        <button className="btn-secondary mt-6" onClick={() => window.print()}>
          <Printer size={17} /> Print receipt
        </button>
      </div>
    </main>
  );
}
