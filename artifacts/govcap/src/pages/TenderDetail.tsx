import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListBids, useSubmitBid, useUpdateBid, useAwardTender, getListBidsQueryKey } from "@workspace/api-client-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { ArrowLeft, AlertTriangle, AlertCircle, Plus, Award, Star, TrendingUp, Hash, CheckCircle2, XCircle, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { useCurrencies } from "@/hooks/use-currencies";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const bidSchema = z.object({
  vendorName: z.string().min(2),
  vendorRef: z.string().optional(),
  bidAmount: z.coerce.number().positive(),
  currency: z.string().default("INR"),
});
type BidForm = z.infer<typeof bidSchema>;

interface AwardApproval {
  approvedBy: string;
  comments: string | null;
  approved: boolean;
  signedAt: string;
}

type AwardApprovals = Record<string, AwardApproval>;

const AWARD_DEPTS = [
  { key: "operations", label: "Operations", icon: "🏗️" },
  { key: "finance", label: "Finance", icon: "💰" },
  { key: "technical", label: "Technical", icon: "🔧" },
] as const;

// ── Award Approval Panel ──────────────────────────────────────────────────

function AwardApprovalPanel({
  tenderId,
  awardApprovals,
  selectedBidId,
  selectedVendor,
  onAllApproved,
}: {
  tenderId: number;
  awardApprovals: AwardApprovals | null;
  selectedBidId: number | null;
  selectedVendor: string | null;
  onAllApproved: () => void;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(true);
  const [activeForm, setActiveForm] = useState<string | null>(null);
  const [formState, setFormState] = useState({ approvedBy: "", comments: "" });

  const signMutation = useMutation({
    mutationFn: async ({ department, approved }: { department: string; approved: boolean }) => {
      const res = await fetch(`${BASE}/api/tenders/${tenderId}/award-approval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department, approvedBy: formState.approvedBy, comments: formState.comments || undefined, approved }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    onSuccess: (data: { awardApprovals?: AwardApprovals }) => {
      qc.setQueryData(["tender", tenderId], data);
      const approvals = data.awardApprovals ?? {};
      const allDone = AWARD_DEPTS.every(d => approvals[d.key]?.approved === true);
      if (allDone) {
        toast({ title: "All departments approved", description: "Award is now unlocked. Proceed to finalize." });
        onAllApproved();
      } else {
        toast({ title: "Sign-off recorded" });
      }
      setActiveForm(null);
      setFormState({ approvedBy: "", comments: "" });
    },
    onError: (e: unknown) => toast({ title: "Error", description: String((e as Error).message), variant: "destructive" }),
  });

  const approvals = awardApprovals ?? {};
  const signedCount = AWARD_DEPTS.filter(d => approvals[d.key]?.approved === true).length;
  const allApproved = signedCount === 3;

  if (!selectedBidId) return null;

  return (
    <div className="border border-amber-200 dark:border-amber-800 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800">
        <Award className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0" />
        <span className="text-sm font-medium text-amber-800 dark:text-amber-200 flex-1">
          Award Approval — {selectedVendor ?? "Selected Vendor"}
        </span>
        <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold">{signedCount}/3 signed</span>
        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setExpanded(v => !v)}>
          {expanded ? <ChevronUp className="w-4 h-4 text-amber-600" /> : <ChevronDown className="w-4 h-4 text-amber-600" />}
        </Button>
      </div>

      {expanded && (
        <div className="bg-white dark:bg-gray-900 px-4 py-4 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Approval progress</span>
              <span className="font-semibold">{signedCount} / 3 departments signed</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div className={cn("h-2 rounded-full transition-all", allApproved ? "bg-green-600" : "bg-amber-500")} style={{ width: `${(signedCount / 3) * 100}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {AWARD_DEPTS.map(({ key, label, icon }) => {
              const existing = approvals[key];
              const approved = existing?.approved;
              const isActive = activeForm === key;
              return (
                <div key={key} className={cn("border rounded-lg p-3 transition-colors",
                  approved === true && "border-green-300 dark:border-green-700 bg-green-50/40 dark:bg-green-950/20",
                  approved === false && "border-red-300 dark:border-red-700 bg-red-50/40 dark:bg-red-950/20",
                  approved === undefined && "border-border",
                )}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span>{icon}</span>
                      <span className="text-sm font-semibold">{label}</span>
                    </div>
                    {approved === true && <CheckCircle2 className="w-4 h-4 text-green-600" />}
                    {approved === false && <XCircle className="w-4 h-4 text-red-500" />}
                    {approved === undefined && <Clock className="w-4 h-4 text-muted-foreground" />}
                  </div>

                  {existing ? (
                    <div className="space-y-1">
                      <Badge variant="outline" className={cn("text-xs", approved ? "border-green-400 text-green-700" : "border-red-400 text-red-700")}>
                        {approved ? "Approved" : "Rejected"}
                      </Badge>
                      {existing.approvedBy && <p className="text-xs text-muted-foreground">by {existing.approvedBy}</p>}
                      {existing.comments && <p className="text-xs italic text-foreground/60">"{existing.comments}"</p>}
                    </div>
                  ) : isActive ? (
                    <div className="space-y-2">
                      <Input placeholder="Your name *" className="h-7 text-xs" value={formState.approvedBy}
                        onChange={e => setFormState(f => ({ ...f, approvedBy: e.target.value }))} />
                      <Textarea placeholder="Comments (optional)" rows={2} className="text-xs resize-none"
                        value={formState.comments} onChange={e => setFormState(f => ({ ...f, comments: e.target.value }))} />
                      <div className="flex gap-1.5">
                        <Button size="sm" className="h-7 text-xs px-2 flex-1 bg-green-700 hover:bg-green-800"
                          disabled={!formState.approvedBy || signMutation.isPending}
                          onClick={() => signMutation.mutate({ department: key, approved: true })}>
                          <CheckCircle2 className="w-3 h-3 mr-1" />Approve
                        </Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs px-2 flex-1"
                          disabled={!formState.approvedBy || signMutation.isPending}
                          onClick={() => signMutation.mutate({ department: key, approved: false })}>
                          <XCircle className="w-3 h-3 mr-1" />Reject
                        </Button>
                      </div>
                      <Button size="sm" variant="ghost" className="h-6 text-xs w-full" onClick={() => setActiveForm(null)}>Cancel</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" className="h-7 text-xs w-full"
                      onClick={() => { setActiveForm(key); setFormState({ approvedBy: "", comments: "" }); }}>
                      Sign Off
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {allApproved && (
            <div className="rounded-lg border border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950/30 p-3">
              <p className="text-sm font-semibold text-green-800 dark:text-green-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />All departments approved — award is now unlocked
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function TenderDetail() {
  const { tenderId } = useParams<{ tenderId: string }>();
  const tId = parseInt(tenderId, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const { currencies } = useCurrencies();
  const [openBidDialog, setOpenBidDialog] = useState(false);
  const [evalState, setEvalState] = useState<Record<number, { technicalScore?: number; commercialScore?: number; notes?: string; rank?: number }>>({});
  const [selectedBidForAward, setSelectedBidForAward] = useState<number | null>(null);
  const [showAwardApproval, setShowAwardApproval] = useState(false);

  const { data: bids, isLoading } = useListBids(tId);
  const { data: tender } = useQuery({
    queryKey: ["tender", tId],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/tenders/${tId}`);
      if (!res.ok) return null;
      return res.json() as Promise<{ awardApprovals: AwardApprovals | null; status: string; title: string; projectId: number }>;
    },
    enabled: !!tId,
  });

  const submitBid = useSubmitBid();
  const updateBid = useUpdateBid();
  const awardTender = useAwardTender();

  const form = useForm<BidForm>({
    resolver: zodResolver(bidSchema),
    defaultValues: { vendorName: "", vendorRef: "", bidAmount: 0, currency: "INR" },
  });

  const onSubmitBid = (data: BidForm) => {
    submitBid.mutate(
      { tenderId: tId, data },
      {
        onSuccess: () => {
          toast({ title: "Bid registered", description: "AI anomaly screening + evaluation summary generated." });
          qc.invalidateQueries({ queryKey: getListBidsQueryKey(tId) });
          setOpenBidDialog(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to register bid", variant: "destructive" }),
      }
    );
  };

  const handleEvaluate = (bidId: number) => {
    const ev = evalState[bidId];
    const tech = ev?.technicalScore;
    const comm = ev?.commercialScore;
    const composite = tech != null && comm != null ? (tech * 0.6 + comm * 0.4) : undefined;
    updateBid.mutate(
      { tenderId: tId, id: bidId, data: { status: "technical_eval", technicalScore: tech, commercialScore: comm, compositeScore: composite, evaluatorNotes: ev?.notes, rank: ev?.rank } },
      {
        onSuccess: () => {
          toast({ title: "Evaluation saved", description: composite != null ? `Composite score: ${composite.toFixed(1)}` : "Scores saved." });
          qc.invalidateQueries({ queryKey: getListBidsQueryKey(tId) });
        },
        onError: () => toast({ title: "Error", description: "Failed to save evaluation", variant: "destructive" }),
      }
    );
  };

  const handleAward = (bidId: number) => {
    awardTender.mutate(
      { tenderId: tId, data: { bidId } },
      {
        onSuccess: () => {
          toast({ title: "Tender awarded", description: "Letter of Acceptance and contract initiation triggered." });
          qc.invalidateQueries({ queryKey: getListBidsQueryKey(tId) });
          qc.invalidateQueries({ queryKey: ["tender", tId] });
        },
        onError: (e: unknown) => {
          const msg = e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : "Failed to award tender";
          toast({ title: "Award blocked", description: msg, variant: "destructive" });
        },
      }
    );
  };

  // Compute AI-suggested ranking from composite scores
  const sortedBids = [...(bids ?? [])].sort((a, b) => {
    const aScore = a.compositeScore != null ? Number(a.compositeScore) : -1;
    const bScore = b.compositeScore != null ? Number(b.compositeScore) : -1;
    return bScore - aScore;
  });
  const aiRankMap = new Map<number, number>();
  sortedBids.forEach((bid, i) => { if (bid.compositeScore != null) aiRankMap.set(bid.id, i + 1); });

  const awardApprovals = tender?.awardApprovals ?? null;
  const allAwardApproved = awardApprovals ? AWARD_DEPTS.every(d => awardApprovals[d.key]?.approved === true) : false;

  const selectedBid = selectedBidForAward ? (bids ?? []).find(b => b.id === selectedBidForAward) : null;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <Link href="/projects">
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back">
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Button>
      </Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Bid Register & Evaluation</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Register vendor bids, score technical & commercial responses, AI-suggested ranking, and multi-department award approval</p>
        </div>
        <Dialog open={openBidDialog} onOpenChange={setOpenBidDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-register-bid" className="gap-2">
              <Plus className="w-4 h-4" />
              Register Bid
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Register Vendor Bid</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmitBid)} className="space-y-4">
                <FormField control={form.control} name="vendorName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor / Contractor Name</FormLabel>
                    <FormControl><Input data-testid="input-vendor-name" placeholder="e.g. Consolidated Infrastructure Ltd" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="vendorRef" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor Reference / Registration No.</FormLabel>
                    <FormControl><Input data-testid="input-vendor-ref" placeholder="Tax ID / Company Reg. No." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-3">
                  <FormField control={form.control} name="bidAmount" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bid Amount</FormLabel>
                      <FormControl><Input data-testid="input-bid-amount" type="number" {...field} /></FormControl>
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
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={submitBid.isPending} data-testid="button-submit-bid" className="flex-1">
                    {submitBid.isPending ? "Registering..." : "Register & AI Screen"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpenBidDialog(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* AI Ranking Summary */}
      {(bids ?? []).some(b => b.compositeScore != null) && (
        <Card className="border-blue-200 dark:border-blue-800">
          <CardHeader className="pb-2 pt-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              AI-Suggested Vendor Ranking
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3">
            <div className="space-y-2">
              {sortedBids
                .filter(b => b.compositeScore != null)
                .map((bid, i) => (
                  <div key={bid.id} className={cn("flex items-center gap-3 p-2.5 rounded-lg border", i === 0 ? "border-green-300 bg-green-50/40 dark:bg-green-950/20 dark:border-green-700" : "border-border bg-muted/20")}>
                    <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                      i === 0 ? "bg-green-600 text-white" : i === 1 ? "bg-blue-600 text-white" : "bg-muted text-muted-foreground")}>
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">{bid.vendorName}</p>
                      <p className="text-xs text-muted-foreground">{bid.currency} {Number(bid.bidAmount).toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-primary">{Number(bid.compositeScore).toFixed(1)}</p>
                      <p className="text-xs text-muted-foreground">composite</p>
                    </div>
                    {bid.rank && bid.rank !== i + 1 && (
                      <Badge variant="outline" className="text-xs gap-1">
                        <Hash className="w-2.5 h-2.5" />Override: #{bid.rank}
                      </Badge>
                    )}
                  </div>
                ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2.5">Ranked by composite score (60% Technical + 40% Commercial). Manual rank overrides shown where set.</p>
          </CardContent>
        </Card>
      )}

      {/* Award Approval Panel */}
      {(selectedBidForAward || showAwardApproval) && (
        <AwardApprovalPanel
          tenderId={tId}
          awardApprovals={awardApprovals}
          selectedBidId={selectedBidForAward}
          selectedVendor={selectedBid?.vendorName ?? null}
          onAllApproved={() => { }}
        />
      )}

      {isLoading ? (
        <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}</div>
      ) : (bids ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <p className="text-sm text-muted-foreground">No bids registered yet. Use "Register Bid" to add vendor submissions.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {(bids ?? []).map(bid => {
            const aiRank = aiRankMap.get(bid.id);
            const manualRank = bid.rank;
            const displayRank = manualRank ?? aiRank;
            const isSelectedForAward = selectedBidForAward === bid.id;

            return (
              <Card key={bid.id} data-testid={`card-bid-${bid.id}`}
                className={cn(
                  bid.collusionFlag ? "border-red-300 dark:border-red-700" : bid.anomalyFlag ? "border-amber-300 dark:border-amber-700" : "",
                  isSelectedForAward && "ring-2 ring-amber-400 dark:ring-amber-600",
                )}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      {displayRank && (
                        <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                          displayRank === 1 ? "bg-green-600 text-white" : displayRank === 2 ? "bg-blue-600 text-white" : "bg-muted text-muted-foreground")}>
                          {displayRank}
                        </div>
                      )}
                      <CardTitle className="text-base">{bid.vendorName}</CardTitle>
                      {bid.vendorRef && <span className="text-xs text-muted-foreground">({bid.vendorRef})</span>}
                      {bid.status === "awarded" && <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />}
                      {manualRank && manualRank !== aiRank && (
                        <Badge variant="outline" className="text-xs text-amber-700 border-amber-400">Manual Rank #{manualRank}</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground">{bid.currency} {Number(bid.bidAmount).toLocaleString()}</span>
                      <StatusBadge status={bid.status} />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {bid.collusionFlag && (
                    <div className="flex items-start gap-2 p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                      <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-semibold text-red-700 dark:text-red-400">COLLUSION FLAG DETECTED</p>
                        <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">AI detected bid-rigging patterns. Escalate to procurement oversight before evaluation.</p>
                      </div>
                    </div>
                  )}
                  {bid.anomalyFlag && !bid.collusionFlag && (
                    <div className="flex items-start gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                      <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">ANOMALY DETECTED</p>
                        <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">{bid.anomalyFlag}</p>
                      </div>
                    </div>
                  )}

                  {/* Scores */}
                  {(bid.technicalScore != null || bid.commercialScore != null) && (
                    <div className="flex gap-4 text-sm flex-wrap">
                      {bid.technicalScore != null && (
                        <div><span className="text-muted-foreground">Technical: </span><span className="font-semibold">{Number(bid.technicalScore).toFixed(1)}/100</span></div>
                      )}
                      {bid.commercialScore != null && (
                        <div><span className="text-muted-foreground">Commercial: </span><span className="font-semibold">{Number(bid.commercialScore).toFixed(1)}/100</span></div>
                      )}
                      {bid.compositeScore != null && (
                        <div><span className="text-muted-foreground">Composite (60T+40C): </span><span className="font-bold text-primary">{Number(bid.compositeScore).toFixed(1)}/100</span></div>
                      )}
                      {aiRank && (
                        <div className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-blue-500" /><span className="text-muted-foreground">AI Rank: </span><span className="font-bold text-blue-600">#{aiRank}</span></div>
                      )}
                    </div>
                  )}

                  {bid.aiEvalSummary && <AiDraftPanel content={bid.aiEvalSummary} label="AI Evaluation Summary" />}

                  {/* Evaluation Inputs */}
                  {bid.status !== "awarded" && bid.status !== "rejected" && (
                    <div className="space-y-2 pt-1 border-t border-border">
                      <p className="text-xs font-medium text-muted-foreground pt-2">Score this bid</p>
                      <div className="flex flex-wrap gap-3">
                        <Input data-testid={`input-tech-score-${bid.id}`} type="number" placeholder="Technical score (0-100)"
                          className="w-48 text-sm" value={evalState[bid.id]?.technicalScore ?? ""}
                          onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], technicalScore: Number(e.target.value) } }))}
                          min={0} max={100} />
                        <Input data-testid={`input-comm-score-${bid.id}`} type="number" placeholder="Commercial score (0-100)"
                          className="w-48 text-sm" value={evalState[bid.id]?.commercialScore ?? ""}
                          onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], commercialScore: Number(e.target.value) } }))}
                          min={0} max={100} />
                        <Input data-testid={`input-rank-override-${bid.id}`} type="number" placeholder="Override rank (1=best)"
                          className="w-44 text-sm" value={evalState[bid.id]?.rank ?? ""}
                          onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], rank: e.target.value ? Number(e.target.value) : undefined } }))}
                          min={1} title="Manual rank override — overrides AI-suggested ranking" />
                      </div>
                      <Textarea data-testid={`textarea-eval-notes-${bid.id}`} placeholder="Evaluator notes (optional)..."
                        rows={2} value={evalState[bid.id]?.notes ?? ""}
                        onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], notes: e.target.value } }))} />
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline" data-testid={`button-save-eval-${bid.id}`} onClick={() => handleEvaluate(bid.id)} disabled={updateBid.isPending}>
                          Save Evaluation
                        </Button>
                        <Button
                          size="sm"
                          variant={isSelectedForAward ? "default" : "outline"}
                          className={cn("gap-1", isSelectedForAward ? "bg-amber-600 hover:bg-amber-700 border-amber-600" : "border-amber-400 text-amber-700 hover:bg-amber-50")}
                          onClick={() => {
                            setSelectedBidForAward(isSelectedForAward ? null : bid.id);
                            setShowAwardApproval(true);
                          }}
                          data-testid={`button-select-for-award-${bid.id}`}>
                          <Award className="w-3.5 h-3.5" />
                          {isSelectedForAward ? "Selected for Award" : "Select for Award"}
                        </Button>
                        {isSelectedForAward && allAwardApproved && (
                          <Button size="sm" className="gap-1 bg-green-700 hover:bg-green-800" data-testid={`button-award-${bid.id}`}
                            onClick={() => handleAward(bid.id)} disabled={awardTender.isPending}>
                            <Star className="w-3.5 h-3.5" />
                            {awardTender.isPending ? "Awarding..." : "Finalise Award"}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(bid.submittedAt), { addSuffix: true })}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
