import { useState } from 'react';
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile } from 'firebase/auth';
import { firebase } from '../lib/firebase';
import Stamp from '../components/Stamp';
import { PARK_BY_ID } from '../data/parks';

export default function AuthPage({ onSkip }: { onSkip: () => void }) {
  const { auth } = firebase()!;
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setErr(''); setBusy(true);
    try { await fn(); } catch (e: any) { setErr((e?.code || e?.message || 'Something went wrong').replace('auth/', '').replace(/-/g, ' ')); }
    setBusy(false);
  };

  return (
    <div className="splash">
      <div className="auth stack" style={{ width: '100%' }}>
        <div className="row" style={{ justifyContent: 'center', gap: 0 }}>
          <Stamp park={PARK_BY_ID.yose} date="2024-06-01" size={92} />
          <Stamp park={PARK_BY_ID.arch} date="2025-04-12" size={92} />
          <Stamp park={PARK_BY_ID.acad} date="2025-10-03" size={92} />
        </div>
        <div className="eyebrow">Park Passport</div>
        <h1>All 63. One passport.</h1>
        <p className="muted">Sign in to sync your stamps, reviews and photos across your phones.</p>
        {mode === 'up' && <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />}
        <input className="input" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div className="alert danger small">{err}</div>}
        <button className="btn primary block" disabled={busy || !email || !pw} onClick={() => run(async () => {
          if (mode === 'in') await signInWithEmailAndPassword(auth, email, pw);
          else { const c = await createUserWithEmailAndPassword(auth, email, pw); if (name) await updateProfile(c.user, { displayName: name }); }
        })}>{mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <button className="btn block" disabled={busy} onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>Continue with Google</button>
        <div className="row between small">
          <button className="btn ghost sm" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'New here? Create account' : 'Have an account? Sign in'}</button>
          {mode === 'in' && <button className="btn ghost sm" disabled={!email} onClick={() => run(async () => { await sendPasswordResetEmail(auth, email); setErr('Password reset email sent.'); })}>Forgot?</button>}
        </div>
        <button className="btn ghost block small muted" onClick={onSkip}>Use on this device without an account</button>
      </div>
    </div>
  );
}
