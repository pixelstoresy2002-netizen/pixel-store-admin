'use client';

import { useId, useState } from 'react';
import { safeDestination } from '@/lib/admin-routing';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { confirmLoginSession } from '@/lib/login-session';

export default function LoginPage() {
  const errorId = useId();
  const router = useRouter(); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [pending, setPending] = useState(false); const [error, setError] = useState('');
  async function submit(event: React.FormEvent) { event.preventDefault(); if (pending) return; setPending(true); setError(''); try { const result = await confirmLoginSession(() => authClient.signIn.email({ email, password }), () => authClient.getSession()); if (result === 'no-session') { setError('Sign-in did not establish a usable session. Check browser cookie settings and contact the administrator if the problem continues. / لم يتم إنشاء جلسة صالحة. تحقق من إعدادات ملفات تعريف الارتباط.'); return; } router.replace(safeDestination(new URLSearchParams(window.location.search).get('next'))); } catch (reason) { setError(reason instanceof Error ? reason.message : 'The authentication service could not be reached.'); } finally { setPending(false); } }
  return <main className="grid min-h-screen place-items-center p-6 pixel-grid"><form aria-label="Admin sign in" aria-describedby={error ? errorId : undefined} aria-busy={pending} onSubmit={submit} className="w-full max-w-md rounded-2xl border-t-4 border-[#8e4deb] bg-white p-8 shadow-xl"><p className="font-black tracking-[.2em] text-[#8e4deb]">PIXEL STORE</p><h1 className="mt-3 text-2xl font-black">Admin sign in</h1><p className="mt-2 text-sm text-slate-600">Use an authorized Better Auth account. The API owns the session cookie.</p><label className="mt-5 block text-sm font-bold">Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label><label className="mt-4 block text-sm font-bold">Password<input required type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>{error && <p id={errorId} role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}<button disabled={pending} className="mt-6 w-full rounded-lg bg-[#111318] px-4 py-2.5 font-bold text-white disabled:opacity-60">{pending ? 'Signing in…' : 'Sign in'}</button></form></main>;
}
