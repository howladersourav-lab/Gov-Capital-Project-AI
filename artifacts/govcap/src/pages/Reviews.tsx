import { useState } from "react";
import { useParams, Link } from "wouter";
import { useListProjectReviews, useGetProject, useCreateReview, useUpdateReview, getListProjectReviewsQueryKey, getGetProjectQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, BarChart3, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { AiDraftPanel } from "@/components/AiDraftPanel";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";

const reviewSchema = z.object({
  type: z.string().min(1),
  reviewDate: z.string().min(1),
  physicalProgress: z.coerce.number().min(0).max(100).optional(),
  financialProgress: z.coerce.number().min(0).max(100).optional(),
  disbursementActual: z.coerce.number().optional(),
  disbursementPlan: z.coerce.number().optional(),
  issues: z.string().optional(),
  risks: z.string().optional(),
  actions: z.string().optional(),
});
type ReviewForm = z.infer<typeof reviewSchema>;

const TYPE_LABELS: Record<string, string> = { weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly" };

export default function Reviews() {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id, 10);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: reviews, isLoading } = useListProjectReviews(projectId);
  const createReview = useCreateReview();
  const updateReview = useUpdateReview();

  const form = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { type: "monthly", reviewDate: new Date().toISOString().split("T")[0] },
  });

  const onSubmit = (data: ReviewForm) => {
    createReview.mutate(
      { projectId, data: { ...data, physicalProgress: data.physicalProgress, financialProgress: data.financialProgress } },
      {
        onSuccess: () => {
          toast({ title: "Review created", description: "AI report draft generated." });
          qc.invalidateQueries({ queryKey: getListProjectReviewsQueryKey(projectId) });
          setOpen(false);
          form.reset();
        },
        onError: () => toast({ title: "Error", description: "Failed to create review", variant: "destructive" }),
      }
    );
  };

  const handleApprove = (reviewId: number) => {
    updateReview.mutate(
      { projectId, id: reviewId, data: { status: "approved" } },
      {
        onSuccess: () => { toast({ title: "Review approved" }); qc.invalidateQueries({ queryKey: getListProjectReviewsQueryKey(projectId) }); },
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
          <h1 className="text-xl font-bold text-foreground">Periodic Reviews</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Weekly, Monthly, and Quarterly oversight reports</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-review" className="gap-2"><Plus className="w-4 h-4" />New Review</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Create Periodic Review</DialogTitle></DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="type" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Review Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger data-testid="select-review-type"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="reviewDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Review Date</FormLabel>
                      <FormControl><Input data-testid="input-review-date" type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <FormField control={form.control} name="physicalProgress" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Physical Progress (%)</FormLabel>
                      <FormControl><Input data-testid="input-physical-progress" type="number" min={0} max={100} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="financialProgress" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Financial Progress (%)</FormLabel>
                      <FormControl><Input data-testid="input-financial-progress" type="number" min={0} max={100} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="issues" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issues</FormLabel>
                    <FormControl><Textarea data-testid="textarea-issues" rows={2} placeholder="Key issues this period..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="risks" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Risks</FormLabel>
                    <FormControl><Textarea data-testid="textarea-risks" rows={2} placeholder="Risks and mitigations..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <FormField control={form.control} name="actions" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Actions Required</FormLabel>
                    <FormControl><Textarea data-testid="textarea-actions" rows={2} placeholder="Action items for this period..." {...field} /></FormControl>
                  </FormItem>
                )} />
                <div className="flex gap-3 pt-1">
                  <Button type="submit" disabled={createReview.isPending} data-testid="button-submit-review" className="flex-1">
                    {createReview.isPending ? "Creating..." : "Create & Draft Report"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}</div>
      ) : (reviews ?? []).length === 0 ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center">
            <BarChart3 className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No reviews yet. Create a periodic review to generate an AI-drafted report.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {(reviews ?? []).map(review => (
            <Card key={review.id} data-testid={`card-review-${review.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{TYPE_LABELS[review.type] ?? review.type} Review</CardTitle>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="w-3.5 h-3.5" />
                      {review.reviewDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={review.status} />
                    {review.status === "submitted" && (
                      <Button size="sm" variant="outline" data-testid={`button-approve-review-${review.id}`} onClick={() => handleApprove(review.id)} disabled={updateReview.isPending}>Approve</Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {(review.physicalProgress != null || review.financialProgress != null) && (
                  <div className="grid grid-cols-2 gap-4">
                    {review.physicalProgress != null && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Physical Progress</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-blue-600 rounded-full" style={{ width: `${review.physicalProgress}%` }} />
                          </div>
                          <span className="text-xs font-semibold">{Number(review.physicalProgress).toFixed(0)}%</span>
                        </div>
                      </div>
                    )}
                    {review.financialProgress != null && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Financial Progress</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-green-600 rounded-full" style={{ width: `${review.financialProgress}%` }} />
                          </div>
                          <span className="text-xs font-semibold">{Number(review.financialProgress).toFixed(0)}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {review.issues && <div><p className="text-xs font-medium text-muted-foreground">Issues</p><p className="text-sm mt-1">{review.issues}</p></div>}
                {review.risks && <div><p className="text-xs font-medium text-muted-foreground">Risks</p><p className="text-sm mt-1">{review.risks}</p></div>}
                {review.aiDraftReport && <AiDraftPanel content={review.aiDraftReport} label={`AI ${TYPE_LABELS[review.type]} Review Draft`} />}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
