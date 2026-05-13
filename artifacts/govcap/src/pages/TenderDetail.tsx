import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListBids, useSubmitBid, useUpdateBid, useAwardTender, getListBidsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, AlertTriangle, AlertCircle, Plus, Award, Star } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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

const bidSchema = z.object({
  vendorName: z.string().min(2),
  vendorRef: z.string().optional(),
  bidAmount: z.coerce.number().positive(),
  currency: z.string().default("USD"),
});
type BidForm = z.infer<typeof bidSchema>;

export default function TenderDetail() {
  const { tenderId } = useParams<{ tenderId: string }>();
  const tId = parseInt(tenderId, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [openBidDialog, setOpenBidDialog] = useState(false);
  const [evalState, setEvalState] = useState<Record<number, { technicalScore?: number; commercialScore?: number; notes?: string }>>({});

  const { data: bids, isLoading } = useListBids(tId);
  const submitBid = useSubmitBid();
  const updateBid = useUpdateBid();
  const awardTender = useAwardTender();

  const form = useForm<BidForm>({
    resolver: zodResolver(bidSchema),
    defaultValues: { vendorName: "", vendorRef: "", bidAmount: 0, currency: "USD" },
  });

  const onSubmitBid = (data: BidForm) => {
    submitBid.mutate(
      { tenderId: tId, data },
      {
        onSuccess: () => {
          toast({ title: "Bid registered", description: "AI anomaly detection completed." });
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
      { tenderId: tId, id: bidId, data: { status: "technical_eval", technicalScore: tech, commercialScore: comm, compositeScore: composite, evaluatorNotes: ev?.notes } },
      {
        onSuccess: () => {
          toast({ title: "Evaluation saved" });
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
        },
        onError: () => toast({ title: "Error", description: "Failed to award tender", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <Link href="/projects">
        <Button variant="ghost" size="sm" className="gap-2 -ml-2" data-testid="button-back">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
      </Link>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Tender — Bid Register & Evaluation</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Vendor submissions, AI anomaly detection, scoring and award</p>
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
                    <FormLabel>Vendor Name</FormLabel>
                    <FormControl><Input data-testid="input-vendor-name" placeholder="e.g. Consolidated Infrastructure Ltd" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="vendorRef" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor Reference</FormLabel>
                    <FormControl><Input data-testid="input-vendor-ref" placeholder="Registration/Tax ID" {...field} /></FormControl>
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
                          <SelectItem value="USD">USD</SelectItem>
                          <SelectItem value="EUR">EUR</SelectItem>
                          <SelectItem value="GBP">GBP</SelectItem>
                          <SelectItem value="NGN">NGN</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={submitBid.isPending} data-testid="button-submit-bid" className="flex-1">
                    {submitBid.isPending ? "Registering..." : "Register & Screen"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpenBidDialog(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}</div>
      ) : (bids ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <p className="text-sm text-muted-foreground">No bids registered yet. Register vendor submissions above.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {(bids ?? []).map(bid => (
            <Card key={bid.id} data-testid={`card-bid-${bid.id}`} className={bid.collusionFlag ? "border-red-300 dark:border-red-700" : bid.anomalyFlag ? "border-amber-300 dark:border-amber-700" : ""}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{bid.vendorName}</CardTitle>
                    {bid.vendorRef && <span className="text-xs text-muted-foreground">({bid.vendorRef})</span>}
                    {bid.status === "awarded" && <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">{bid.currency} {Number(bid.bidAmount).toLocaleString()}</span>
                    <StatusBadge status={bid.status} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Anomaly / Collusion Flags */}
                {bid.collusionFlag && (
                  <div className="flex items-start gap-2 p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-700 dark:text-red-400">COLLUSION FLAG DETECTED</p>
                      <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">AI has detected bid-rigging patterns. Escalate to procurement oversight.</p>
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
                  <div className="flex gap-4 text-sm">
                    {bid.technicalScore != null && (
                      <div><span className="text-muted-foreground">Technical: </span><span className="font-semibold">{Number(bid.technicalScore).toFixed(1)}/100</span></div>
                    )}
                    {bid.commercialScore != null && (
                      <div><span className="text-muted-foreground">Commercial: </span><span className="font-semibold">{Number(bid.commercialScore).toFixed(1)}/100</span></div>
                    )}
                    {bid.compositeScore != null && (
                      <div><span className="text-muted-foreground">Composite: </span><span className="font-bold text-primary">{Number(bid.compositeScore).toFixed(1)}/100</span></div>
                    )}
                  </div>
                )}

                {bid.aiEvalSummary && <AiDraftPanel content={bid.aiEvalSummary} label="AI Evaluation Summary" />}

                {/* Evaluation Inputs */}
                {bid.status !== "awarded" && bid.status !== "rejected" && (
                  <div className="space-y-2 pt-1 border-t border-border">
                    <p className="text-xs font-medium text-muted-foreground pt-2">Score this bid</p>
                    <div className="flex flex-wrap gap-3">
                      <Input
                        data-testid={`input-tech-score-${bid.id}`}
                        type="number"
                        placeholder="Technical score (0-100)"
                        className="w-48 text-sm"
                        value={evalState[bid.id]?.technicalScore ?? ""}
                        onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], technicalScore: Number(e.target.value) } }))}
                        min={0} max={100}
                      />
                      <Input
                        data-testid={`input-comm-score-${bid.id}`}
                        type="number"
                        placeholder="Commercial score (0-100)"
                        className="w-48 text-sm"
                        value={evalState[bid.id]?.commercialScore ?? ""}
                        onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], commercialScore: Number(e.target.value) } }))}
                        min={0} max={100}
                      />
                    </div>
                    <Textarea
                      data-testid={`textarea-eval-notes-${bid.id}`}
                      placeholder="Evaluator notes..."
                      rows={2}
                      value={evalState[bid.id]?.notes ?? ""}
                      onChange={e => setEvalState(prev => ({ ...prev, [bid.id]: { ...prev[bid.id], notes: e.target.value } }))}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" data-testid={`button-save-eval-${bid.id}`} onClick={() => handleEvaluate(bid.id)} disabled={updateBid.isPending}>
                        Save Evaluation
                      </Button>
                      <Button size="sm" className="gap-1 bg-green-700 hover:bg-green-800" data-testid={`button-award-${bid.id}`} onClick={() => handleAward(bid.id)} disabled={awardTender.isPending}>
                        <Award className="w-3.5 h-3.5" />
                        Award Tender
                      </Button>
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(bid.submittedAt), { addSuffix: true })}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
