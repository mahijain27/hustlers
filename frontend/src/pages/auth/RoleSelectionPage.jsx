import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROUTES } from '../../constants/routes.js';
import Icon from '../../components/ui/Icon.jsx';
import { ShieldPlus, ArrowRight, ScanLine, Pill, FileHeart, Stethoscope, Cross, User, Lock as LockIcon, Sparkles } from 'lucide-react';
import { api } from '../../services/api.js';
import { PrescriptionAnimation, Capsule, EcgLine } from '../../components/rx/PrescriptionAnimation.jsx';

function RoleSelectionPage() {
  const navigate = useNavigate();
  const { loginUserContext } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [role, setRole] = useState('pharmacist');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const roles = [
    { id: 'pharmacist', label: 'Pharmacist', hint: 'Scan & verify', Icon: Cross, tile: 'bg-mint', ink: 'text-primary' },
    { id: 'doctor', label: 'Doctor', hint: 'Check interactions', Icon: Stethoscope, tile: 'bg-sky', ink: 'text-info' },
    { id: 'patient', label: 'Patient', hint: 'Track medicines', Icon: User, tile: 'bg-lilac', ink: 'text-[#6b54c9]' },
  ];
  const inputCls =
    'w-full px-4 py-3.5 rounded-2xl border border-border bg-surface text-foreground placeholder:text-muted/60 focus:outline-none focus:border-primary/60 focus:ring-4 focus:ring-primary/15 transition-all';

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let response;
      if (isRegister) {
        response = await api.register({ ...formData, role });
      } else {
        response = await api.login({ email: formData.email, password: formData.password });
      }

      // Restore user session through context
      loginUserContext(response, response.token);

      // Redirect based on backend role
      const userRole = response.role;
      if (userRole === 'pharmacist') navigate(ROUTES.PHARMACIST.DASHBOARD);
      if (userRole === 'doctor') navigate(ROUTES.DOCTOR.DASHBOARD);
      if (userRole === 'patient') navigate(ROUTES.PATIENT.DASHBOARD);

    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rx-canvas min-h-screen font-display text-foreground flex flex-col lg:flex-row lg:p-4 gap-4">
      {/* ================= Left: editorial brand panel ================= */}
      <section className="relative overflow-hidden lg:w-[54%] lg:rounded-[40px] bg-ink text-white rx-grain flex flex-col p-8 sm:p-12 lg:px-14 lg:py-11 min-h-[560px] lg:min-h-[calc(100vh-2rem)]">
        <div className="absolute inset-0 rx-dots opacity-60" />
        <div className="absolute -top-40 -right-32 w-[30rem] h-[30rem] rounded-full bg-primary/50 blur-[120px]" />
        <div className="absolute -bottom-48 -left-24 w-[26rem] h-[26rem] rounded-full bg-accent/15 blur-[120px]" />

        {/* Brand */}
        <div className="relative z-10 flex items-center justify-between rx-rise">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-accent text-ink flex items-center justify-center">
              <ShieldPlus size={22} strokeWidth={2.2} />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              RxGuard<span className="font-serif-italic text-accent text-2xl"> ai</span>
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/70">
            <span className="w-1.5 h-1.5 rounded-full bg-accent rx-ping" /> All systems normal
          </span>
        </div>

        {/* Headline */}
        <div className="relative z-10 mt-10 lg:mt-10 max-w-xl rx-rise" style={{ animationDelay: '.08s' }}>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            <Sparkles size={13} /> Prescription safety, reimagined
          </span>
          <h1 className="mt-6 font-serif text-[3.2rem] sm:text-[4.2rem] xl:text-[4.6rem] leading-[0.95] tracking-tight">
            Every prescription,
            <br />
            <span className="font-serif-italic text-accent">read with care.</span>
          </h1>
          <p className="mt-6 text-base sm:text-lg text-white/65 max-w-md leading-relaxed">
            RxGuard reads handwritten prescriptions, verifies every medicine and flags risky drug
            combinations — before they reach the patient.
          </p>
        </div>

        {/* Bento of features + floating scan card */}
        <div className="relative z-10 mt-7 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-5 items-end">
          <div className="grid grid-cols-3 gap-3 rx-rise" style={{ animationDelay: '.16s' }}>
            {[
              { I: ScanLine, t: 'OCR scanning', s: 'Handwriting to text', c: 'bg-mint text-ink' },
              { I: Pill, t: 'Interaction check', s: '5 AI models', c: 'bg-accent text-ink' },
              { I: FileHeart, t: 'FHIR ready', s: 'R4 records', c: 'bg-lilac text-ink' },
            ].map(({ I, t, s, c }) => (
              <div key={t} className={`rounded-3xl p-4 ${c}`}>
                <div className="w-9 h-9 rounded-2xl bg-white/70 flex items-center justify-center">
                  <I size={18} />
                </div>
                <p className="mt-5 text-sm font-bold leading-tight">{t}</p>
                <p className="text-[11px] opacity-60 mt-0.5">{s}</p>
              </div>
            ))}
          </div>

          {/* Animated prescription: handwriting → scan → verify */}
          <div className="hidden md:block relative w-60 rx-float" style={{ '--r': '3deg' }}>
            <Capsule className="absolute -top-9 -left-12 z-10 scale-[.6] rotate-[-28deg]" />
            <PrescriptionAnimation />
          </div>
        </div>

        <EcgLine className="relative z-10 mt-5 w-full h-8 opacity-90" />

        <div className="relative z-10 mt-auto pt-4 flex items-center gap-8 text-white/60 text-xs">
          {[['< 6s', 'per prescription'], ['5', 'AI models'], ['FHIR R4', 'compatible']].map(([n, l]) => (
            <div key={l}>
              <p className="font-serif text-3xl text-white leading-none">{n}</p>
              <p className="mt-1">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ================= Right: auth ================= */}
      <section className="lg:flex-1 flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[440px] rx-rise" style={{ animationDelay: '.1s' }}>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            {isRegister ? 'Get started' : 'Welcome back'}
          </p>
          <h2 className="mt-3 font-serif text-[2.8rem] leading-[1] text-foreground">
            {isRegister ? (<>Create your <span className="font-serif-italic text-primary">account</span></>) : (<>Sign in to <span className="font-serif-italic text-primary">RxGuard</span></>)}
          </h2>
          <p className="text-muted mt-3 text-sm">
            {isRegister ? 'Pick how you will use RxGuard, then fill in your details.' : 'Choose your role and continue where you left off.'}
          </p>

          {/* Role cards */}
          <div className="mt-8 grid grid-cols-3 gap-3">
            {roles.map(({ id, label, hint, Icon: RIcon, tile, ink }) => {
              const active = role === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRole(id)}
                  aria-pressed={active}
                  className={`relative text-left rounded-3xl p-3.5 transition-all duration-200 ${tile} ${
                    active ? 'ring-2 ring-ink dark:ring-primary shadow-lift -translate-y-0.5' : 'opacity-75 hover:opacity-100 hover:-translate-y-0.5'
                  }`}
                >
                  <span className={`w-9 h-9 rounded-2xl flex items-center justify-center ${active ? 'bg-ink text-accent' : `bg-white/80 dark:bg-white/10 ${ink}`}`}>
                    <RIcon size={17} />
                  </span>
                  <span className="block mt-4 text-sm font-bold text-foreground">{label}</span>
                  <span className="block text-[11px] text-foreground/55">{hint}</span>
                  {active && (
                    <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-ink text-accent flex items-center justify-center">
                      <Icon name="check" size={12} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="flex items-start gap-2.5 bg-peach text-danger px-4 py-3 rounded-2xl text-sm font-medium">
                <Icon name="warning" size={16} className="mt-0.5 shrink-0" /> {error}
              </div>
            )}

            {isRegister && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="firstName" className="block text-xs font-semibold text-foreground/80 mb-1.5">First name</label>
                  <input id="firstName" type="text" required value={formData.firstName} onChange={handleInputChange} placeholder="Mahi" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="lastName" className="block text-xs font-semibold text-foreground/80 mb-1.5">Last name</label>
                  <input id="lastName" type="text" required value={formData.lastName} onChange={handleInputChange} placeholder="Jain" className={inputCls} />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-foreground/80 mb-1.5">Email address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-muted pointer-events-none"><Icon name="mail" size={17} /></span>
                <input id="email" type="email" required value={formData.email} onChange={handleInputChange} placeholder="you@hospital.com" className={`${inputCls} pl-11`} />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-foreground/80 mb-1.5">Password</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-muted pointer-events-none"><Icon name="lock" size={17} /></span>
                <input id="password" type="password" required value={formData.password} onChange={handleInputChange} placeholder="••••••••" className={`${inputCls} pl-11`} />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`group w-full flex items-center justify-between gap-2 bg-ink text-white font-semibold pl-6 pr-2 py-2 rounded-full transition-all active:scale-[0.99] dark:bg-primary dark:text-ink ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-primary'}`}
            >
              <span className="py-1.5">
                {loading ? (isRegister ? 'Creating account…' : 'Signing in…') : (
                  <>{isRegister ? 'Create account' : 'Sign in'} as <span className="capitalize">{role}</span></>
                )}
              </span>
              <span className="w-10 h-10 rounded-full bg-accent text-ink flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                <ArrowRight size={18} />
              </span>
            </button>

            <div className="flex items-center gap-4 py-1">
              <div className="flex-1 h-px bg-border" />
              <span className="text-muted text-[11px] font-semibold uppercase tracking-[0.2em]">or</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="flex justify-center w-full">
              <GoogleLogin
                onSuccess={async (credentialResponse) => {
                  setError('');
                  setLoading(true);
                  try {
                    const response = await api.googleLogin({
                      credential: credentialResponse.credential,
                      role
                    });

                    loginUserContext(response, response.token);

                    const userRole = response.role;
                    if (userRole === 'pharmacist') navigate(ROUTES.PHARMACIST.DASHBOARD);
                    if (userRole === 'doctor') navigate(ROUTES.DOCTOR.DASHBOARD);
                    if (userRole === 'patient') navigate(ROUTES.PATIENT.DASHBOARD);
                  } catch (err) {
                    setError(err.message || 'Google Auth failed.');
                  } finally {
                    setLoading(false);
                  }
                }}
                onError={() => setError('Google Login Failed')}
                theme="outline"
                shape="pill"
                text="continue_with"
                size="large"
              />
            </div>

            <p className="text-center text-sm text-muted pt-2">
              {isRegister ? 'Already have an account?' : 'New to RxGuard?'}{' '}
              <button type="button" onClick={() => { setIsRegister(!isRegister); setError(''); }} className="text-foreground font-bold underline decoration-accent decoration-4 underline-offset-4 hover:decoration-primary">
                {isRegister ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </form>

          <p className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-muted">
            <LockIcon size={12} /> Encrypted · Role-based secure access
          </p>
        </div>
      </section>
    </div>
  );
}

export default RoleSelectionPage;
