import React, { useEffect, useRef } from 'react';
import { attachTiltAll } from '../../motion/tilt.js';
import { ScanLine, Type, Tags, SpellCheck, ShieldAlert, Pencil, Search, Stethoscope, CalendarCheck, Bell, Cross, User, ArrowUpRight } from 'lucide-react';

/*
 * Middle of the landing page. Markup only; scroll animations are attached in
 * Phase 3 (GSAP ScrollTrigger) through the data-* hooks below:
 *   data-reveal="heading|item"   data-stagger (container)   data-parallax="<speed>"
 */

const STEPS = [
  { I: ScanLine, t: 'Scan', d: 'Upload or photograph the prescription. RxGuard straightens and cleans the image.' },
  { I: Type, t: 'Read', d: 'OCR turns the writing into text — a handwriting model re-reads the lines it is unsure of.' },
  { I: Tags, t: 'Understand', d: 'Named-entity recognition picks out medicines, doses, frequency and duration.' },
  { I: SpellCheck, t: 'Correct & verify', d: 'Fuzzy matching fixes spelling against 1,718 generics and 2.68 lakh Indian brands.' },
  { I: ShieldAlert, t: 'Check', d: 'An interaction model scores every pair and flags the risky ones before dispensing.' },
];

const FEATURES = [
  { I: ShieldAlert, t: 'Drug-interaction alerts', d: 'High and moderate risks surface first, with the reason and what to do.', tone: 'bg-peach', span: 'md:col-span-2' },
  { I: Pencil, t: 'Edit medicines', d: 'The pharmacist stays in control — fix what the AI read and the risk is re-checked.', tone: 'bg-mint', span: '' },
  { I: Search, t: 'Possible medicines', d: 'Unsure handwritten names become one-click suggestions, never silent guesses.', tone: 'bg-[#FBF1D6] dark:bg-[#3d3318]', span: '' },
  { I: Stethoscope, t: 'Doctor e-prescriptions', d: 'Write a prescription with live interaction checks as you add each medicine.', tone: 'bg-sky', span: '' },
  { I: CalendarCheck, t: 'Patient schedule', d: 'Morning, afternoon and night doses with a simple tick — and a weekly adherence view.', tone: 'bg-lilac', span: '' },
  { I: Bell, t: 'Notifications', d: 'Pending reviews, failed scans and risky combinations reach the right person.', tone: 'bg-mint', span: 'md:col-span-2' },
];

const PORTALS = [
  { id: 'pharmacist', Icon: Cross, t: 'Pharmacist', d: 'Scan, review and approve prescriptions with a full audit log.', tone: 'bg-mint', ink: 'text-primary' },
  { id: 'doctor', Icon: Stethoscope, t: 'Doctor', d: 'Write prescriptions, check interactions and follow your patients.', tone: 'bg-sky', ink: 'text-info' },
  { id: 'patient', Icon: User, t: 'Patient', d: 'See your medicines, today’s doses and any safety warnings.', tone: 'bg-lilac', ink: 'text-[#6b54c9]' },
];

function SectionHeading({ kicker, title, accent, sub }) {
  return (
    <div className="max-w-3xl">
      <p data-reveal="heading" className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{kicker}</p>
      <h2 data-reveal="heading" className="mt-4 font-serif text-[2.6rem] sm:text-[3.6rem] leading-[0.98] text-foreground">
        {title} <span className="font-serif-italic text-primary">{accent}</span>
      </h2>
      {sub && <p data-reveal="heading" className="mt-5 text-muted max-w-xl leading-relaxed">{sub}</p>}
    </div>
  );
}

function LandingSections({ onChooseRole }) {
  const root = useRef(null);
  useEffect(() => attachTiltAll(root.current), []);
  return (
    <div ref={root} className="relative">
      {/* -------- How it works -------- */}
      <section id="how" data-section className="relative px-6 sm:px-10 lg:px-16 pt-28 pb-24 scroll-mt-4">
        <SectionHeading kicker="How it works" title="From ink to insight in" accent="five careful steps." sub="Each step is a dedicated model. Together they turn a photo of a prescription into a verified, risk-checked list of medicines." />
        <div className="relative mt-16">
          <div className="absolute left-[22px] md:left-0 md:right-0 top-0 md:top-[22px] bottom-0 md:bottom-auto w-px md:w-auto md:h-px bg-border" />
          <div data-progress className="absolute left-[22px] md:left-0 top-0 md:top-[22px] w-px md:w-full h-full md:h-px bg-primary origin-top md:origin-left" />
          <ol data-stagger className="relative grid gap-10 md:grid-cols-5 md:gap-6">
            {STEPS.map(({ I, t, d }, i) => (
              <li key={t} data-reveal="item" className="relative pl-16 md:pl-0">
                <span className="absolute md:relative left-0 top-0 w-11 h-11 rounded-2xl bg-ink text-accent flex items-center justify-center shadow-lift">
                  <I size={19} />
                </span>
                <p className="md:mt-7 text-[11px] font-semibold text-muted">0{i + 1}</p>
                <h3 className="mt-1 text-lg font-bold text-foreground">{t}</h3>
                <p className="mt-2 text-sm text-muted leading-relaxed">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* -------- Numbers band (parallax) -------- */}
      <section data-section className="relative mx-4 lg:mx-8 overflow-hidden rounded-[40px] bg-ink text-white rx-grain">
        <div data-parallax="-0.25" className="absolute -top-20 left-[10%] w-[26rem] h-[26rem] rounded-full bg-primary/50 blur-[120px]" />
        <div data-parallax="0.2" className="absolute -bottom-24 right-[8%] w-[22rem] h-[22rem] rounded-full bg-accent/20 blur-[120px]" />
        <div data-stagger className="relative grid grid-cols-2 lg:grid-cols-4 gap-y-10 px-8 sm:px-14 py-16 lg:py-20">
          {[
            ['1,718', 'generic medicines'],
            ['2.68 lakh', 'Indian brand names'],
            ['5', 'AI models in one pipeline'],
            ['3', 'portals, one record'],
          ].map(([n, l]) => (
            <div key={l} data-reveal="item">
              <p className="font-serif text-[2.6rem] sm:text-[3.4rem] leading-none text-accent">{n}</p>
              <p className="mt-2 text-sm text-white/60">{l}</p>
            </div>
          ))}
        </div>
      </section>

      {/* -------- Features -------- */}
      <section id="features" data-section className="relative px-6 sm:px-10 lg:px-16 pt-28 pb-10 scroll-mt-4">
        <SectionHeading kicker="Features" title="Built for the counter," accent="not the demo." sub="AI does the reading. People stay in charge of every decision." />
        <div data-stagger className="mt-14 grid gap-4 md:grid-cols-4">
          {FEATURES.map(({ I, t, d, tone, span }) => (
            <article key={t} data-reveal="item" data-tilt="7" className={`relative overflow-hidden rounded-[28px] ${tone} ${span} p-6 min-h-[210px] flex flex-col`}>
              <span className="w-11 h-11 rounded-2xl bg-white/80 dark:bg-white/10 text-foreground flex items-center justify-center">
                <I size={19} />
              </span>
              <h3 className="mt-auto pt-10 text-lg font-bold text-foreground">{t}</h3>
              <p className="mt-1.5 text-sm text-foreground/60 leading-relaxed max-w-sm">{d}</p>
            </article>
          ))}
        </div>
      </section>

      {/* -------- Portals -------- */}
      <section id="portals" data-section className="relative px-6 sm:px-10 lg:px-16 pt-24 pb-28 scroll-mt-4">
        <SectionHeading kicker="Portals" title="Pick your side of the" accent="prescription." />
        <div data-stagger className="mt-14 grid gap-4 md:grid-cols-3">
          {PORTALS.map(({ id, Icon, t, d, tone, ink }) => (
            <button
              key={id}
              type="button"
              data-reveal="item"
              data-tilt="9"
              onClick={() => onChooseRole(id, true)}
              aria-label={`Get started as ${t}`}
              className={`group relative overflow-hidden text-left rounded-[32px] ${tone} p-7 min-h-[260px] flex flex-col`}
            >
              <span className={`w-12 h-12 rounded-2xl bg-white/80 dark:bg-white/10 ${ink} flex items-center justify-center`}>
                <Icon size={21} />
              </span>
              <span className="mt-auto pt-12 font-serif text-[2.2rem] leading-none text-foreground">{t}</span>
              <span className="mt-2 text-sm text-foreground/60 max-w-xs">{d}</span>
              <span className="absolute top-6 right-6 w-10 h-10 rounded-full bg-ink text-accent flex items-center justify-center transition-transform duration-500 group-hover:rotate-45">
                <ArrowUpRight size={18} />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export default LandingSections;
