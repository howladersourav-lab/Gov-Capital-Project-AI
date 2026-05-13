import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, reviewsTable, auditLogsTable } from "@workspace/db";
import {
  CreateReviewBody,
  CreateReviewParams,
  UpdateReviewBody,
  UpdateReviewParams,
  GetReviewParams,
  GetReviewResponse,
  ListProjectReviewsParams,
  ListProjectReviewsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/reviews", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const reviews = await db.select().from(reviewsTable).where(eq(reviewsTable.projectId, projectId)).orderBy(reviewsTable.reviewDate);
  const coerceReview = (r: typeof reviews[number]) => ({ ...r, physicalProgress: r.physicalProgress != null ? Number(r.physicalProgress) : null, financialProgress: r.financialProgress != null ? Number(r.financialProgress) : null, disbursementActual: r.disbursementActual != null ? Number(r.disbursementActual) : null, disbursementPlan: r.disbursementPlan != null ? Number(r.disbursementPlan) : null });
  res.json(ListProjectReviewsResponse.parse(reviews.map(coerceReview)));
});

router.post("/projects/:projectId/reviews", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateReviewBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const physProg = parsed.data.physicalProgress ?? 0;
  const finProg = parsed.data.financialProgress ?? 0;
  const aiReport = `AI-DRAFTED ${(parsed.data.type ?? "").toUpperCase()} REVIEW REPORT\n\nReview Date: ${parsed.data.reviewDate}\n\nEXECUTIVE SUMMARY\nPhysical progress stands at ${physProg}% against planned ${finProg}%. Financial utilisation is tracking ${physProg > finProg ? "ahead of" : "behind"} physical progress, indicating ${physProg > finProg ? "potential cost overrun risk" : "potential schedule slippage risk"}.\n\nKEY ISSUES\n${parsed.data.issues ?? "No critical issues identified in this review period."}\n\nRISKS\n${parsed.data.risks ?? "Risk register updated. Medium risk level maintained."}\n\nACTIONS REQUIRED\n${parsed.data.actions ?? "Continue monitoring disbursement against physical milestones."}\n\nFORECAST\nProject is forecast to complete within the current programme envelope subject to resolution of outstanding issues.\n\nNote: This is an AI-generated draft. Content must be verified by the project manager before submission.`;
  const reviewDateStr = typeof parsed.data.reviewDate === "string"
    ? parsed.data.reviewDate
    : (parsed.data.reviewDate as Date).toISOString().split("T")[0];
  const [review] = await db.insert(reviewsTable).values({
    projectId,
    type: parsed.data.type,
    reviewDate: reviewDateStr,
    physicalProgress: parsed.data.physicalProgress != null ? String(parsed.data.physicalProgress) : null,
    financialProgress: parsed.data.financialProgress != null ? String(parsed.data.financialProgress) : null,
    disbursementActual: parsed.data.disbursementActual != null ? String(parsed.data.disbursementActual) : null,
    disbursementPlan: parsed.data.disbursementPlan != null ? String(parsed.data.disbursementPlan) : null,
    issues: parsed.data.issues ?? null,
    risks: parsed.data.risks ?? null,
    actions: parsed.data.actions ?? null,
    aiDraftReport: aiReport,
  }).returning();
  await db.insert(auditLogsTable).values({ entity: "review", entityId: review.id, action: "created", actor: "System", detail: `${review.type} review for ${review.reviewDate}`, aiAttributed: true, projectId });
  res.status(201).json(GetReviewResponse.parse({ ...review, physicalProgress: review.physicalProgress != null ? Number(review.physicalProgress) : null, financialProgress: review.financialProgress != null ? Number(review.financialProgress) : null, disbursementActual: review.disbursementActual != null ? Number(review.disbursementActual) : null, disbursementPlan: review.disbursementPlan != null ? Number(review.disbursementPlan) : null }));
});

router.get("/projects/:projectId/reviews/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [review] = await db.select().from(reviewsTable).where(and(eq(reviewsTable.id, id), eq(reviewsTable.projectId, projectId)));
  if (!review) { res.status(404).json({ error: "Review not found" }); return; }
  res.json(GetReviewResponse.parse({ ...review, physicalProgress: review.physicalProgress != null ? Number(review.physicalProgress) : null, financialProgress: review.financialProgress != null ? Number(review.financialProgress) : null, disbursementActual: review.disbursementActual != null ? Number(review.disbursementActual) : null, disbursementPlan: review.disbursementPlan != null ? Number(review.disbursementPlan) : null }));
});

router.patch("/projects/:projectId/reviews/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const parsed = UpdateReviewBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.physicalProgress !== undefined) updateData.physicalProgress = String(parsed.data.physicalProgress);
  if (parsed.data.financialProgress !== undefined) updateData.financialProgress = String(parsed.data.financialProgress);
  if (parsed.data.disbursementActual !== undefined) updateData.disbursementActual = String(parsed.data.disbursementActual);
  if (parsed.data.disbursementPlan !== undefined) updateData.disbursementPlan = String(parsed.data.disbursementPlan);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [review] = await db.update(reviewsTable).set(updateData as any).where(and(eq(reviewsTable.id, id), eq(reviewsTable.projectId, projectId))).returning();
  if (!review) { res.status(404).json({ error: "Review not found" }); return; }
  res.json(GetReviewResponse.parse({ ...review, physicalProgress: review.physicalProgress != null ? Number(review.physicalProgress) : null, financialProgress: review.financialProgress != null ? Number(review.financialProgress) : null, disbursementActual: review.disbursementActual != null ? Number(review.disbursementActual) : null, disbursementPlan: review.disbursementPlan != null ? Number(review.disbursementPlan) : null }));
});

export default router;
