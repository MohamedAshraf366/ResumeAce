import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  computeAtsChecks,
  computeAtsScore,
  computeResumeScore,
  downloadResumePdf,
  emptyContent,
  formatPeriod,
  PDF_TEMPLATES,
  type PdfTemplate,
  type ResumeContent,
  type ResumeExperience,
  type ResumeLink,
} from "@/lib/resume";
import { generateOutline, improveSummary, rewriteBullets } from "@/lib/ai.functions";
import type { Database } from "@/integrations/supabase/types";


type Status = Database["public"]["Enums"]["resume_status"];
const STATUSES: Status[] = ["draft", "tailored", "sent", "archived"];

type RewriteFn = (opts: { data: { bullets: string; role?: string; tone?: "impact" | "concise" | "leadership" | "ats" } }) => Promise<{ bullets: string[] }>;

export const Route = createFileRoute("/_authenticated/dashboard/resumes_/$id")({
  component: EditorPage,
});

const LINK_PRESETS = [
  { label: "LinkedIn", placeholder: "https://linkedin.com/in/…" },
  { label: "GitHub", placeholder: "https://github.com/…" },
  { label: "Portfolio", placeholder: "https://…" },
  { label: "Facebook", placeholder: "https://facebook.com/…" },
  { label: "Twitter / X", placeholder: "https://x.com/…" },
  { label: "Google Scholar", placeholder: "https://scholar.google.com/…" },
];

function EditorPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const rewrite = useServerFn(rewriteBullets);
  const summarize = useServerFn(improveSummary);

  const query = useQuery({
    queryKey: ["resume", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("resumes").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Not found");
      return data;
    },
  });

  const [title, setTitle] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [status, setStatus] = useState<Status>("draft");
  const [content, setContent] = useState<ResumeContent>(emptyContent());
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [dirty, setDirty] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    if (!query.data || hydrated.current) return;
    hydrated.current = true;
    setTitle(query.data.title);
    setTargetRole(query.data.target_role ?? "");
    setStatus(query.data.status);
    const c = (query.data.content as ResumeContent | null) ?? {};
    setContent({ ...emptyContent(), ...c });
    setSavedAt(new Date(query.data.updated_at));
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("resumes")
        .update({
          title: title.trim() || "Untitled resume",
          target_role: targetRole.trim() || null,
          status,
          content: content as never,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setSavedAt(new Date());
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["resumes"] });
      qc.invalidateQueries({ queryKey: ["resume-stats"] });
      qc.invalidateQueries({ queryKey: ["portfolio-value"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  useEffect(() => {
    if (!hydrated.current || !dirty) return;
    const t = setTimeout(() => saveMut.mutate(), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, targetRole, status, content, dirty]);

  const markDirty = () => setDirty(true);
  const patch = (u: Partial<ResumeContent>) => {
    setContent((c) => ({ ...c, ...u }));
    markDirty();
  };

  const score = useMemo(() => computeResumeScore(content), [content]);
  const atsScore = useMemo(() => computeAtsScore(content, targetRole), [content, targetRole]);
  const atsChecks = useMemo(() => computeAtsChecks(content, targetRole), [content, targetRole]);

  const [summarizing, setSummarizing] = useState(false);
  const handleImproveSummary = async () => {
    setSummarizing(true);
    try {
      const highlights = (content.experience ?? [])
        .flatMap((e) => (e.bullets ?? []).filter((b) => b.trim()))
        .slice(0, 12)
        .join("\n");
      const res = await summarize({
        data: {
          current: content.summary ?? "",
          role: targetRole,
          skills: (content.skills ?? []).join(", "),
          highlights,
        },
      });
      if (res?.summary) {
        patch({ summary: res.summary });
        toast.success("Summary improved with AI");
      } else {
        toast.error("No summary returned");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI summary failed");
    } finally {
      setSummarizing(false);
    }
  };

  if (query.isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (query.error) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <p className="text-muted-foreground mb-4">Couldn't load this resume.</p>
        <Button asChild variant="outline">
          <Link to="/dashboard/resumes">Back to resumes</Link>
        </Button>
      </div>
    );
  }

  const savedLabel = saveMut.isPending
    ? "Saving…"
    : dirty
      ? "Unsaved changes"
      : savedAt
        ? `Saved ${savedAt.toLocaleTimeString()}`
        : "";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/dashboard/resumes" })}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="font-serif text-2xl truncate">{title || "Untitled resume"}</h1>
            <p className="text-xs text-muted-foreground">{savedLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm text-muted-foreground hidden sm:block">
            ATS <span className="font-semibold text-foreground">{atsScore}</span>/100 · Score{" "}
            <span className="font-semibold text-foreground">{score}</span>/100
          </div>
          <OutlineDialog
            targetRole={targetRole}
            onApply={(outline) => {
              setContent((c) => ({
                ...c,
                summary: outline.summary || c.summary,
                skills: outline.skills.length ? Array.from(new Set([...(c.skills ?? []), ...outline.skills])) : c.skills,
                experience: outline.experience.length
                  ? [
                      ...outline.experience.map((e) => ({
                        role: e.role,
                        company: e.company,
                        startDate: "",
                        endDate: "",
                        current: false,
                        bullets: e.bullets,
                      })),
                      ...(c.experience ?? []),
                    ]
                  : c.experience,
              }));
              markDirty();
            }}
          />
          <PreviewExportDialog title={title} content={content} />
          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            <Save className="mr-2 h-4 w-4" /> Save
          </Button>
        </div>
      </div>


      <AtsPanel score={atsScore} checks={atsChecks} />

      <Card>
        <CardHeader><CardTitle className="text-base">Meta</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); markDirty(); }} />
          </div>
          <div className="space-y-2">
            <Label>Target role</Label>
            <Input
              value={targetRole}
              onChange={(e) => { setTargetRole(e.target.value); markDirty(); }}
              placeholder="e.g. Senior Frontend Engineer"
            />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => { setStatus(v as Status); markDirty(); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Personal</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Full name</Label>
            <Input value={content.fullName ?? ""} onChange={(e) => patch({ fullName: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Headline</Label>
            <Input value={content.headline ?? ""} onChange={(e) => patch({ headline: e.target.value })} placeholder="Senior Product Designer" />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={content.email ?? ""} onChange={(e) => patch({ email: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input value={content.phone ?? ""} onChange={(e) => patch({ phone: e.target.value })} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Location</Label>
            <Input value={content.location ?? ""} onChange={(e) => patch({ location: e.target.value })} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <div className="flex items-center justify-between">
              <Label>Summary</Label>
              <Button variant="outline" size="sm" onClick={handleImproveSummary} disabled={summarizing}>
                {summarizing ? <Sparkles className="h-4 w-4 mr-1 animate-pulse" /> : <Wand2 className="h-4 w-4 mr-1" />}
                {summarizing ? "Writing…" : "AI improve"}
              </Button>
            </div>
            <Textarea rows={4} value={content.summary ?? ""} onChange={(e) => patch({ summary: e.target.value })} placeholder="2–3 lines about your focus and impact." />
          </div>
        </CardContent>
      </Card>

      <LinksSection
        items={content.links ?? []}
        onChange={(links) => patch({ links })}
      />

      <ExperienceSection
        items={content.experience ?? []}
        onChange={(experience) => patch({ experience })}
        targetRole={targetRole}
        rewrite={rewrite}
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Education</CardTitle>
          <Button
            variant="outline" size="sm"
            onClick={() => patch({ education: [...(content.education ?? []), { school: "", degree: "", startDate: "", endDate: "" }] })}
          >
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {(content.education ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No education added yet.</p>
          )}
          {(content.education ?? []).map((ed, idx) => (
            <div key={idx} className="grid gap-3 md:grid-cols-4 items-end border rounded-md p-3">
              <div className="space-y-1 md:col-span-2">
                <Label className="text-xs">School</Label>
                <Input value={ed.school} onChange={(e) => {
                  const next = [...(content.education ?? [])];
                  next[idx] = { ...next[idx], school: e.target.value };
                  patch({ education: next });
                }} />
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label className="text-xs">Degree</Label>
                <Input value={ed.degree} onChange={(e) => {
                  const next = [...(content.education ?? [])];
                  next[idx] = { ...next[idx], degree: e.target.value };
                  patch({ education: next });
                }} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Start</Label>
                <Input placeholder="Sep 2018" value={ed.startDate ?? ""} onChange={(e) => {
                  const next = [...(content.education ?? [])];
                  next[idx] = { ...next[idx], startDate: e.target.value };
                  patch({ education: next });
                }} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End</Label>
                <Input placeholder="Jun 2022" value={ed.endDate ?? ""} onChange={(e) => {
                  const next = [...(content.education ?? [])];
                  next[idx] = { ...next[idx], endDate: e.target.value };
                  patch({ education: next });
                }} />
              </div>
              <div className="md:col-span-2 flex justify-end">
                <Button variant="ghost" size="icon" onClick={() => {
                  const next = [...(content.education ?? [])];
                  next.splice(idx, 1);
                  patch({ education: next });
                }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Skills</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            rows={2}
            value={(content.skills ?? []).join(", ")}
            onChange={(e) => patch({ skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
            placeholder="Comma separated — e.g. React, TypeScript, Figma"
          />
        </CardContent>
      </Card>
    </div>
  );
}

/* --------------------------------- ATS ---------------------------------- */

function AtsPanel({ score, checks }: { score: number; checks: ReturnType<typeof computeAtsChecks> }) {
  const failed = checks.filter((c) => !c.passed);
  const tone =
    score >= 90 ? "text-emerald-600" : score >= 70 ? "text-amber-600" : "text-rose-600";
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base">ATS readiness</CardTitle>
        <div className={`text-sm font-medium ${tone}`}>{score}/100</div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={score} />
        <div className="grid gap-2 md:grid-cols-2">
          {checks.map((c) => (
            <div key={c.id} className="flex items-start gap-2 text-sm">
              {c.passed ? (
                <Check className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <X className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
              )}
              <div className={c.passed ? "text-muted-foreground" : ""}>
                <div>{c.label}</div>
                {!c.passed && c.tip && (
                  <div className="text-xs text-muted-foreground">{c.tip}</div>
                )}
              </div>
            </div>
          ))}
        </div>
        {failed.length === 0 && (
          <p className="text-sm text-emerald-600 flex items-center gap-1">
            <Sparkles className="h-4 w-4" /> Nice — 100% ATS-ready.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* -------------------------------- Links --------------------------------- */

function LinksSection({ items, onChange }: { items: ResumeLink[]; onChange: (v: ResumeLink[]) => void }) {
  const add = (label = "") => onChange([...items, { label, url: "" }]);
  const update = (i: number, patch: Partial<ResumeLink>) => {
    const next = [...items];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };
  const remove = (i: number) => {
    const next = [...items];
    next.splice(i, 1);
    onChange(next);
  };
  const usedLabels = new Set(items.map((l) => l.label.toLowerCase()));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Links</CardTitle>
        <Button variant="outline" size="sm" onClick={() => add()}>
          <Plus className="h-4 w-4 mr-1" /> Add link
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {LINK_PRESETS.filter((p) => !usedLabels.has(p.label.toLowerCase())).map((p) => (
            <Button key={p.label} type="button" variant="secondary" size="sm" onClick={() => add(p.label)}>
              <Plus className="h-3 w-3 mr-1" /> {p.label}
            </Button>
          ))}
        </div>
        {items.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Add LinkedIn, GitHub, portfolio, and other profiles. They'll appear as clickable links in your PDF.
          </p>
        )}
        {items.map((l, i) => {
          const preset = LINK_PRESETS.find((p) => p.label.toLowerCase() === l.label.toLowerCase());
          return (
            <div key={i} className="grid gap-2 md:grid-cols-[180px_1fr_auto] items-end">
              <div className="space-y-1">
                <Label className="text-xs">Label</Label>
                <Input value={l.label} onChange={(e) => update(i, { label: e.target.value })} placeholder="LinkedIn" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">URL</Label>
                <Input
                  value={l.url}
                  onChange={(e) => update(i, { url: e.target.value })}
                  placeholder={preset?.placeholder ?? "https://…"}
                  type="url"
                />
              </div>
              <Button variant="ghost" size="icon" onClick={() => remove(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

/* ------------------------------ Experience ------------------------------ */

function ExperienceSection({
  items, onChange, targetRole, rewrite,
}: {
  items: ResumeExperience[];
  onChange: (v: ResumeExperience[]) => void;
  targetRole: string;
  rewrite: RewriteFn;
}) {
  const add = () => onChange([...items, { company: "", role: "", startDate: "", endDate: "", current: false, bullets: [""] }]);
  const update = (i: number, patch: Partial<ResumeExperience>) => {
    const next = [...items];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };
  const remove = (i: number) => {
    const next = [...items];
    next.splice(i, 1);
    onChange(next);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Experience</CardTitle>
        <Button variant="outline" size="sm" onClick={add}>
          <Plus className="h-4 w-4 mr-1" /> Add role
        </Button>
      </CardHeader>
      <CardContent className="space-y-6">
        {items.length === 0 && <p className="text-sm text-muted-foreground">No experience added yet.</p>}
        {items.map((exp, i) => (
          <ExperienceItem
            key={i}
            value={exp}
            onChange={(v) => update(i, v)}
            onRemove={() => remove(i)}
            targetRole={targetRole}
            rewrite={rewrite}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function ExperienceItem({
  value, onChange, onRemove, targetRole, rewrite,
}: {
  value: ResumeExperience;
  onChange: (v: Partial<ResumeExperience>) => void;
  onRemove: () => void;
  targetRole: string;
  rewrite: RewriteFn;
}) {
  const [rewriting, setRewriting] = useState<"impact" | "ats" | null>(null);
  const setBullet = (i: number, text: string) => {
    const next = [...value.bullets];
    next[i] = text;
    onChange({ bullets: next });
  };
  const addBullet = () => onChange({ bullets: [...value.bullets, ""] });
  const removeBullet = (i: number) => {
    const next = [...value.bullets];
    next.splice(i, 1);
    onChange({ bullets: next });
  };

  const handleRewrite = async (tone: "impact" | "ats") => {
    const src = value.bullets.filter((b) => b.trim()).join("\n");
    if (!src) { toast.error("Add at least one bullet first."); return; }
    setRewriting(tone);
    try {
      const result = await rewrite({ data: { bullets: src, role: targetRole, tone } });
      if (result?.bullets?.length) {
        onChange({ bullets: result.bullets });
        toast.success(tone === "ats" ? "Bullets optimized for ATS" : "Bullets rewritten with AI");
      } else {
        toast.error("No suggestions returned");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI rewrite failed");
    } finally {
      setRewriting(null);
    }
  };

  return (
    <div className="border rounded-md p-4 space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs">Role</Label>
          <Input value={value.role} onChange={(e) => onChange({ role: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Company</Label>
          <Input value={value.company} onChange={(e) => onChange({ company: e.target.value })} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto] items-end">
        <div className="space-y-1">
          <Label className="text-xs">Start</Label>
          <Input placeholder="Jan 2022" value={value.startDate ?? ""} onChange={(e) => onChange({ startDate: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">End</Label>
          <Input
            placeholder="Mar 2024"
            value={value.current ? "" : (value.endDate ?? "")}
            disabled={value.current}
            onChange={(e) => onChange({ endDate: e.target.value })}
          />
        </div>
        <label className="flex items-center gap-2 text-sm pb-2">
          <Checkbox
            checked={!!value.current}
            onCheckedChange={(v) => onChange({ current: !!v, endDate: v ? "" : value.endDate })}
          />
          Current
        </label>
        <Button variant="ghost" size="icon" onClick={onRemove} className="self-end">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Label className="text-xs">Bullets</Label>
          <div className="flex gap-2 flex-wrap">
            <Button variant="ghost" size="sm" onClick={addBullet}>
              <Plus className="h-4 w-4 mr-1" /> Bullet
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleRewrite("impact")} disabled={!!rewriting}>
              {rewriting === "impact" ? <Sparkles className="h-4 w-4 mr-1 animate-pulse" /> : <Wand2 className="h-4 w-4 mr-1" />}
              {rewriting === "impact" ? "Rewriting…" : "AI rewrite"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleRewrite("ats")} disabled={!!rewriting}>
              {rewriting === "ats" ? <Sparkles className="h-4 w-4 mr-1 animate-pulse" /> : <Sparkles className="h-4 w-4 mr-1" />}
              {rewriting === "ats" ? "Optimizing…" : "ATS boost"}
            </Button>
          </div>
        </div>
        {value.bullets.length === 0 && (
          <p className="text-xs text-muted-foreground">Add a bullet to describe impact.</p>
        )}
        {value.bullets.map((b, i) => (
          <div key={i} className="flex gap-2">
            <Textarea
              rows={2}
              value={b}
              onChange={(e) => setBullet(i, e.target.value)}
              placeholder="Shipped X that improved Y by Z%"
            />
            <Button variant="ghost" size="icon" onClick={() => removeBullet(i)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------- AI Outline Builder --------------------------- */

type OutlineResult = {
  summary: string;
  skills: string[];
  experience: { role: string; company: string; bullets: string[] }[];
};

function OutlineDialog({
  targetRole,
  onApply,
}: {
  targetRole: string;
  onApply: (o: OutlineResult) => void;
}) {
  const outline = useServerFn(generateOutline);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState(targetRole);
  const [years, setYears] = useState("");
  const [background, setBackground] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OutlineResult | null>(null);

  useEffect(() => { if (open) setRole(targetRole); }, [open, targetRole]);

  const run = async () => {
    if (!role.trim() || !background.trim()) {
      toast.error("Add a target role and a short background.");
      return;
    }
    setLoading(true);
    try {
      const res = await outline({ data: { role, background, yearsExperience: years } });
      setResult(res);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI outline failed");
    } finally {
      setLoading(false);
    }
  };

  const apply = () => {
    if (!result) return;
    onApply(result);
    toast.success("Outline added to your resume");
    setOpen(false);
    setResult(null);
    setBackground("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Sparkles className="mr-2 h-4 w-4" /> AI outline
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>AI outline builder</DialogTitle>
          <DialogDescription>
            Describe your background and target role. AI drafts a summary, skills, and experience bullets you can edit.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
            <div className="space-y-1">
              <Label className="text-xs">Target role</Label>
              <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Senior Frontend Engineer" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Years of experience</Label>
              <Input value={years} onChange={(e) => setYears(e.target.value)} placeholder="e.g. 5" />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Background</Label>
            <Textarea
              rows={6}
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              placeholder="Paste your current resume, LinkedIn, or a few sentences about the projects, tools, and impact you've had."
            />
          </div>
          {result && (
            <div className="rounded-md border p-3 max-h-64 overflow-auto space-y-3 text-sm">
              {result.summary && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">Summary</div>
                  <p>{result.summary}</p>
                </div>
              )}
              {result.skills.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">Skills</div>
                  <p>{result.skills.join(" · ")}</p>
                </div>
              )}
              {result.experience.map((e, i) => (
                <div key={i}>
                  <div className="text-xs font-medium text-muted-foreground mb-1">
                    {[e.role, e.company].filter(Boolean).join(" — ") || "Experience"}
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {e.bullets.map((b, j) => <li key={j}>{b}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="outline" onClick={run} disabled={loading}>
            {loading ? <Sparkles className="mr-2 h-4 w-4 animate-pulse" /> : <Wand2 className="mr-2 h-4 w-4" />}
            {loading ? "Generating…" : result ? "Regenerate" : "Generate"}
          </Button>
          <Button onClick={apply} disabled={!result}>
            <Check className="mr-2 h-4 w-4" /> Apply to resume
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------- PDF Preview + Templates ------------------------ */

function PreviewExportDialog({ title, content }: { title: string; content: ResumeContent }) {
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState<PdfTemplate>("classic");
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await Promise.resolve(downloadResumePdf(title, content, template));
      toast.success("PDF ready — check your downloads");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "PDF export failed");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!downloading) setOpen(v); }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Eye className="mr-2 h-4 w-4" /> Preview & export
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Preview & export</DialogTitle>
          <DialogDescription>Pick a template and preview before downloading the PDF.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-[220px_1fr]">
          <div className="space-y-2">
            {PDF_TEMPLATES.map((t) => {
              const active = t.id === template;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`w-full text-left rounded-md border p-3 transition ${active ? "border-primary ring-2 ring-primary/20" : "hover:bg-accent"}`}
                >
                  <div className="text-sm font-medium">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.description}</div>
                </button>
              );
            })}
          </div>
          <div className="relative rounded-md border bg-white text-zinc-900 p-6 max-h-[60vh] overflow-auto">
            <ResumePreview content={content} title={title} template={template} />
            {downloading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-sm text-zinc-700">
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating PDF…
                </div>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={downloading}>Close</Button>
          <Button onClick={handleDownload} disabled={downloading}>
            {downloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {downloading ? "Generating…" : "Download PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResumePreview({ content: c, title, template }: { content: ResumeContent; title: string; template: PdfTemplate }) {
  const accent =
    template === "modern" ? "text-emerald-700" : template === "compact" ? "text-zinc-900" : "text-blue-600";
  const accentBorder =
    template === "modern" ? "border-emerald-700" : template === "compact" ? "border-zinc-300" : "border-blue-200";
  const nameCls =
    template === "modern"
      ? "text-3xl font-bold tracking-wide uppercase"
      : template === "compact"
        ? "text-xl font-bold"
        : "text-2xl font-bold";
  const spacing = template === "compact" ? "space-y-2" : "space-y-3";
  const name = c.fullName?.trim() || title || "Your name";
  const contactBits = [c.email, c.phone, c.location].map((x) => x?.trim()).filter(Boolean);
  const links = (c.links ?? []).filter((l) => l.url?.trim());

  const Section = ({ title: t, children }: { title: string; children: React.ReactNode }) => (
    <div className={template === "compact" ? "mt-3" : "mt-4"}>
      <div className={`text-[11px] tracking-widest font-semibold ${accent}`}>{t.toUpperCase()}</div>
      <div className={`border-t ${accentBorder} mt-1 mb-2`} />
      {children}
    </div>
  );

  return (
    <div className={`text-[13px] leading-snug ${spacing}`} style={{ fontFamily: "Helvetica, Arial, sans-serif" }}>
      <div>
        <div className={nameCls}>{name}</div>
        {template === "modern" && <div className={`mt-1 h-[2px] w-10 bg-emerald-700`} />}
        {c.headline && <div className={`${accent} mt-1`}>{c.headline}</div>}
        {contactBits.length > 0 && (
          <div className="text-[11px] text-zinc-500 mt-1">{contactBits.join("  ·  ")}</div>
        )}
        {links.length > 0 && (
          <div className={`text-[11px] mt-0.5 ${accent}`}>
            {links.map((l, i) => (
              <span key={i}>{i > 0 ? "  ·  " : ""}{(l.label?.trim() || l.url).replace(/^https?:\/\//, "")}</span>
            ))}
          </div>
        )}
      </div>
      {c.summary?.trim() && <Section title="Summary"><p>{c.summary}</p></Section>}
      {(c.experience ?? []).length > 0 && (
        <Section title="Experience">
          {c.experience!.map((e, i) => (
            <div key={i} className="mb-2">
              <div className="flex justify-between gap-2">
                <div className="font-semibold">{[e.role, e.company].filter(Boolean).join(" — ")}</div>
                <div className="text-[11px] text-zinc-500 shrink-0">{formatPeriod(e)}</div>
              </div>
              <ul className="list-disc pl-4">
                {(e.bullets ?? []).filter((b) => b.trim()).map((b, j) => <li key={j}>{b}</li>)}
              </ul>
            </div>
          ))}
        </Section>
      )}
      {(c.education ?? []).length > 0 && (
        <Section title="Education">
          {c.education!.map((ed, i) => (
            <div key={i} className="flex justify-between gap-2">
              <div className="font-semibold">{[ed.degree, ed.school].filter(Boolean).join(" — ")}</div>
              <div className="text-[11px] text-zinc-500 shrink-0">{formatPeriod(ed)}</div>
            </div>
          ))}
        </Section>
      )}
      {(c.skills ?? []).length > 0 && (
        <Section title="Skills"><p>{c.skills!.join(" · ")}</p></Section>
      )}
    </div>
  );
}

