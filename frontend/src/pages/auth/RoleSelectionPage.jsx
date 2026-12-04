import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext.jsx';
import { ROUTES } from '../../constants/routes.js';
import Icon from '../../components/ui/Icon.jsx';
import { ShieldPlus, ArrowRight, ScanLine, Pill, FileHeart, Stethoscope, Cross, User, Lock as LockIcon, Sparkles } from 'lucide-react';
import { api } from '../../services/api.js';
import { PrescriptionAnimation, Capsule, EcgLine } from '../../components/rx/PrescriptionAnimation.jsx';
import TextReveal from '../../components/landing/TextReveal.jsx';
import LandingSections from '../../components/landing/LandingSections.jsx';
import AmbientBackground from '../../motion/AmbientBackground.jsx';
import { SmoothScroll, useLenis } from '../../motion/SmoothScroll.jsx';
import useReducedMotion from '../../motion/useReducedMotion.js';
import { EASE_OUT } from '../../motion/ease.js';
import useScrollReveal from '../../motion/useScrollReveal.js';

// Three.js only loads on the landing page, after first paint
const HeroScene = lazy(() => import('../../components/landing/HeroScene.jsx'));

const webglOk = () => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
};

/** Scrolls to a section id through Lenis when it is running (smooth), natively otherwise. */
function useScrollTo() {
  const lenis = useLenis();
  return (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -16, duration: 1.4 });
    else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}

function LandingPage() {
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
  const reduced = useReducedMotion();
  const scrollTo = useScrollTo();
  const pageRef = useRef(null);
  useScrollReveal(pageRef);
  const [canWebgl, setCanWebgl] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCanWebgl(webglOk());
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  const chooseRole = (id, register = true) => {
    setRole(id);
    setIsRegister(register);
    setError('');
    scrollTo('signin');
  };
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

  const rise = (d) => (reduced ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1, ease: EASE_OUT, delay: d } });

  return (
    <div ref={pageRef} className="relative isolate min-h-screen font-display text-foreground">
      <AmbientBackground />

      {/* ================= Hero (3D) ================= */}
      <header className="relative overflow-hidden bg-ink text-white rx-grain lg:m-4 lg:rounded-[40px] min-h-[100svh] lg:min-h-[calc(100svh-2rem)] flex flex-col">
        <div className="absolute inset-0 rx-dots opacity-50" />
        <div className="absolute -top-48 -right-40 w-[36rem] h-[36rem] rounded-full bg-primary/50 blur-[130px]" />
        <div className="absolute -bottom-56 -left-32 w-[30rem] h-[30rem] rounded-full bg-accent/15 blur-[130px]" />

        {/* 3D scene */}
        <div className="absolute inset-x-0 bottom-0 top-[56%] sm:top-[48%] lg:inset-0 lg:left-[38%] lg:top-0">
          {canWebgl ? (
            <Suspense fallback={null}>
              <HeroScene reduced={reduced} compact={compact} className="w-full h-full" />
            </Suspense>
          ) : (
            <div className="hidden md:flex h-full items-center justify-center">
              <div className="relative w-64 rx-float" style={{ '--r': '3deg' }}>
                <Capsule className="absolute -top-9 -left-12 z-10 scale-[.6] rotate-[-28deg]" />
                <PrescriptionAnimation />
              </div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="relative z-10 flex items-center justify-between px-6 sm:px-10 lg:px-14 pt-7">
          <motion.div className="flex items-center gap-3" {...rise(0)}>
            <div className="w-11 h-11 rounded-2xl bg-accent text-ink flex items-center justify-center">
              <ShieldPlus size={22} strokeWidth={2.2} />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              RxGuard<span className="font-serif-italic text-accent text-2xl"> ai</span>
            </span>
          </motion.div>
          <motion.div className="flex items-center gap-1 sm:gap-2" {...rise(0.05)}>
            {[['How it works', 'how'], ['Features', 'features'], ['Portals', 'portals']].map(([l, id]) => (
              <button key={id} type="button" onClick={() => scrollTo(id)} className="hidden md:inline-flex rounded-full px-4 py-2 text-sm text-white/70 hover:text-white hover:bg-white/10 transition-colors">
                {l}
              </button>
            ))}
            <button type="button" onClick={() => { setIsRegister(false); scrollTo('signin'); }} className="rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-5 py-2 text-sm font-semibold transition-colors">
              Sign in
            </button>
          </motion.div>
        </nav>

        {/* Headline */}
        <div data-hero-copy className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 lg:px-14 pt-10 pb-[40svh] sm:pb-[46svh] lg:pb-16 max-w-3xl pointer-events-none">
          <motion.span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent" {...rise(0.1)}>
            <Sparkles size={13} /> Prescription safety, reimagined
          </motion.span>
          <TextReveal
            reduced={reduced}
            className="mt-6 font-serif text-[3.1rem] sm:text-[4.4rem] xl:text-[5.4rem] leading-[0.95] tracking-tight"
            lines={[{ text: 'Every prescription,' }, { text: 'read with care.', className: 'font-serif-italic text-accent' }]}
          />
          <motion.p className="mt-7 text-base sm:text-lg text-white/65 max-w-md leading-relaxed" {...rise(0.55)}>
            RxGuard reads handwritten prescriptions, verifies every medicine and flags risky drug
            combinations — before they reach the patient.
          </motion.p>
          <motion.div className="mt-9 flex flex-wrap gap-3 pointer-events-auto" {...rise(0.7)}>
            <button type="button" onClick={() => chooseRole(role, true)} className="group flex items-center gap-3 bg-accent text-ink font-semibold pl-6 pr-2 py-2 rounded-full transition-transform hover:-translate-y-0.5">
              Get started
              <span className="w-9 h-9 rounded-full bg-ink text-accent flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                <ArrowRight size={17} />
              </span>
            </button>
            <button type="button" onClick={() => scrollTo('how')} className="rounded-full border border-white/20 bg-ink/40 backdrop-blur-sm hover:bg-white/10 px-6 py-3 font-semibold text-white/85 transition-colors">
              See how it works
            </button>
          </motion.div>
        </div>

        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pb-8 flex items-end justify-between gap-6">
          <div className="flex items-center gap-8 text-white/60 text-xs">
            {[['< 6s', 'per prescription'], ['5', 'AI models'], ['FHIR R4', 'compatible']].map(([n, l], i) => (
              <motion.div key={l} {...rise(0.85 + i * 0.08)}>
                <p className="font-serif text-3xl text-white leading-none">{n}</p>
                <p className="mt-1">{l}</p>
              </motion.div>
            ))}
          </div>
          <button type="button" onClick={() => scrollTo('how')} className="hidden sm:flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-white/50 hover:text-white/80" aria-label="Scroll down">
            Scroll
            <span className="w-px h-10 bg-gradient-to-b from-white/60 to-transparent rx-scroll-cue" />
          </button>
        </div>
      </header>

      <LandingSections onChooseRole={chooseRole} />

      {/* ================= Sign in ================= */}
      <section id="signin" data-section className="relative flex flex-col lg:flex-row lg:p-4 gap-4 scroll-mt-4">
        <div className="relative overflow-hidden lg:w-[46%] lg:rounded-[40px] bg-ink text-white rx-grain p-8 sm:p-12 lg:px-14 lg:py-12 flex flex-col justify-between min-h-[420px]">
          <div className="absolute inset-0 rx-dots opacity-50" />
          <div className="absolute -top-40 -right-32 w-[28rem] h-[28rem] rounded-full bg-primary/50 blur-[120px]" />
          <div className="relative z-10 max-w-md">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">One account, three portals</span>
            <h3 className="mt-4 font-serif text-[2.6rem] leading-[1]">Pharmacists, doctors and patients — <span className="font-serif-italic text-accent">on the same page.</span></h3>
          </div>
          <div className="relative z-10 mt-10 flex items-end justify-between gap-6">
            <div className="relative w-56 rx-float" style={{ '--r': '3deg' }}>
              <Capsule className="absolute -top-9 -left-12 z-10 scale-[.6] rotate-[-28deg]" />
              <PrescriptionAnimation />
            </div>
          </div>
          <EcgLine className="relative z-10 mt-6 w-full h-8 opacity-90" />
        </div>

      {/* ================= Right: auth ================= */}
      <div className="lg:flex-1 flex items-center justify-center px-5 py-12 sm:px-10">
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
      </div>
      </section>

      <footer className="px-6 sm:px-10 lg:px-14 py-10 text-xs text-muted flex flex-wrap items-center justify-between gap-3">
        <span>© {new Date().getFullYear()} RxGuard ai · A decision-support tool — a pharmacist or doctor always has the final say.</span>
        <button type="button" onClick={() => scrollTo('top')} className="hover:text-foreground">Back to top ↑</button>
      </footer>
    </div>
  );
}

/** Landing + sign in, with smooth scrolling for the whole page. */
function RoleSelectionPage() {
  return (
    <SmoothScroll>
      <span id="top" />
      <LandingPage />
    </SmoothScroll>
  );
}

export default RoleSelectionPage;
