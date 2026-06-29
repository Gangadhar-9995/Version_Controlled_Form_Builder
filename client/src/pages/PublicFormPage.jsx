import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { Logo } from '../components/common/Logo.jsx';
import { DynamicForm } from '../components/renderer/DynamicForm.jsx';

export function PublicFormPage() {
  const { slug } = useParams();
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    api
      .get(`/public/forms/${slug}`)
      .then(({ data }) => setPayload(data.data))
      .catch((requestError) => setError(requestError.response?.data?.error?.message || 'Form unavailable'));
  }, [slug]);

  const submit = async (answers) => {
    setSubmitting(true);
    try {
      const { data } = await api.post(`/public/forms/${slug}/submissions`, {
        formVersionId: payload.version.id,
        openedAt: payload.openedAt,
        answers,
        source: 'web',
      });
      navigate(`/confirmation/${data.data.submissionReference}`, { state: data.data });
    } catch (requestError) {
      const apiError = requestError.response?.data?.error;
      setError(
        apiError?.fieldErrors
          ? Object.values(apiError.fieldErrors).join(' · ')
          : apiError?.message || 'Submission failed',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Logo />
        {error && <div className="mt-8 rounded-xl bg-red-50 p-4 text-red-700">{error}</div>}
        {payload && (
          <>
            <header className="my-8">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-moss">
                Version {payload.version.versionNumber}
              </span>
              <h1 className="mt-2 font-display text-4xl font-bold">{payload.form.title}</h1>
              <p className="mt-3 leading-7 text-ink/55">{payload.form.description}</p>
            </header>
            <DynamicForm schema={payload.version.schema} onSubmit={submit} submitting={submitting} />
          </>
        )}
      </div>
    </main>
  );
}
