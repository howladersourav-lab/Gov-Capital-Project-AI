import { useState, useRef } from "react";
import { useParams, Link } from "wouter";
import {
  useListTenders, useGetProject, useCreateTender, useUpdateTender,
  useSubmitTenderForReview, useListTenderReviews, useSubmitTenderReview, usePublishTenderToPortal,
  useListTenderAddendums, useUploadTenderAddendum, useDeleteTenderAddendum,
  getListTendersQueryKey, getGetProjectQueryKey, getListTenderReviewsQueryKey, getListTenderAddendumsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft, Plus, FileText, ChevronRight, Send, CheckCircle2, XCircle, Clock,
  Globe, ExternalLink, RefreshCw, Pencil, Save, X, Upload, Trash2, Paperclip,
  Sparkles, ChevronDown, ChevronUp, RotateCcw, Scale,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useCurrencies } from "@/hooks/use-currencies";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const tenderSchema = z.object({
  title: z.string().min(3),
  procurementMethod: z.string().min(1),
  estimatedValue: z.coerce.number().positive().optional(),
  currency: z.string().default("INR"),
  closingDate: z.string().optional(),
  templateId: z.coerce.number().optional(),
});
type TenderForm = z.infer<typeof tenderSchema>;

const reviewSchema = z.object({
  teamRole: z.string().min(1),
  status: z.enum(["approved", "rejected"]),
  reviewedBy: z.string().min(1, "Your name is required"),
  comments: z.string().optional(),
});
type ReviewForm = z.infer<typeof reviewSchema>;

const TEAMS = [
  { role: "operations", label: "Operations", icon: "🏗️" },
  { role: "finance", label: "Finance", icon: "💰" },
  { role: "technical", label: "Technical", icon: "🔧" },
] as const;

// Custom hook for regenerating NIT (not in codegen since it's server-side generation)
function useRegenerateNit(projectId: number, tenderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/projects/${projectId}/tenders/${tenderId}/regenerate-nit`, { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) }),
  });
}

function ReviewStatusIcon({ status }: { status: string }) {
  if (status === "approved") return <CheckCircle2 className="w-5 h-5 text-green-600" />;
  if (status === "rejected") return <XCircle className="w-5 h-5 text-red-600" />;
  return <Clock className="w-5 h-5 text-amber-500" />;
}

function TenderReviewDialog({ tenderId, projectId, tenderTitle, currentStatus }: {
  tenderId: number;
  projectId: number;
  tenderTitle: string;
  currentStatus: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeTeam, setActiveTeam] = useState<string | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: reviews, isLoading } = useListTenderReviews(projectId, tenderId, { query: { enabled: open, queryKey: getListTenderReviewsQueryKey(projectId, tenderId) } });
  const submitReview = useSubmitTenderReview();
  const publishToPortal = usePublishTenderToPortal();

  const form = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { teamRole: "", status: "approved", reviewedBy: "", comments: "" },
  });

  const allApproved = (reviews ?? []).length === 4 && (reviews ?? []).every(r => r.status === "approved");
  const approvedCount = (reviews ?? []).filter(r => r.status === "approved").length;

  const handleReviewSubmit = (data: ReviewForm) => {
    submitReview.mutate(
      { projectId, id: tenderId, data },
      {
        onSuccess: (result) => {
          toast({
            title: data.status === "approved" ? "Review approved" : "Review rejected",
            description: data.status === "approved"
              ? `${data.teamRole} team approved the NIT.`
              : `${data.teamRole} team rejected. NIT returned to draft.`,
          });
          qc.invalidateQueries({ queryKey: getListTenderReviewsQueryKey(projectId, tenderId) });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
          setActiveTeam(null);
          form.reset();
          if (result.status === "rejected") setOpen(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to submit review", variant: "destructive" }),
      }
    );
  };

  const handlePublish = () => {
    publishToPortal.mutate(
      { projectId, id: tenderId },
      {
        onSuccess: (t) => {
          toast({ title: "Published to CPPP portal", description: `NIT is now live. Reference: ${t.portalRef}` });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
          setOpen(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to publish tender", variant: "destructive" }),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {currentStatus === "approved" ? (
          <Button size="sm" className="gap-1.5 bg-teal-700 hover:bg-teal-800" data-testid={`button-review-${tenderId}`}>
            <Globe className="w-3.5 h-3.5" />Publish
          </Button>
        ) : (
          <Button size="sm" variant="outline" data-testid={`button-review-${tenderId}`}>
            Review Status
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Multi-Team Review — {tenderTitle}</DialogTitle>
        </DialogHeader>
        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Approval progress</span>
                <span className="font-semibold">{approvedCount} / 4 teams approved</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div className={cn("h-2 rounded-full transition-all", approvedCount === 4 ? "bg-green-600" : "bg-primary")} style={{ width: `${(approvedCount / 4) * 100}%` }} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TEAMS.map(({ role, label, icon }) => {
                const review = (reviews ?? []).find(r => r.teamRole === role);
                const status = review?.status ?? "pending";
                const isExpanded = activeTeam === role;
                return (
                  <Card key={role} className={cn("border transition-colors",
                    status === "approved" && "border-green-300 dark:border-green-700 bg-green-50/40 dark:bg-green-950/20",
                    status === "rejected" && "border-red-300 dark:border-red-700 bg-red-50/40 dark:bg-red-950/20",
                  )}>
                    <CardHeader className="pb-2 pt-3 px-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{icon}</span>
                          <CardTitle className="text-sm font-semibold">{label}</CardTitle>
                        </div>
                        <ReviewStatusIcon status={status} />
                      </div>
                    </CardHeader>
                    <CardContent className="px-4 pb-3 space-y-2">
                      {status === "pending" ? (
                        <>
                          <p className="text-xs text-muted-foreground">Awaiting review</p>
                          {isExpanded ? (
                            <Form {...form}>
                              <form onSubmit={form.handleSubmit(handleReviewSubmit)} className="space-y-2">
                                <input type="hidden" {...form.register("teamRole")} value={role} />
                                <FormField control={form.control} name="reviewedBy" render={({ field }) => (
                                  <FormItem>
                                    <FormControl><Input placeholder="Your name" className="h-8 text-xs" {...field} /></FormControl>
                                    <FormMessage className="text-xs" />
                                  </FormItem>
                                )} />
                                <FormField control={form.control} name="comments" render={({ field }) => (
                                  <FormItem>
                                    <FormControl><Textarea placeholder="Comments (optional)" rows={2} className="text-xs resize-none" {...field} /></FormControl>
                                  </FormItem>
                                )} />
                                <div className="flex gap-2">
                                  <Button type="submit" size="sm" className="h-7 px-3 text-xs bg-green-700 hover:bg-green-800 flex-1" onClick={() => form.setValue("status", "approved")} disabled={submitReview.isPending} data-testid={`button-approve-${role}`}>
                                    <CheckCircle2 className="w-3 h-3 mr-1" />Approve
                                  </Button>
                                  <Button type="submit" size="sm" variant="destructive" className="h-7 px-3 text-xs flex-1" onClick={() => form.setValue("status", "rejected")} disabled={submitReview.isPending} data-testid={`button-reject-${role}`}>
                                    <XCircle className="w-3 h-3 mr-1" />Reject
                                  </Button>
                                </div>
                                <Button type="button" size="sm" variant="ghost" className="h-6 text-xs w-full" onClick={() => { setActiveTeam(null); form.reset(); }}>Cancel</Button>
                              </form>
                            </Form>
                          ) : (
                            <Button size="sm" variant="outline" className="h-7 text-xs w-full" onClick={() => { setActiveTeam(role); form.setValue("teamRole", role); }} data-testid={`button-submit-review-${role}`}>
                              Submit Decision
                            </Button>
                          )}
                        </>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className={cn("text-xs", status === "approved" ? "border-green-400 text-green-700" : "border-red-400 text-red-700")}>
                              {status === "approved" ? "Approved" : "Rejected"}
                            </Badge>
                            {review?.reviewedBy && <span className="text-xs text-muted-foreground">by {review.reviewedBy}</span>}
                          </div>
                          {review?.reviewedAt && <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(review.reviewedAt), { addSuffix: true })}</p>}
                          {review?.comments && <p className="text-xs italic text-foreground/70">"{review.comments}"</p>}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            {allApproved && (
              <div className="rounded-lg border border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950/30 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-green-800 dark:text-green-300">All 4 teams approved</p>
                    <p className="text-xs text-green-700 dark:text-green-400 mt-0.5">NIT cleared for publication on CPPP (eprocure.gov.in).</p>
                  </div>
                </div>
                <Button className="w-full gap-2 bg-teal-700 hover:bg-teal-800" onClick={handlePublish} disabled={publishToPortal.isPending} data-testid="button-publish-to-portal">
                  <Globe className="w-4 h-4" />
                  {publishToPortal.isPending ? "Publishing..." : "Publish to CPPP Portal"}
                </Button>
              </div>
            )}
            {currentStatus === "draft" && (reviews ?? []).some(r => r.status === "rejected") && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3">
                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">NIT returned to draft. Revise and re-submit for review.</p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Tender Doc Panel (inline, always visible) ─────────────────────────────

type TenderRow = {
  id: number;
  aiDraftPack?: string | null;
  title: string;
  status: string;
  estimatedValue?: number | null;
  currency?: string | null;
};

function TenderDocPanel({ tender, projectId }: { tender: TenderRow; projectId: number }) {
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(tender.aiDraftPack ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const { toast } = useToast();

  const updateTender = useUpdateTender();
  const regenerateNit = useRegenerateNit(projectId, tender.id);

  const { data: addendums, isLoading: loadingAddendums } = useListTenderAddendums(projectId, tender.id, {
    query: { enabled: open, queryKey: getListTenderAddendumsQueryKey(projectId, tender.id) },
  });
  const uploadAddendum = useUploadTenderAddendum();
  const deleteAddendum = useDeleteTenderAddendum();

  const canEdit = ["draft", "under_review"].includes(tender.status);

  const handleEdit = () => {
    setDraftText(tender.aiDraftPack ?? "");
    setEditing(true);
    if (!open) setOpen(true);
  };

  const handleSave = () => {
    setSaving(true);
    updateTender.mutate(
      { projectId, id: tender.id, data: { aiDraftPack: draftText } },
      {
        onSuccess: () => {
          toast({ title: "Tender pack saved", description: "Your edits have been saved to the NIT." });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
          setEditing(false);
        },
        onError: () => toast({ title: "Error", description: "Failed to save changes", variant: "destructive" }),
        onSettled: () => setSaving(false),
      }
    );
  };

  const handleRegenerate = () => {
    regenerateNit.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "NIT regenerated", description: "AI draft refreshed from current project documents." });
        setEditing(false);
      },
      onError: () => toast({ title: "Error", description: "Failed to regenerate NIT", variant: "destructive" }),
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1] ?? "";
      uploadAddendum.mutate(
        { projectId, id: tender.id, data: { filename: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size, content: base64 } },
        {
          onSuccess: () => {
            toast({ title: "Addendum uploaded", description: `${file.name} added.` });
            qc.invalidateQueries({ queryKey: getListTenderAddendumsQueryKey(projectId, tender.id) });
          },
          onError: () => toast({ title: "Error", description: "Upload failed", variant: "destructive" }),
          onSettled: () => {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = "";
          },
        }
      );
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAddendum = (addendumId: number, filename: string) => {
    deleteAddendum.mutate(
      { projectId, id: tender.id, addendumId },
      {
        onSuccess: () => {
          toast({ title: "Addendum removed", description: `${filename} deleted.` });
          qc.invalidateQueries({ queryKey: getListTenderAddendumsQueryKey(projectId, tender.id) });
        },
        onError: () => toast({ title: "Error", description: "Failed to delete addendum", variant: "destructive" }),
      }
    );
  };

  const hasContent = !!(tender.aiDraftPack && tender.aiDraftPack.length > 100);

  return (
    <div className="border border-blue-200 dark:border-blue-800 rounded-lg overflow-hidden" data-testid={`tender-doc-panel-${tender.id}`}>
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-800">
        <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
        <span className="text-sm font-medium text-blue-800 dark:text-blue-200 flex-1">
          NIT Tender Pack {!hasContent && <span className="text-xs font-normal text-amber-600 ml-1">(legacy draft — regenerate to apply Indian Govt. format)</span>}
        </span>

        {/* Action buttons always visible in header */}
        <div className="flex items-center gap-1.5">
          {(addendums ?? []).length > 0 && (
            <Badge variant="secondary" className="text-xs gap-1">
              <Paperclip className="w-3 h-3" />{addendums!.length}
            </Badge>
          )}

          {/* Regenerate — always available */}
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1.5 border-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900"
            onClick={handleRegenerate}
            disabled={regenerateNit.isPending}
            data-testid={`button-regenerate-nit-${tender.id}`}
          >
            <RotateCcw className={cn("w-3 h-3", regenerateNit.isPending && "animate-spin")} />
            {regenerateNit.isPending ? "Regenerating..." : "Regenerate NIT"}
          </Button>

          {/* Edit — available for draft/under_review */}
          {canEdit && !editing && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1.5 border-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900"
              onClick={handleEdit}
              data-testid={`button-edit-draft-${tender.id}`}
            >
              <Pencil className="w-3 h-3" />Edit
            </Button>
          )}

          {/* Save / Cancel when editing */}
          {editing && (
            <>
              <Button size="sm" className="h-7 text-xs gap-1.5" onClick={handleSave} disabled={saving} data-testid={`button-save-draft-${tender.id}`}>
                <Save className="w-3 h-3" />{saving ? "Saving..." : "Save"}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditing(false)}>
                <X className="w-3.5 h-3.5" />
              </Button>
            </>
          )}

          {/* Collapse toggle */}
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setOpen(v => !v)} data-testid={`button-toggle-doc-panel-${tender.id}`}>
            {open ? <ChevronUp className="w-4 h-4 text-blue-600" /> : <ChevronDown className="w-4 h-4 text-blue-600" />}
          </Button>
        </div>
      </div>

      {open && (
        <div className="bg-white dark:bg-gray-900">
          {/* ── Draft Pack ─────────────────────────────────────── */}
          <div className="px-4 pt-3 pb-3">
            {editing ? (
              <>
                <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                  <Pencil className="w-3 h-3" />Editing NIT — changes saved to database on Save
                </p>
                <Textarea
                  value={draftText}
                  onChange={e => setDraftText(e.target.value)}
                  className="font-mono text-xs leading-relaxed resize-y min-h-[450px]"
                  data-testid={`textarea-draft-${tender.id}`}
                />
              </>
            ) : hasContent ? (
              <pre className="text-xs text-foreground font-mono whitespace-pre-wrap leading-relaxed bg-muted/30 rounded p-3 max-h-[500px] overflow-y-auto">
                {tender.aiDraftPack}
              </pre>
            ) : (
              <div className="text-center py-8 space-y-2">
                <RotateCcw className="w-8 h-8 text-muted-foreground/40 mx-auto" />
                <p className="text-sm text-muted-foreground">No Indian Govt. NIT format yet.</p>
                <p className="text-xs text-muted-foreground">Click <strong>Regenerate NIT</strong> to generate a full GFR 2017 compliant NIT using this project's uploaded documents.</p>
              </div>
            )}
          </div>

          {/* ── Addendums ──────────────────────────────────────── */}
          <div className="px-4 pb-4 border-t border-blue-100 dark:border-blue-900 pt-3">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" />Addendums / Corrigenda
              </span>
              <div>
                <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} data-testid={`input-addendum-file-${tender.id}`} />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  data-testid={`button-upload-addendum-${tender.id}`}
                >
                  <Upload className="w-3 h-3" />
                  {uploading ? "Uploading..." : "Upload Addendum"}
                </Button>
              </div>
            </div>

            {loadingAddendums ? (
              <div className="space-y-2">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : (addendums ?? []).length === 0 ? (
              <div className="text-center py-3 text-xs text-muted-foreground border border-dashed rounded-lg">
                No addendums yet — upload corrigenda, clarification notices, or revised schedules.
              </div>
            ) : (
              <div className="space-y-2">
                {(addendums ?? []).map((a, idx) => (
                  <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-lg border bg-muted/20 group">
                    <div className="flex-shrink-0 w-7 h-7 rounded bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                      <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">Addendum {idx + 1}: {a.filename}</p>
                      <p className="text-xs text-muted-foreground">
                        {(a.sizeBytes / 1024).toFixed(1)} KB · {formatDistanceToNow(new Date(a.uploadedAt), { addSuffix: true })}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => handleDeleteAddendum(a.id, a.filename)}
                      data-testid={`button-delete-addendum-${a.id}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function Tenders() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const { currencies } = useCurrencies();

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: tenders, isLoading } = useListTenders(projectId);
  const { data: tenderTemplates = [] } = useQuery<{ id: number; label: string; code: string }[]>({
    queryKey: ["master-data", "tender_template"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/master-data?category=tender_template`);
      if (!res.ok) return [];
      return res.json();
    },
  });
  const createTender = useCreateTender();
  const submitForReview = useSubmitTenderForReview();

  const form = useForm<TenderForm>({
    resolver: zodResolver(tenderSchema),
    defaultValues: { title: "", procurementMethod: "", currency: "INR" },
  });

  const onSubmit = (data: TenderForm) => {
    createTender.mutate(
      { projectId, data: { ...data, estimatedValue: data.estimatedValue } },
      {
        onSuccess: () => {
          toast({ title: "Tender created", description: "AI-drafted NIT generated (Indian Govt. GFR 2017 format)." });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
          setOpen(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to create tender", variant: "destructive" }),
      }
    );
  };

  const handleSubmitForReview = (tenderId: number) => {
    submitForReview.mutate(
      { projectId, id: tenderId },
      {
        onSuccess: () => {
          toast({ title: "Submitted for review", description: "NIT sent to Operations, Finance, and Technical teams." });
          qc.invalidateQueries({ queryKey: getListTendersQueryKey(projectId) });
        },
        onError: (e: unknown) => {
          const msg = e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : "Failed to submit for review";
          toast({ title: "Error", description: msg, variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <Link href={`/projects/${projectId}`}>
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back-project">
          <ArrowLeft className="w-4 h-4" />
          {project?.title ?? "Project"}
        </Button>
      </Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Tenders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            AI-drafted NITs (GFR 2017 format) — edit, add addendums, get team approvals, then publish to CPPP
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-tender" className="gap-2">
              <Plus className="w-4 h-4" />New Tender
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Create Tender Package (NIT)</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name of Work</FormLabel>
                    <FormControl><Input data-testid="input-tender-title" placeholder="e.g. Construction of Government Office Complex" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="procurementMethod" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Procurement Method</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger data-testid="select-procurement-method"><SelectValue placeholder="Select method" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="open_national">Open National (GFR Rule 149)</SelectItem>
                        <SelectItem value="open_international">Open International</SelectItem>
                        <SelectItem value="limited">Limited Tender (GFR Rule 153)</SelectItem>
                        <SelectItem value="direct">Direct / Single Source</SelectItem>
                        <SelectItem value="framework">Framework / Rate Contract</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="estimatedValue" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estimated Cost</FormLabel>
                      <FormControl><Input data-testid="input-tender-value" type="number" placeholder="0" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="currency" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {currencies.map(c => (
                            <SelectItem key={c.code} value={c.code}>{c.code}{c.label && c.label !== c.code ? ` — ${c.label}` : ""}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="closingDate" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Date for Bid Submission</FormLabel>
                    <FormControl><Input data-testid="input-closing-date" type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                {tenderTemplates.length > 0 && (
                  <FormField control={form.control} name="templateId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tender Template (optional)</FormLabel>
                      <Select onValueChange={v => field.onChange(v === "__none__" ? undefined : Number(v))} value={field.value ? String(field.value) : "__none__"}>
                        <FormControl>
                          <SelectTrigger data-testid="select-template">
                            <SelectValue placeholder="Select organisation template…" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">None — AI-generate all sections</SelectItem>
                          {tenderTemplates.map(t => (
                            <SelectItem key={t.id} value={String(t.id)}>{t.label} ({t.code})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={createTender.isPending} data-testid="button-submit-tender" className="flex-1">
                    {createTender.isPending ? "Generating NIT..." : "Create & Draft NIT"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : (tenders ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-2">
            <FileText className="w-10 h-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No tenders yet. Create one to generate an AI-drafted NIT pack.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {(tenders ?? []).map(tender => (
            <Card key={tender.id} data-testid={`card-tender-${tender.id}`}>
              <CardContent className="py-4 px-5 space-y-3">
                {/* ── Header row ─────────────────────── */}
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-foreground">{tender.title}</span>
                      <StatusBadge status={tender.status} />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="capitalize">{tender.procurementMethod?.replace(/_/g, " ")}</span>
                      {tender.estimatedValue && (
                        <span>
                          {tender.currency === "INR"
                            ? (Number(tender.estimatedValue) >= 1e7
                              ? `₹${(Number(tender.estimatedValue) / 1e7).toFixed(2)} Cr`
                              : `₹${(Number(tender.estimatedValue) / 1e5).toFixed(2)} Lakh`)
                            : `${tender.currency} ${(Number(tender.estimatedValue) / 1e6).toFixed(2)}M`}
                        </span>
                      )}
                      {tender.closingDate && <span>Closes: {new Date(tender.closingDate).toLocaleDateString("en-IN")}</span>}
                      {tender.portalRef && (
                        <span className="flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium">
                          <ExternalLink className="w-3 h-3" />CPPP Ref: {tender.portalRef}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                    {tender.status === "draft" && (
                      <Button
                        size="sm"
                        className="gap-1.5"
                        data-testid={`button-submit-review-${tender.id}`}
                        onClick={() => handleSubmitForReview(tender.id)}
                        disabled={submitForReview.isPending}
                      >
                        <Send className="w-3.5 h-3.5" />Submit for Review
                      </Button>
                    )}
                    {(tender.status === "under_review" || tender.status === "approved") && (
                      <TenderReviewDialog tenderId={tender.id} projectId={projectId} tenderTitle={tender.title} currentStatus={tender.status} />
                    )}
                    {tender.status === "published" && (
                      <span className="text-xs text-teal-700 dark:text-teal-400 font-medium flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" />Live on CPPP
                      </span>
                    )}
                    <Link href={`/tenders/${tender.id}`}>
                      <Button size="sm" variant={tender.status === "published" || tender.status === "awarded" ? "default" : "outline"} data-testid={`button-view-tender-${tender.id}`} className="gap-1.5">
                        <Scale className="w-3.5 h-3.5" />
                        Bid Evaluation & Award
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Status banners */}
                {tender.status === "under_review" && (
                  <div className="pt-1 border-t border-border">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Awaiting review: Operations · Finance · Technical
                    </p>
                  </div>
                )}
                {tender.status === "approved" && (
                  <div className="pt-1 border-t border-border flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                    <p className="text-xs text-green-700 dark:text-green-400 font-medium">All teams approved — ready for CPPP publication</p>
                  </div>
                )}
                {tender.status === "published" && tender.portalRef && (
                  <div className="pt-1 border-t border-border flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-teal-600" />
                    <p className="text-xs text-teal-700 dark:text-teal-400">
                      Published · Ref: <span className="font-mono font-bold">{tender.portalRef}</span>
                      {tender.portalPublishedAt && <span className="ml-1 text-muted-foreground">({formatDistanceToNow(new Date(tender.portalPublishedAt), { addSuffix: true })})</span>}
                    </p>
                  </div>
                )}

                {/* NIT Tender Pack — always shown */}
                <TenderDocPanel tender={tender} projectId={projectId} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
