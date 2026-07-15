import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Sparkles,
  FileDown,
  Layers,
  Moon,
  ShieldCheck,
  Wand2,
  ArrowRight,
  Check,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased">
      <Nav />
      <main>
        <Hero />
        <Logos />
        <Features />
        <HowItWorks />
        <Testimonial />
        <Pricing />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}

/* --------------------------------- Nav --------------------------------- */

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#top" className="flex items-center gap-2">
          <Logo />
          <span className="font-serif text-lg font-semibold tracking-tight">
            ResumeAce
          </span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#pricing" className="hover:text-foreground">Pricing</a>
          <a href="#faq" className="hover:text-foreground">FAQ</a>
        </nav>
        <div className="flex items-center gap-3">
          <Link
            to="/auth"
            className="hidden text-sm font-medium text-muted-foreground hover:text-foreground sm:inline"
          >
            Sign in
          </Link>
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:opacity-90"
          >
            Start free <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-foreground text-background">
      <Sparkles className="h-4 w-4" />
    </span>
  );
}

/* --------------------------------- Hero -------------------------------- */

function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl gap-16 px-6 py-24 md:grid-cols-[1.1fr_0.9fr] md:py-32">
        <div className="flex flex-col justify-center">
          <span className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            New — AI bullet rewrite, tuned for ATS
          </span>
          <h1 className="font-serif text-5xl leading-[1.05] tracking-tight md:text-6xl">
            Resumes that read like <em className="text-brand not-italic">you got hired</em> to write them.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            ResumeAce turns a rough job history into a sharp, ATS-optimized
            resume in minutes. Add your links, rewrite bullets with AI, and
            export a PDF a hiring manager will actually read.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition hover:opacity-90"
            >
              Build my resume <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how"
              className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-3 text-sm font-medium text-foreground transition hover:bg-secondary"
            >
              See how it works
            </a>
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            Free plan · Up to 4 resumes · No credit card required
          </p>
        </div>

        <ResumePreview />
      </div>
    </section>
  );
}

function ResumePreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-3xl bg-brand/20 blur-2xl" />
      <div className="rotate-1 rounded-2xl border border-border bg-card p-8 shadow-xl">
        <div className="flex items-baseline justify-between border-b border-border pb-4">
          <div>
            <h3 className="font-serif text-2xl font-semibold">Amelia Osei</h3>
            <p className="text-sm text-muted-foreground">
              Senior Product Designer · Lagos
            </p>
          </div>
          <span className="rounded-full bg-secondary px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            v3 · tailored
          </span>
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed">
          <div>
            <p className="mb-1 font-serif text-xs uppercase tracking-widest text-muted-foreground">
              Experience
            </p>
            <p className="font-medium">Lead Designer · Northwind</p>
            <ul className="mt-2 space-y-1.5 text-muted-foreground">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
                Shipped onboarding redesign that lifted activation by 41% in one quarter.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand" />
                Built a 12-component design system adopted across 4 product teams.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-dashed border-brand/60 bg-brand/5 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Wand2 className="h-3.5 w-3.5 text-brand" />
              AI suggestion
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Replace <em>"worked on the design system"</em> with a metric-led
              bullet →
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- Logos -------------------------------- */

function Logos() {
  const names = ["Northwind", "Halcyon", "Fieldnotes", "Basecase", "Verano", "Orbita"];
  return (
    <section className="border-y border-border/60 bg-secondary/40">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-center font-serif text-xs uppercase tracking-[0.2em] text-muted-foreground">
          Drafted by people now working at
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 font-serif text-lg text-muted-foreground/80">
          {names.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- Features ------------------------------ */

function Features() {
  const items = [
    {
      icon: Wand2,
      title: "AI bullet rewrite",
      body: "Turn vague duties into sharp, metric-led bullets. Keep the ones you like, regenerate the rest.",
    },
    {
      icon: Layers,
      title: "Multiple resumes",
      body: "One profile, many tailored versions. Duplicate, tweak, and apply — without losing the original.",
    },
    {
      icon: FileDown,
      title: "One-click PDF export",
      body: "Clean, ATS-friendly layouts. Export a hiring-ready PDF in a single click, every time.",
    },
    {
      icon: Moon,
      title: "Dark mode drafting",
      body: "A calm, distraction-free editor for late-night applications. Your eyes will thank you.",
    },
    {
      icon: ShieldCheck,
      title: "Your data, your rules",
      body: "Private by default. Delete a resume or your account in one click — we mean it.",
    },
    {
      icon: Sparkles,
      title: "Tailored to the role",
      body: "Paste a job description, ResumeAce highlights which bullets to sharpen for that role.",
    },
  ];

  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-24">
      <div className="max-w-2xl">
        <p className="font-serif text-sm uppercase tracking-[0.2em] text-brand">
          Features
        </p>
        <h2 className="mt-3 font-serif text-4xl tracking-tight md:text-5xl">
          Everything you need to send an application tonight.
        </h2>
      </div>
      <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {items.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="group rounded-2xl border border-border bg-card p-6 transition hover:border-foreground/40"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-foreground group-hover:bg-brand group-hover:text-brand-foreground">
              <Icon className="h-5 w-5" />
            </span>
            <h3 className="mt-5 font-serif text-xl">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ----------------------------- How it works ---------------------------- */

function HowItWorks() {
  const steps = [
    {
      k: "01",
      title: "Drop in your history",
      body: "Paste an old resume or LinkedIn URL. We parse it into clean, editable sections.",
    },
    {
      k: "02",
      title: "Rewrite with AI",
      body: "One click per bullet. Keep, regenerate, or edit. You stay in the driver's seat.",
    },
    {
      k: "03",
      title: "Export & apply",
      body: "Pick a template, hit export, and send. Your resume is on the recruiter's desk in minutes.",
    },
  ];
  return (
    <section id="how" className="border-y border-border/60 bg-secondary/40">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-2xl">
          <p className="font-serif text-sm uppercase tracking-[0.2em] text-brand">
            How it works
          </p>
          <h2 className="mt-3 font-serif text-4xl tracking-tight md:text-5xl">
            From blank page to sent application, in three steps.
          </h2>
        </div>
        <ol className="mt-14 grid gap-8 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.k} className="relative">
              <div className="font-serif text-6xl leading-none text-brand/40">
                {s.k}
              </div>
              <h3 className="mt-3 font-serif text-2xl">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ----------------------------- Testimonial ----------------------------- */

function Testimonial() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-24 text-center">
      <p className="font-serif text-3xl leading-snug tracking-tight md:text-4xl">
        “I'd been rewriting the same resume for a month. ResumeAce got me a
        version I was proud to send in <em className="text-brand">under an hour</em>.
        Two callbacks the next week.”
      </p>
      <div className="mt-8 flex items-center justify-center gap-3 text-sm text-muted-foreground">
        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-brand to-success" />
        <span>Priya R. — Product Manager, now at Basecase</span>
      </div>
    </section>
  );
}

/* -------------------------------- Pricing ------------------------------ */

function Pricing() {
  const tiers = [
    {
      name: "Free",
      price: "$0",
      note: "Build your next application",
      features: [
        "Up to 4 active resumes",
        "ATS score & optimization tips",
        "AI bullet rewrite (3 / day)",
        "PDF export with clickable links",
      ],
      cta: "Start free",
      highlight: false,
    },
    {
      name: "Pro",
      price: "$9",
      note: "per month, cancel anytime",
      features: [
        "Unlimited resumes & versions",
        "All templates + dark mode",
        "Unlimited AI rewrites",
        "Job-description tailoring",
        "Priority support",
      ],
      cta: "Go Pro",
      highlight: true,
    },
  ];

  return (
    <section id="pricing" className="mx-auto max-w-6xl px-6 py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-serif text-sm uppercase tracking-[0.2em] text-brand">
          Pricing
        </p>
        <h2 className="mt-3 font-serif text-4xl tracking-tight md:text-5xl">
          Simple pricing. Serious upgrade.
        </h2>
      </div>

      <div className="mx-auto mt-14 grid max-w-4xl gap-6 md:grid-cols-2">
        {tiers.map((t) => (
          <div
            key={t.name}
            className={
              "rounded-2xl border p-8 " +
              (t.highlight
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card")
            }
          >
            <div className="flex items-baseline justify-between">
              <h3 className="font-serif text-2xl">{t.name}</h3>
              {t.highlight && (
                <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-foreground">
                  Popular
                </span>
              )}
            </div>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="font-serif text-5xl">{t.price}</span>
              <span
                className={
                  "text-sm " +
                  (t.highlight ? "text-background/70" : "text-muted-foreground")
                }
              >
                / month
              </span>
            </div>
            <p
              className={
                "mt-1 text-sm " +
                (t.highlight ? "text-background/70" : "text-muted-foreground")
              }
            >
              {t.note}
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {t.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check
                    className={
                      "mt-0.5 h-4 w-4 shrink-0 " +
                      (t.highlight ? "text-brand" : "text-success")
                    }
                  />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/auth"
              className={
                "mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-medium transition " +
                (t.highlight
                  ? "bg-brand text-foreground hover:opacity-90"
                  : "bg-foreground text-background hover:opacity-90")
              }
            >
              {t.cta}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------- FAQ -------------------------------- */

function FAQ() {
  const qs = [
    {
      q: "Is ResumeAce just another AI resume writer?",
      a: "No. ResumeAce is an editor that happens to have great AI. You keep control of every bullet — the AI suggests, you decide.",
    },
    {
      q: "Will my resume pass ATS filters?",
      a: "Yes. Our default templates use clean, single-column structures that parse cleanly in every major applicant tracking system.",
    },
    {
      q: "Can I keep multiple versions for different roles?",
      a: "That's the whole point. Duplicate a resume, tailor a few bullets, and export a version for each application.",
    },
    {
      q: "Where is my data stored?",
      a: "Encrypted at rest on Supabase. You can delete any resume or your entire account with one click.",
    },
  ];
  return (
    <section id="faq" className="mx-auto max-w-3xl px-6 py-24">
      <div className="text-center">
        <p className="font-serif text-sm uppercase tracking-[0.2em] text-brand">
          FAQ
        </p>
        <h2 className="mt-3 font-serif text-4xl tracking-tight md:text-5xl">
          Questions, answered.
        </h2>
      </div>
      <div className="mt-12 divide-y divide-border border-y border-border">
        {qs.map((item) => (
          <details key={item.q} className="group py-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left">
              <span className="font-serif text-lg">{item.q}</span>
              <span className="text-2xl font-light text-muted-foreground transition group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------- CTA -------------------------------- */

function CTA() {
  return (
    <section id="start" className="mx-auto max-w-6xl px-6 pb-24">
      <div className="overflow-hidden rounded-3xl border border-border bg-foreground p-12 text-background md:p-16">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <h2 className="font-serif text-4xl tracking-tight md:text-5xl">
              Your next role is a <em className="text-brand">good draft</em> away.
            </h2>
            <p className="mt-4 max-w-lg text-background/70">
              Start free. Build your resume in the next 15 minutes. Send it before dinner.
            </p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-medium text-foreground transition hover:opacity-90"
            >
              Build my resume <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-xs text-background/60">
              No credit card required
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- Footer ------------------------------- */

function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted-foreground md:flex-row">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="font-serif text-base font-semibold text-foreground">
            ResumeAce
          </span>
        </div>
        <p>© {new Date().getFullYear()} ResumeAce. Built for the next application.</p>
      </div>
    </footer>
  );
}
