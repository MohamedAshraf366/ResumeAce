import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  FileText, Send, Archive, PencilLine, ArrowRight, Sparkles, Target, TrendingUp,
} from "lucide-react";
import { computeResumeScore, type ResumeContent } from "@/lib/resume";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  component: Overview,
});

function Overview() {
  const { data } = useQuery({
    queryKey: ["portfolio-value"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("resumes")
        .select("id, title, status, updated_at, content")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const rows = data ?? [];
  const counts = {
    total: rows.length,
    draft: rows.filter((r) => r.status === "draft").length,
    tailored: rows.filter((r) => r.status === "tailored").length,
    sent: rows.filter((r) => r.status === "sent").length,
    archived: rows.filter((r) => r.status === "archived").length,
  };

  const scored = rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    updated_at: r.updated_at,
    score: computeResumeScore((r.content as ResumeContent | null) ?? {}),
  }));
  const avgScore = scored.length ? Math.round(scored.reduce((s, r) => s + r.score, 0) / scored.length) : 0;
  const bestScore = scored.reduce((m, r) => Math.max(m, r.score), 0);
  const activeShare = counts.total ? Math.round(((counts.tailored + counts.sent) / counts.total) * 100) : 0;

  const stats = [
    { label: "All resumes", value: counts.total, icon: FileText },
    { label: "Drafts", value: counts.draft, icon: PencilLine },
    { label: "Sent", value: counts.sent, icon: Send },
    { label: "Archived", value: counts.archived, icon: Archive },
  ];

  const topResumes = [...scored].sort((a, b) => b.score - a.score).slice(0, 3);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl">Overview</h1>
          <p className="text-sm text-muted-foreground">Your portfolio of resumes at a glance.</p>
        </div>
        <Button asChild>
          <Link to="/dashboard/resumes">
            Go to resumes <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
              <s.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-serif">{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average score</CardTitle>
            <Sparkles className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-serif">{avgScore}<span className="text-base text-muted-foreground">/100</span></div>
            <Progress value={avgScore} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Best resume</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-serif">{bestScore}<span className="text-base text-muted-foreground">/100</span></div>
            <Progress value={bestScore} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active share</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-serif">{activeShare}%</div>
            <p className="text-xs text-muted-foreground">Tailored + sent vs total</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top-scoring resumes</CardTitle>
        </CardHeader>
        <CardContent>
          {topResumes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No resumes yet. Create your first to see scores here.</p>
          ) : (
            <ul className="divide-y">
              {topResumes.map((r) => (
                <li key={r.id} className="flex items-center justify-between py-3">
                  <div className="min-w-0">
                    <Link
                      to="/dashboard/resumes/$id"
                      params={{ id: r.id }}
                      className="font-medium truncate hover:underline"
                    >
                      {r.title}
                    </Link>
                    <p className="text-xs text-muted-foreground capitalize">{r.status}</p>
                  </div>
                  <div className="flex items-center gap-3 w-48">
                    <Progress value={r.score} className="flex-1" />
                    <span className="text-sm tabular-nums w-10 text-right">{r.score}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
