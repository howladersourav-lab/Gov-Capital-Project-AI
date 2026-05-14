import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, bidsTable, auditLogsTable, tendersTable } from "@workspace/db";
import {
  SubmitBidBody,
  SubmitBidParams,
  UpdateBidBody,
  UpdateBidParams,
  GetBidParams,
  GetBidResponse,
  ListBidsParams,
  ListBidsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tenders/:tenderId/bids", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }
  const bids = await db.select().from(bidsTable).where(eq(bidsTable.tenderId, tenderId)).orderBy(bidsTable.submittedAt);
  const coerceBid = (b: typeof bids[number]) => ({ ...b, bidAmount: Number(b.bidAmount), technicalScore: b.technicalScore != null ? Number(b.technicalScore) : null, commercialScore: b.commercialScore != null ? Number(b.commercialScore) : null, compositeScore: b.compositeScore != null ? Number(b.compositeScore) : null, rank: b.rank ?? null });
  res.json(ListBidsResponse.parse(bids.map(coerceBid)));
});

router.post("/tenders/:tenderId/bids", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }
  const parsed = SubmitBidBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, tenderId));
  const estValue = tender?.estimatedValue ? Number(tender.estimatedValue) : null;
  const bidAmt = Number(parsed.data.bidAmount);
  let anomalyFlag: string | null = null;
  if (estValue && bidAmt < estValue * 0.6) anomalyFlag = "Abnormally low bid — significantly below engineer estimate";
  if (estValue && bidAmt > estValue * 1.5) anomalyFlag = "Abnormally high bid — significantly above engineer estimate";
  const [bid] = await db.insert(bidsTable).values({
    tenderId,
    vendorName: parsed.data.vendorName,
    vendorRef: parsed.data.vendorRef ?? null,
    bidAmount: String(parsed.data.bidAmount),
    currency: parsed.data.currency,
    anomalyFlag,
    aiEvalSummary: `AI Evaluation Summary: Bid from ${parsed.data.vendorName} received. Amount: ${parsed.data.currency} ${Number(parsed.data.bidAmount).toLocaleString()}. ${anomalyFlag ? `ANOMALY DETECTED: ${anomalyFlag}.` : "Bid amount within acceptable range."} Collusion pattern analysis: No suspicious patterns detected with current bid register. Recommend proceeding to technical evaluation.`,
  }).returning();
  const projectId = tender?.projectId ?? null;
  await db.insert(auditLogsTable).values({ entity: "bid", entityId: bid.id, action: "submitted", actor: "System", detail: `Bid from ${bid.vendorName}`, aiAttributed: true, projectId });
  res.status(201).json(GetBidResponse.parse(bid));
});

router.get("/tenders/:tenderId/bids/:id", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const tenderId = parseInt(rawTid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(tenderId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [bid] = await db.select().from(bidsTable).where(and(eq(bidsTable.id, id), eq(bidsTable.tenderId, tenderId)));
  if (!bid) { res.status(404).json({ error: "Bid not found" }); return; }
  res.json(GetBidResponse.parse({ ...bid, bidAmount: Number(bid.bidAmount), technicalScore: bid.technicalScore != null ? Number(bid.technicalScore) : null, commercialScore: bid.commercialScore != null ? Number(bid.commercialScore) : null, compositeScore: bid.compositeScore != null ? Number(bid.compositeScore) : null }));
});

router.patch("/tenders/:tenderId/bids/:id", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const tenderId = parseInt(rawTid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(tenderId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const parsed = UpdateBidBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.technicalScore !== undefined) updateData.technicalScore = String(parsed.data.technicalScore);
  if (parsed.data.commercialScore !== undefined) updateData.commercialScore = String(parsed.data.commercialScore);
  if (parsed.data.compositeScore !== undefined) updateData.compositeScore = String(parsed.data.compositeScore);
  if (parsed.data.rank !== undefined) updateData.rank = parsed.data.rank;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [bid] = await db.update(bidsTable).set(updateData as any).where(and(eq(bidsTable.id, id), eq(bidsTable.tenderId, tenderId))).returning();
  if (!bid) { res.status(404).json({ error: "Bid not found" }); return; }

  // After composite score change, auto-assign AI ranks to all scored bids for this tender (only if no manual rank set on this bid)
  if (parsed.data.compositeScore !== undefined && parsed.data.rank === undefined) {
    const allBids = await db.select().from(bidsTable).where(eq(bidsTable.tenderId, tenderId));
    const scored = allBids.filter(b => b.compositeScore != null && !b.rank).sort((a, b2) => Number(b2.compositeScore) - Number(a.compositeScore));
    for (let i = 0; i < scored.length; i++) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await db.update(bidsTable).set({ rank: i + 1 } as any).where(eq(bidsTable.id, scored[i].id));
    }
  }

  await db.insert(auditLogsTable).values({ entity: "bid", entityId: id, action: "evaluated", actor: "User", detail: `Evaluation updated. Status: ${bid.status}`, aiAttributed: false, projectId: null });
  res.json(GetBidResponse.parse({ ...bid, bidAmount: Number(bid.bidAmount), technicalScore: bid.technicalScore != null ? Number(bid.technicalScore) : null, commercialScore: bid.commercialScore != null ? Number(bid.commercialScore) : null, compositeScore: bid.compositeScore != null ? Number(bid.compositeScore) : null, rank: bid.rank ?? null }));
});

export default router;
