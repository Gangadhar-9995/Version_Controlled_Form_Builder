import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';
import { login, register } from '../store/authSlice.js';

export function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const dispatch = useDispatch();
  const { user, loading, error } = useSelector((state) => state.auth);
  if (user) return <Navigate to="/app" replace />;

  const submit = (event) => {
    event.preventDefault();
    dispatch(mode === 'login' ? login({ email: form.email, password: form.password }) : register(form));
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="hidden overflow-hidden bg-ink p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo />
        <div className="max-w-xl">
          <p className="mb-5 text-sm font-bold uppercase tracking-[0.2em] text-amber">Form safely</p>
          <h1 className="font-display text-6xl font-bold leading-[1.05]">
            Every response remembers the form that asked it.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-white/65">
            Build dynamic forms, publish immutable versions, and understand exactly what changed.
          </p>
        </div>
        <p className="text-sm text-white/40">Schema-first. Version-aware. Interview-ready.</p>
      </section>
      <section className="grid place-items-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-moss">
            {mode === 'login' ? 'Welcome back' : 'Start building'}
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold">
            {mode === 'login' ? 'Sign in to FormFlow' : 'Create your workspace'}
          </h2>
          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="label">Name</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
            )}
            <div>
              <label className="label">Email</label>
              <input
                className="input"
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div>
              <label className="label">Password</label>
              <input
                className="input"
                required
                minLength={mode === 'register' ? 8 : 1}
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
            </div>
            {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            <button className="btn-primary w-full" disabled={loading}>
              {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <button
            className="mt-5 text-sm font-semibold text-moss"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign in'}
          </button>
          <div className="mt-8 rounded-xl border bg-white/60 p-4 text-xs leading-5 text-ink/55">
            Seeded demo: <strong>creator@formflow.dev</strong> / <strong>Creator123!</strong>
          </div>
        </div>
      </section>
    </main>
  );
}
