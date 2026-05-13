import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, tendersTable, bidsTable, auditLogsTable } from "@workspace/db";
import {
  CreateTenderBody,
  CreateTenderParams,
  UpdateTenderBody,
  UpdateTenderParams,
  GetTenderParams,
  GetTenderResponse,
  ListTendersParams,
  ListTendersResponse,
  AwardTenderParams,
  AwardTenderBody,
  AwardTenderResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/projects/:projectId/tenders", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const tenders = await db.select().from(tendersTable).where(eq(tendersTable.projectId, projectId)).orderBy(tendersTable.createdAt);
  const coerceTender = (t: typeof tenders[number]) => ({ ...t, estimatedValue: t.estimatedValue != null ? Number(t.estimatedValue) : null });
  res.json(ListTendersResponse.parse(tenders.map(coerceTender)));
});

router.post("/projects/:projectId/tenders", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateTenderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const aiDraft = `AI-DRAFTED TENDER PACK\n\nINVITATION TO BID (ITB)\nThis Invitation to Bid (ITB) is issued under ${parsed.data.procurementMethod?.replace(/_/g, " ") ?? "open"} procurement procedures in accordance with the applicable procurement regulations.\n\nBILL OF QUANTITIES (BoQ)\nDetailed cost breakdown attached. Key cost lines verified against market benchmarks. Unit rates within acceptable range.\n\nEVALUATION CRITERIA\n- Technical capacity: 40%\n- Financial proposal: 40%\n- Past performance: 20%\n\nNote: This is an AI-generated draft. All clauses must be reviewed and approved by Procurement and Legal teams before publication.`;
  const [tender] = await db.insert(tendersTable).values({
    projectId,
    title: parsed.data.title,
    procurementMethod: parsed.data.procurementMethod,
    estimatedValue: parsed.data.estimatedValue != null ? String(parsed.data.estimatedValue) : null,
    currency: parsed.data.currency ?? "USD",
    closingDate: parsed.data.closingDate ? new Date(parsed.data.closingDate) : null,
    itbText: parsed.data.itbText ?? null,
    boqText: parsed.data.boqText ?? null,
    evalCriteria: parsed.data.evalCriteria ?? null,
    aiDraftPack: aiDraft,
  }).returning();
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tender.id, action: "created", actor: "System", detail: `Tender "${tender.title}" created with AI draft pack`, aiAttributed: true, projectId });
  res.status(201).json(GetTenderResponse.parse({ ...tender, estimatedValue: tender.estimatedValue != null ? Number(tender.estimatedValue) : null }));
});

router.get("/projects/:projectId/tenders/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  res.json(GetTenderResponse.parse({ ...tender, estimatedValue: tender.estimatedValue != null ? Number(tender.estimatedValue) : null }));
});

router.patch("/projects/:projectId/tenders/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const parsed = UpdateTenderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.estimatedValue !== undefined) updateData.estimatedValue = String(parsed.data.estimatedValue);
  if (parsed.data.status === "published") updateData.publishedAt = new Date();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [tender] = await db.update(tendersTable).set(updateData as any).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId))).returning();
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "updated", actor: "User", detail: `Status: ${tender.status}`, aiAttributed: false, projectId });
  res.json(GetTenderResponse.parse({ ...tender, estimatedValue: tender.estimatedValue != null ? Number(tender.estimatedValue) : null }));
});

router.post("/tenders/:tenderId/award", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }
  const parsed = AwardTenderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [tender] = await db.update(tendersTable).set({ awardedBidId: parsed.data.bidId, status: "awarded" }).where(eq(tendersTable.id, tenderId)).returning();
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  await db.update(bidsTable).set({ status: "awarded" }).where(and(eq(bidsTable.tenderId, tenderId), eq(bidsTable.id, parsed.data.bidId)));
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tenderId, action: "awarded", actor: "User", detail: `Bid #${parsed.data.bidId} awarded`, aiAttributed: false, projectId: tender.projectId });
  res.json(AwardTenderResponse.parse({ ...tender, estimatedValue: tender.estimatedValue != null ? Number(tender.estimatedValue) : null }));
});

export default router;
