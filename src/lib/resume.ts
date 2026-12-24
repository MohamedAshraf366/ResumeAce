import { jsPDF } from "jspdf";

export type ResumeLink = {
  label: string;
  url: string;
};

export type ResumeExperience = {
  company: string;
  role: string;
  /** Legacy free-form period, kept for backwards compat. */
  period?: string;
  startDate?: string; // e.g. "Jan 2022"
  endDate?: string; // e.g. "Mar 2024"
  current?: boolean;
  bullets: string[];
};

export type ResumeEducation = {
  school: string;
  degree: string;
  period?: string;
  startDate?: string;
  endDate?: string;
};

export type ResumeContent = {
  fullName?: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  summary?: string;
  links?: ResumeLink[];
  experience?: ResumeExperience[];
  education?: ResumeEducation[];
  skills?: string[];
};

export function emptyContent(): ResumeContent {
  return {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    summary: "",
    links: [],
    experience: [],
    education: [],
    skills: [],
  };
}

export function formatPeriod(e: { startDate?: string; endDate?: string; current?: boolean; period?: string }): string {
  if (e.startDate || e.endDate || e.current) {
    const end = e.current ? "Present" : (e.endDate?.trim() || "");
    return [e.startDate?.trim(), end].filter(Boolean).join(" — ");
  }
  return e.period?.trim() ?? "";
}

export function computeResumeScore(c: ResumeContent): number {
  let s = 0;
  if (c.fullName?.trim()) s += 10;
  if (c.headline?.trim()) s += 8;
  if (c.email?.trim()) s += 6;
  if (c.phone?.trim()) s += 4;
  if (c.location?.trim()) s += 2;
  if ((c.summary?.trim().length ?? 0) > 60) s += 15;
  const exp = c.experience ?? [];
  s += Math.min(30, exp.length * 10);
  const bulletCount = exp.reduce((n, e) => n + (e.bullets?.filter((b) => b.trim()).length ?? 0), 0);
  s += Math.min(15, bulletCount * 2);
  s += Math.min(5, (c.education?.length ?? 0) * 3);
  s += Math.min(5, (c.skills?.length ?? 0));
  return Math.min(100, s);
}

/* ------------------------------- ATS score ------------------------------ */

const STRONG_VERBS = [
  "led", "built", "shipped", "launched", "designed", "created", "developed",
  "improved", "increased", "reduced", "delivered", "drove", "managed",
  "owned", "scaled", "automated", "architected", "implemented", "optimized",
  "spearheaded", "mentored", "founded", "achieved", "generated", "grew",
  "negotiated", "produced", "streamlined", "authored", "engineered",
];

export type AtsCheck = { id: string; label: string; passed: boolean; weight: number; tip?: string };

export function computeAtsChecks(c: ResumeContent, targetRole = ""): AtsCheck[] {
  const exp = c.experience ?? [];
  const bullets = exp.flatMap((e) => (e.bullets ?? []).filter((b) => b.trim()));
  const bulletsHaveNumbers = bullets.length > 0 && bullets.filter((b) => /\d/.test(b)).length / bullets.length >= 0.5;
  const bulletsStartStrong = bullets.length > 0 &&
    bullets.filter((b) => STRONG_VERBS.includes(b.trim().split(/\s+/)[0]?.toLowerCase() ?? "")).length / bullets.length >= 0.6;
  const roleTerms = targetRole.toLowerCase().split(/[\s,/-]+/).filter((w) => w.length > 3);
  const haystack = [
    c.summary ?? "",
    (c.skills ?? []).join(" "),
    bullets.join(" "),
    exp.map((e) => `${e.role} ${e.company}`).join(" "),
  ].join(" ").toLowerCase();
  const roleMatch = roleTerms.length === 0 || roleTerms.some((t) => haystack.includes(t));

  return [
    { id: "name", label: "Full name present", passed: !!c.fullName?.trim(), weight: 8 },
    { id: "contact", label: "Email + phone provided", passed: !!c.email?.trim() && !!c.phone?.trim(), weight: 10, tip: "Recruiters filter by contact fields." },
    { id: "headline", label: "Professional headline set", passed: !!c.headline?.trim(), weight: 6 },
    { id: "summary", label: "Summary of 60+ characters", passed: (c.summary?.trim().length ?? 0) >= 60, weight: 10, tip: "Write 2–3 lines about your focus and impact." },
    { id: "experience", label: "At least 1 experience entry", passed: exp.length >= 1, weight: 10 },
    { id: "dates", label: "All roles have dates", passed: exp.length > 0 && exp.every((e) => !!formatPeriod(e)), weight: 8, tip: "ATS parsers require dates on every role." },
    { id: "bullets", label: "3+ bullet points total", passed: bullets.length >= 3, weight: 10 },
    { id: "verbs", label: "Bullets start with strong verbs", passed: bulletsStartStrong, weight: 10, tip: "Start with Led, Built, Shipped, Delivered…" },
    { id: "numbers", label: "Most bullets are quantified", passed: bulletsHaveNumbers, weight: 12, tip: "Add %, $, users, or time saved to bullets." },
    { id: "skills", label: "Skills section (5+ items)", passed: (c.skills?.length ?? 0) >= 5, weight: 8, tip: "Skills give ATS an easy keyword hit." },
    { id: "education", label: "Education added", passed: (c.education?.length ?? 0) >= 1, weight: 4 },
    { id: "keywords", label: "Contains target-role keywords", passed: roleMatch, weight: 4, tip: "Mirror wording from the job description." },
  ];
}

export function computeAtsScore(c: ResumeContent, targetRole = ""): number {
  const checks = computeAtsChecks(c, targetRole);
  const total = checks.reduce((s, k) => s + k.weight, 0);
  const got = checks.reduce((s, k) => s + (k.passed ? k.weight : 0), 0);
  return Math.round((got / total) * 100);
}

/* --------------------------------- PDF ---------------------------------- */

export type PdfTemplate = "classic" | "modern" | "compact";

export const PDF_TEMPLATES: { id: PdfTemplate; name: string; description: string }[] = [
  { id: "classic", name: "Classic", description: "Timeless serif-feel header with a blue accent." },
  { id: "modern", name: "Modern", description: "Bold uppercase name with an emerald accent bar." },
  { id: "compact", name: "Compact", description: "Tighter spacing to fit more on one page." },
];

export function downloadResumePdf(title: string, c: ResumeContent, template: PdfTemplate = "classic") {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const isCompact = template === "compact";
  const margin = isCompact ? 44 : 56;
  const maxW = pageW - margin * 2;
  let y = margin;

  const INK: [number, number, number] = [23, 23, 27];
  const MUTED: [number, number, number] = [110, 110, 118];
  const ACCENT: [number, number, number] =
    template === "modern" ? [4, 120, 87] : template === "compact" ? [39, 39, 42] : [37, 99, 235];
  const lh = isCompact ? 11 : 13;


  const ensure = (h: number) => {
    if (y + h > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  type LineOpts = {
    size?: number;
    bold?: boolean;
    gap?: number;
    color?: [number, number, number];
    x?: number;
    width?: number;
    linkUrl?: string;
  };
  const line = (text: string, opts: LineOpts = {}) => {
    const size = opts.size ?? 10.5;
    const x = opts.x ?? margin;
    const width = opts.width ?? maxW;
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? INK));
    const parts = doc.splitTextToSize(text, width) as string[];
    for (const p of parts) {
      ensure(size + 3);
      if (opts.linkUrl) {
        doc.textWithLink(p, x, y, { url: opts.linkUrl });
      } else {
        doc.text(p, x, y);
      }
      y += size + 3;
    }
    if (opts.gap) y += opts.gap;
  };
  const sectionTitle = (t: string) => {
    y += 10;
    ensure(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...ACCENT);
    doc.text(t.toUpperCase(), margin, y);
    y += 6;
    doc.setDrawColor(220, 224, 232);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageW - margin, y);
    y += 10;
  };

  // Header
  const name = c.fullName?.trim() || title || "Resume";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(template === "modern" ? 26 : isCompact ? 20 : 24);
  doc.setTextColor(...INK);
  const headerName = template === "modern" ? name.toUpperCase() : name;
  doc.text(headerName, margin, y);
  y += template === "modern" ? 28 : isCompact ? 22 : 26;
  if (template === "modern") {
    doc.setDrawColor(...ACCENT);
    doc.setLineWidth(2);
    doc.line(margin, y - 8, margin + 44, y - 8);
  }
  if (c.headline?.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(isCompact ? 10.5 : 12);
    doc.setTextColor(...ACCENT);
    doc.text(c.headline.trim(), margin, y);
    y += isCompact ? 13 : 16;
  }

  // Contact row (single line, comma-separated for clean ATS parse)
  const contactBits = [c.email, c.phone, c.location].map((x) => x?.trim()).filter(Boolean) as string[];
  if (contactBits.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...MUTED);
    doc.text(contactBits.join("  ·  "), margin, y);
    y += lh;
  }


  // Links row (clickable)
  const links = (c.links ?? []).filter((l) => /^(https?:|mailto:)/i.test(l.url?.trim() ?? ""));
  if (links.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    let x = margin;
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const label = (l.label?.trim() || l.url).replace(/^https?:\/\//, "");
      const text = i === 0 ? label : `  ·  ${label}`;
      const w = doc.getTextWidth(text);
      if (x + w > pageW - margin) {
        y += 13;
        x = margin;
      }
      doc.setTextColor(...ACCENT);
      doc.textWithLink(text, x, y, { url: l.url });
      x += w;
    }
    y += 13;
  }

  y += 4;

  if (c.summary?.trim()) {
    sectionTitle("Summary");
    line(c.summary.trim(), { size: 10.5 });
  }

  if ((c.experience?.length ?? 0) > 0) {
    sectionTitle("Experience");
    for (const e of c.experience!) {
      const head = [e.role, e.company].filter(Boolean).join(" — ");
      const period = formatPeriod(e);
      if (head || period) {
        ensure(14);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(...INK);
        if (head) doc.text(head, margin, y);
        if (period) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9.5);
          doc.setTextColor(...MUTED);
          const pw = doc.getTextWidth(period);
          doc.text(period, pageW - margin - pw, y);
        }
        y += 14;
      }
      for (const b of (e.bullets ?? []).filter((x) => x.trim())) {
        const text = b.trim();
        // Bullet with hanging indent
        ensure(13);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10.5);
        doc.setTextColor(...INK);
        doc.text("•", margin, y);
        const parts = doc.splitTextToSize(text, maxW - 14) as string[];
        for (let i = 0; i < parts.length; i++) {
          if (i > 0) ensure(13);
          doc.text(parts[i], margin + 12, y);
          y += 13;
        }
      }
      y += 6;
    }
  }

  if ((c.education?.length ?? 0) > 0) {
    sectionTitle("Education");
    for (const e of c.education!) {
      const head = [e.degree, e.school].filter(Boolean).join(" — ");
      const period = formatPeriod(e);
      if (head || period) {
        ensure(14);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...INK);
        if (head) doc.text(head, margin, y);
        if (period) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9.5);
          doc.setTextColor(...MUTED);
          const pw = doc.getTextWidth(period);
          doc.text(period, pageW - margin - pw, y);
        }
        y += 14;
      }
    }
  }

  if ((c.skills?.length ?? 0) > 0) {
    sectionTitle("Skills");
    line(c.skills!.join(" · "), { size: 10.5 });
  }

  const safe = (name || "resume").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`${safe || "resume"}.pdf`);
}
