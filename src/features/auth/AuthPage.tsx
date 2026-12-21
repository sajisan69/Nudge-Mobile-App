import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User as UserIcon, Utensils, Activity, Wallet, Stethoscope } from 'lucide-react';
import { useStore } from '../../state/store';
import { ApiError } from '../../api';
import { Button, Field, Wordmark, Notice, TextInput } from '../../components/ui';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { login, signup, apiMode } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ msg: string; field?: string } | null>(null);
  const isSignup = mode === 'signup';

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[0-9]/.test(password) && /[a-zA-Z]/.test(password) && password.length >= 10 ? 3 : 2;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (isSignup) await signup(name, email, password);
      else await login(email, password);
    } catch (x) {
      setErr(x instanceof ApiError ? { msg: x.message, field: x.field } : { msg: 'Something went wrong. Please try again.' });
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <aside className="auth-aside">
        <div className="brand"><Wordmark size={34} /></div>
        <div className="auth-pitch">
          <h1>Your health, food and money.<br /><span>One daily routine.</span></h1>
          <ul>
            <li><Stethoscope size={18} /><div><b>Understands your health</b><span>Type your problems in English, Banglish or বাংলা. Nüdge sets safe daily goals around them.</span></div></li>
            <li><Utensils size={18} /><div><b>Knows Bangladeshi food</b><span>Bhat, dal, bhorta, biryani: calories, protein, fat, carbs, sugar and salt for every portion.</span></div></li>
            <li><Activity size={18} /><div><b>A plan that adapts</b><span>Every meal you log updates what to eat next and how much to walk.</span></div></li>
            <li><Wallet size={18} /><div><b>Bills and loans too</b><span>Rent, mess bill and instalments, with reminders before they're due.</span></div></li>
          </ul>
        </div>
        <div className="tiny faint">© {new Date().getFullYear()} Nüdge</div>
      </aside>

      <main className="auth-main">
        <form className="auth-card" onSubmit={submit} noValidate>
          <div className="auth-mobile-brand brand"><Wordmark size={34} /></div>
          <div>
            <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
            <p className="muted mt-4">{isSignup ? 'It takes a minute. Then we\'ll set up your plan.' : 'Log in to continue your routine.'}</p>
          </div>

          {isSignup && (
            <Field label="Full name" error={err?.field === 'name' ? err.msg : undefined}>
              <TextInput icon={<UserIcon size={17} />} value={name} onChange={e => setName(e.target.value)} autoComplete="name" placeholder="Your name" error={err?.field === 'name'} />
            </Field>
          )}
          <Field label="Email" error={err?.field === 'email' ? err.msg : undefined}>
            <TextInput icon={<Mail size={17} />} type="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" error={err?.field === 'email'} />
          </Field>
          <Field label="Password" hint={isSignup ? 'At least 8 characters' : undefined} error={err?.field === 'password' ? err.msg : undefined}>
            <div className="input-wrap">
              <span className="prefix-icon"><Lock size={17} /></span>
              <input className={`input${err?.field === 'password' ? ' err' : ''}`} type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete={isSignup ? 'new-password' : 'current-password'} placeholder="••••••••" />
              <button type="button" className="icon-btn end-btn" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>
            {isSignup && password && (
              <div className="pw-strength" data-level={strength}><i /><i /><i /><span>{['', 'Too short', 'Okay', 'Strong'][strength]}</span></div>
            )}
          </Field>

          {err && !err.field && <Notice tone="bad">{err.msg}</Notice>}

          <Button variant="primary" size="lg" block type="submit" loading={busy}>{isSignup ? 'Create account' : 'Log in'}</Button>

          <p className="center small muted">
            {isSignup ? <>Already have an account? <Link className="link-btn" to="/login">Log in</Link></> : <>New to Nüdge? <Link className="link-btn" to="/signup">Create an account</Link></>}
          </p>

          {apiMode === 'local' && (
            <p className="tiny faint center">Preview mode: accounts and data are saved in this browser until the Nüdge server is connected.</p>
          )}
        </form>
      </main>
    </div>
  );
}
