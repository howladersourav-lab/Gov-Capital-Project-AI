import { useState, useRef, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useListProjects, useCreateProject, useDeleteProject, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, FolderKanban, ChevronRight, Trash2, AlertTriangle, Upload, FileText, X, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { StatusBadge, RiskBadge, FundingBadge } from "@/components/StatusBadge";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings } from "@/contexts/SettingsContext";

const createSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  fundingSource: z.string().min(1, "Select a funding source"),
  implementingAgency: z.string().min(2, "Agency name required"),
  sector: z.string().optional(),
  estimatedCost: z.coerce.number().positive("Must be a positive number"),
  currency: z.string().default("INR"),
  location: z.string().optional(),
  description: z.string().optional(),
});

type CreateForm = z.infer<typeof createSchema>;

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface PendingFile { file: File; description: string; status: "pending" | "uploading" | "done" | "error" }

function CreateProjectDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [createdProjectId, setCreatedProjectId] = useState<number | null>(null);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const qc = useQueryClient();
  const create = useCreateProject();

  const form = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { title: "", fundingSource: "", implementingAgency: "", sector: "", estimatedCost: 0, currency: "INR", location: "", description: "" },
  });

  function handleClose(o: boolean) {
    if (!o) {
      setOpen(false);
      setStep(1);
      setCreatedProjectId(null);
      setPendingFiles([]);
      setUploading(false);
      form.reset();
    } else {
      setOpen(true);
    }
  }

  const onSubmit = (data: CreateForm) => {
    create.mutate(
      { data: { ...data, estimatedCost: data.estimatedCost } },
      {
        onSuccess: (project) => {
          qc.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setCreatedProjectId(project.id);
          setStep(2);
        },
        onError: () => toast({ title: "Error", description: "Failed to create project.", variant: "destructive" }),
      }
    );
  };

  const addFiles = useCallback((files: FileList | null) => {
    if (!files) return;
    const toAdd: PendingFile[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        toast({ title: "File too large", description: `${file.name} exceeds 10 MB limit.`, variant: "destructive" });
        continue;
      }
      if (pendingFiles.some(f => f.file.name === file.name)) continue;
      toAdd.push({ file, description: "", status: "pending" });
    }
    setPendingFiles(prev => [...prev, ...toAdd]);
  }, [pendingFiles, toast]);

  const removeFile = (idx: number) => setPendingFiles(prev => prev.filter((_, i) => i !== idx));
  const setDesc = (idx: number, desc: string) => setPendingFiles(prev => prev.map((f, i) => i === idx ? { ...f, description: desc } : f));

  async function uploadAllAndFinish() {
    if (!createdProjectId) return;
    setUploading(true);
    const pending = pendingFiles.filter(f => f.status === "pending");
    for (let i = 0; i < pendingFiles.length; i++) {
      if (pendingFiles[i].status !== "pending") continue;
      setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "uploading" } : f));
      try {
        const content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = e => resolve(e.target!.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(pendingFiles[i].file);
        });
        await fetch(`${BASE}/api/projects/${createdProjectId}/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: pendingFiles[i].file.name, mimeType: pendingFiles[i].file.type || "application/octet-stream", sizeBytes: pendingFiles[i].file.size, content, description: pendingFiles[i].description || null }),
        });
        setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "done" } : f));
      } catch {
        setPendingFiles(prev => prev.map((f, j) => j === i ? { ...f, status: "error" } : f));
      }
    }
    // Auto-create approval intake records for all 3 departments
    await autoCreateApprovals(createdProjectId);
    setUploading(false);
    const count = pending.length;
    toast({
      title: "Project onboarded",
      description: count > 0
        ? `${count} document${count > 1 ? "s" : ""} attached. Appraisal intake created for Operations, Finance & Technical.`
        : "Project onboarded. Appraisal intake created for Operations, Finance & Technical.",
    });
    handleClose(false);
  }

  async function autoCreateApprovals(projectId: number) {
    const departments = ["operations", "finance", "technical"];
    await Promise.allSettled(departments.map(department =>
      fetch(`${BASE}/api/projects/${projectId}/approvals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department }),
      })
    ));
  }

  function skipAndFinish() {
    if (createdProjectId) autoCreateApprovals(createdProjectId).catch(() => {});
    toast({ title: "Project created", description: "Project onboarded. Appraisal intake created for Operations, Finance & Technical." });
    handleClose(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button data-testid="button-create-project" className="gap-2">
          <Plus className="w-4 h-4" />
          New Project
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === 1 ? "Onboard New Capital Project" : "Attach Project Documents"}
            <span className="ml-auto text-xs font-normal text-muted-foreground">Step {step} of 2</span>
          </DialogTitle>
        </DialogHeader>

        {step === 1 && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Title</FormLabel>
                  <FormControl><Input data-testid="input-project-title" placeholder="e.g. Northern Highway Rehabilitation Phase 2" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl><Input data-testid="input-project-description" placeholder="Brief project description" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="fundingSource" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Funding Source</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-funding-source">
                          <SelectValue placeholder="Select source" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="government_own">Government Own</SelectItem>
                        <SelectItem value="development_fund">Development Fund</SelectItem>
                        <SelectItem value="world_bank">World Bank</SelectItem>
                        <SelectItem value="mdb">MDB</SelectItem>
                        <SelectItem value="donor">Donor</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="sector" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sector</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-sector">
                          <SelectValue placeholder="Select sector" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="transport">Transport</SelectItem>
                        <SelectItem value="energy">Energy</SelectItem>
                        <SelectItem value="water">Water & Sanitation</SelectItem>
                        <SelectItem value="health">Health</SelectItem>
                        <SelectItem value="education">Education</SelectItem>
                        <SelectItem value="agriculture">Agriculture</SelectItem>
                        <SelectItem value="ict">ICT</SelectItem>
                        <SelectItem value="housing">Housing</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="implementingAgency" render={({ field }) => (
                <FormItem>
                  <FormLabel>Implementing Agency</FormLabel>
                  <FormControl><Input data-testid="input-implementing-agency" placeholder="e.g. Federal Ministry of Works" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="estimatedCost" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estimated Cost</FormLabel>
                    <FormControl><Input data-testid="input-estimated-cost" type="number" placeholder="0" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="currency" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-currency">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="INR">INR</SelectItem>
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="EUR">EUR</SelectItem>
                        <SelectItem value="GBP">GBP</SelectItem>
                        <SelectItem value="NGN">NGN</SelectItem>
                        <SelectItem value="KES">KES</SelectItem>
                        <SelectItem value="GHS">GHS</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="location" render={({ field }) => (
                <FormItem>
                  <FormLabel>Location</FormLabel>
                  <FormControl><Input data-testid="input-location" placeholder="e.g. Kano State, Nigeria" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="flex gap-3 pt-2">
                <Button type="submit" disabled={create.isPending} data-testid="button-submit-project" className="flex-1">
                  {create.isPending ? "Creating..." : "Create Project & Continue"}
                </Button>
                <Button type="button" variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
              </div>
            </form>
          </Form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-green-50 border border-green-200">
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-green-800">Project created successfully</p>
                <p className="text-xs text-green-600 mt-0.5">Attach DPRs, technical reports, feasibility studies, or any reference documents. They will be searchable in the Knowledge Base.</p>
              </div>
            </div>

            {/* Drop zone */}
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40"}`}
            >
              <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Drop files here or click to browse</p>
              <p className="text-xs text-muted-foreground mt-1">PDF, DOCX, XLSX, images — max 10 MB each</p>
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={e => addFiles(e.target.files)} />
            </div>

            {/* File list */}
            {pendingFiles.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {pendingFiles.map((pf, i) => (
                  <div key={i} className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/30">
                    <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{pf.file.name}</p>
                      <p className="text-xs text-muted-foreground">{(pf.file.size / 1024).toFixed(0)} KB</p>
                      {pf.status === "pending" && (
                        <Input
                          value={pf.description}
                          onChange={e => setDesc(i, e.target.value)}
                          placeholder="Brief description (optional)"
                          className="mt-1.5 h-7 text-xs"
                        />
                      )}
                    </div>
                    <div className="flex-shrink-0">
                      {pf.status === "pending" && <button onClick={() => removeFile(i)} className="p-1 hover:text-red-600 text-muted-foreground"><X className="w-3.5 h-3.5" /></button>}
                      {pf.status === "uploading" && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                      {pf.status === "done" && <CheckCircle2 className="w-4 h-4 text-green-600" />}
                      {pf.status === "error" && <X className="w-4 h-4 text-red-600" />}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <Button onClick={uploadAllAndFinish} disabled={uploading} className="flex-1">
                {uploading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Uploading…</> : pendingFiles.length > 0 ? `Upload ${pendingFiles.filter(f => f.status === "pending").length} file${pendingFiles.filter(f => f.status === "pending").length !== 1 ? "s" : ""} & Finish` : "Finish"}
              </Button>
              {!uploading && (
                <Button type="button" variant="outline" onClick={skipAndFinish}>Skip</Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DeleteProjectDialog({ projectId, projectTitle, onDeleted }: { projectId: number; projectTitle: string; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const del = useDeleteProject();

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    del.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          toast({ title: "Project deleted", description: `"${projectTitle}" has been permanently removed.` });
          setOpen(false);
          onDeleted();
        },
        onError: () => toast({ title: "Error", description: "Failed to delete project.", variant: "destructive" }),
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          data-testid={`button-delete-project-${projectId}`}
          onClick={e => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
          className="p-1.5 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors flex-shrink-0"
          title="Delete project"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            Delete Project
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to permanently delete <span className="font-semibold text-foreground">"{projectTitle}"</span>?
            This will remove all associated data including approvals, tenders, bids, and reviews.
            <span className="block mt-2 font-medium text-red-600">This action cannot be undone.</span>
          </p>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={del.isPending}
              onClick={handleDelete}
              data-testid={`button-confirm-delete-${projectId}`}
            >
              {del.isPending ? "Deleting..." : "Delete Project"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Projects() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [fundingFilter, setFundingFilter] = useState("all");
  const { user } = useAuth();
  const { canCrud } = useSettings();
  const qc = useQueryClient();

  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (statusFilter !== "all") params.status = statusFilter;
  if (stageFilter !== "all") params.stage = stageFilter;
  if (fundingFilter !== "all") params.fundingSource = fundingFilter;

  const { data: projects, isLoading } = useListProjects(Object.keys(params).length ? params : undefined);

  const role = user?.role ?? null;
  const canCreate = canCrud("projects", "create", role);
  const canDelete = canCrud("projects", "delete", role);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Capital Projects</h1>
          <p className="text-sm text-muted-foreground mt-0.5">All projects across the portfolio lifecycle</p>
        </div>
        {canCreate && <CreateProjectDialog />}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            data-testid="input-search-projects"
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40" data-testid="select-status-filter">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="on_hold">On Hold</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="halted">Halted</SelectItem>
          </SelectContent>
        </Select>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-44" data-testid="select-stage-filter">
            <SelectValue placeholder="Stage" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            <SelectItem value="intake">Intake</SelectItem>
            <SelectItem value="approval">Approval</SelectItem>
            <SelectItem value="tendering">Tendering</SelectItem>
            <SelectItem value="evaluation">Evaluation</SelectItem>
            <SelectItem value="oversight">Oversight</SelectItem>
            <SelectItem value="closure">Closure</SelectItem>
          </SelectContent>
        </Select>
        <Select value={fundingFilter} onValueChange={setFundingFilter}>
          <SelectTrigger className="w-44" data-testid="select-funding-filter">
            <SelectValue placeholder="Funding Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="government_own">Government Own</SelectItem>
            <SelectItem value="development_fund">Development Fund</SelectItem>
            <SelectItem value="world_bank">World Bank</SelectItem>
            <SelectItem value="mdb">MDB</SelectItem>
            <SelectItem value="donor">Donor</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Project list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-lg" />)}
        </div>
      ) : (projects ?? []).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FolderKanban className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-foreground">No projects found</p>
            <p className="text-sm text-muted-foreground mt-1">Create a new project to get started</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {(projects ?? []).map(project => (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <Card data-testid={`card-project-${project.id}`} className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="py-4 px-5">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-foreground truncate">{project.title}</span>
                        <StatusBadge status={project.status} />
                        {project.riskLevel && <RiskBadge level={project.riskLevel} />}
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        <span className="capitalize">{project.stage.replace(/_/g, " ")}</span>
                        <span>{project.implementingAgency}</span>
                        {project.sector && <span className="capitalize">{project.sector}</span>}
                        {project.location && <span>{project.location}</span>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <FundingBadge source={project.fundingSource} />
                      <span className="text-sm font-semibold text-foreground">
                        {project.currency} {(Number(project.estimatedCost) / 1e6).toFixed(1)}M
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    {canDelete && (
                      <DeleteProjectDialog
                        projectId={project.id}
                        projectTitle={project.title}
                        onDeleted={() => qc.invalidateQueries({ queryKey: getListProjectsQueryKey() })}
                      />
                    )}
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
