import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { downloadResumePdf, type ResumeContent } from "@/lib/resume";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  ArrowUpDown,
  Download,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SquarePen,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Resume = Database["public"]["Tables"]["resumes"]["Row"];
type Status = Database["public"]["Enums"]["resume_status"];
type SearchState = z.infer<typeof searchSchema>;
const STATUSES: Status[] = ["draft", "tailored", "sent", "archived"];
const PAGE_SIZE = 8;

const searchSchema = z.object({
  q: fallback(z.string(), "").default(""),
  status: fallback(z.string(), "all").default("all"),
  sort: fallback(z.string(), "updated_at").default("updated_at"),
  dir: fallback(z.string(), "desc").default("desc"),
  page: fallback(z.number().int(), 1).default(1),
});

export const Route = createFileRoute("/_authenticated/dashboard/resumes")({
  validateSearch: zodValidator(searchSchema),
  component: ResumesPage,
});

function statusBadgeVariant(status: Status) {
  switch (status) {
    case "draft":
      return "secondary" as const;
    case "tailored":
      return "default" as const;
    case "sent":
      return "outline" as const;
    case "archived":
      return "secondary" as const;
  }
}

function ResumesPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard/resumes" });
  const queryClient = useQueryClient();

  const [qInput, setQInput] = useState(search.q);
  useEffect(() => setQInput(search.q), [search.q]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (qInput !== search.q) {
        navigate({ search: (p: SearchState) => ({ ...p, q: qInput, page: 1 }) });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [qInput, search.q, navigate]);

  const sort = ["updated_at", "created_at", "title", "status"].includes(search.sort)
    ? search.sort
    : "updated_at";
  const dir: "asc" | "desc" = search.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, search.page);
  const status = STATUSES.includes(search.status as Status) ? (search.status as Status) : "all";

  const listQuery = useQuery({
    queryKey: ["resumes", { q: search.q, status, sort, dir, page }],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      let q = supabase.from("resumes").select("*", { count: "exact" });
      if (search.q.trim()) {
        const escaped = search.q.trim().replace(/[%_,()\\"]/g, "\\$&");
        const term = `%${escaped}%`;
        q = q.or(`title.ilike.${term},target_role.ilike.${term}`);
      }
      if (status !== "all") q = q.eq("status", status as Status);
      q = q.order(sort, { ascending: dir === "asc" });
      const { data, error, count } = await q.range(from, to);
      if (error) throw error;
      return { rows: (data ?? []) as Resume[], count: count ?? 0 };
    },
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Resume | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["resumes"] });
    queryClient.invalidateQueries({ queryKey: ["resume-stats"] });
  };

  const FREE_PLAN_LIMIT = 4;
  const createMut = useMutation({
    mutationFn: async (v: { title: string; target_role: string; status: Status }) => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const { count, error: countErr } = await supabase
        .from("resumes")
        .select("id", { count: "exact", head: true });
      if (countErr) throw countErr;
      if ((count ?? 0) >= FREE_PLAN_LIMIT) {
        throw new Error(`Free plan is limited to ${FREE_PLAN_LIMIT} resumes. Delete one or upgrade to Pro.`);
      }
      const { error } = await supabase.from("resumes").insert({
        user_id: u.user.id,
        title: v.title,
        target_role: v.target_role || null,
        status: v.status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Resume created");
      setCreateOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: async (v: { id: string; title: string; target_role: string; status: Status }) => {
      const { error } = await supabase
        .from("resumes")
        .update({ title: v.title, target_role: v.target_role || null, status: v.status })
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Resume updated");
      setEditing(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("resumes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Resume deleted");
      setDeletingId(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const total = listQuery.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = listQuery.data?.rows ?? [];

  const toggleSort = (col: string) => {
    navigate({
      search: (p: SearchState) => ({
        ...p,
        sort: col,
        dir: p.sort === col && p.dir === "desc" ? "asc" : "desc",
        page: 1,
      }),
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl">Resumes</h1>
          <p className="text-sm text-muted-foreground">Create, tailor, and manage every version.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> New resume
        </Button>
      </div>

      <Card className="p-4 flex flex-col md:flex-row gap-3 md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search title or target role…"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => navigate({ search: (p: SearchState) => ({ ...p, status: v, page: 1 }) })}
        >
          <SelectTrigger className="md:w-48"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={`${sort}:${dir}`}
          onValueChange={(v) => {
            const [s, d] = v.split(":");
            navigate({ search: (p: SearchState) => ({ ...p, sort: s, dir: d, page: 1 }) });
          }}
        >
          <SelectTrigger className="md:w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="updated_at:desc">Recently updated</SelectItem>
            <SelectItem value="created_at:desc">Newest</SelectItem>
            <SelectItem value="created_at:asc">Oldest</SelectItem>
            <SelectItem value="title:asc">Title A–Z</SelectItem>
            <SelectItem value="title:desc">Title Z–A</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <button className="inline-flex items-center gap-1" onClick={() => toggleSort("title")}>
                  Title <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>Target role</TableHead>
              <TableHead>
                <button className="inline-flex items-center gap-1" onClick={() => toggleSort("status")}>
                  Status <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead>
                <button className="inline-flex items-center gap-1" onClick={() => toggleSort("updated_at")}>
                  Updated <ArrowUpDown className="h-3 w-3" />
                </button>
              </TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQuery.isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 5 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <p className="font-medium">No resumes yet</p>
                    <p className="text-sm text-muted-foreground mb-4">
                      {search.q || status !== "all"
                        ? "Try a different search or filter."
                        : "Create your first resume to get started."}
                    </p>
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus className="mr-2 h-4 w-4" /> New resume
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <Link
                      to="/dashboard/resumes/$id"
                      params={{ id: r.id }}
                      className="hover:underline"
                    >
                      {r.title}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.target_role ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(r.status)} className="capitalize">
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(r.updated_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link to="/dashboard/resumes/$id" params={{ id: r.id }}>
                            <SquarePen className="mr-2 h-4 w-4" /> Open editor
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            downloadResumePdf(r.title, (r.content as ResumeContent | null) ?? {})
                          }
                        >
                          <Download className="mr-2 h-4 w-4" /> Export PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditing(r)}>
                          <Pencil className="mr-2 h-4 w-4" /> Quick edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeletingId(r.id)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => page > 1 && navigate({ search: (p: SearchState) => ({ ...p, page: page - 1 }) })}
                className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
              />
            </PaginationItem>
            {Array.from({ length: totalPages }).map((_, i) => (
              <PaginationItem key={i}>
                <PaginationLink
                  isActive={page === i + 1}
                  onClick={() => navigate({ search: (p: SearchState) => ({ ...p, page: i + 1 }) })}
                  className="cursor-pointer"
                >
                  {i + 1}
                </PaginationLink>
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext
                onClick={() =>
                  page < totalPages && navigate({ search: (p: SearchState) => ({ ...p, page: page + 1 }) })
                }
                className={page === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      <ResumeFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New resume"
        submitting={createMut.isPending}
        onSubmit={(v) => createMut.mutate(v)}
      />
      <ResumeFormDialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        title="Edit resume"
        initial={editing ?? undefined}
        submitting={updateMut.isPending}
        onSubmit={(v) => editing && updateMut.mutate({ id: editing.id, ...v })}
      />

      <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingId && deleteMut.mutate(deletingId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ResumeFormDialog({
  open,
  onOpenChange,
  title,
  initial,
  submitting,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  initial?: Resume;
  submitting: boolean;
  onSubmit: (v: { title: string; target_role: string; status: Status }) => void;
}) {
  const [t, setT] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState<Status>("draft");

  useEffect(() => {
    if (open) {
      setT(initial?.title ?? "");
      setRole(initial?.target_role ?? "");
      setStatus(initial?.status ?? "draft");
    }
  }, [open, initial]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Give it a title and pick a status.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!t.trim()) return;
            onSubmit({ title: t.trim(), target_role: role.trim(), status });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="rt">Title</Label>
            <Input id="rt" value={t} onChange={(e) => setT(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rr">Target role</Label>
            <Input id="rr" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Senior Product Designer" />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
