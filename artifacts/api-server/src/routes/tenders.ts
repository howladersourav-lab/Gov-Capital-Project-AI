import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, tendersTable, bidsTable, auditLogsTable, tenderReviewsTable, projectDocumentsTable } from "@workspace/db";
import {
  CreateTenderBody,
  UpdateTenderBody,
  GetTenderResponse,
  ListTendersResponse,
  AwardTenderBody,
  AwardTenderResponse,
  SubmitTenderReviewBody,
  ListTenderReviewsResponse,
  SubmitTenderReviewResponse,
} from "@workspace/api-zod";

const REVIEW_TEAMS = ["procurement", "legal", "technical", "finance"] as const;

const router: IRouter = Router();

function coerceTender(t: typeof tendersTable.$inferSelect) {
  return { ...t, estimatedValue: t.estimatedValue != null ? Number(t.estimatedValue) : null };
}

router.get("/projects/:projectId/tenders", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const tenders = await db.select().from(tendersTable).where(eq(tendersTable.projectId, projectId)).orderBy(tendersTable.createdAt);
  res.json(ListTendersResponse.parse(tenders.map(coerceTender)));
});

router.post("/projects/:projectId/tenders", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const projectId = parseInt(rawPid, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid projectId" }); return; }
  const parsed = CreateTenderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const docs = await db.select().from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, projectId));
  const docSection = docs.length > 0
    ? `\n\nREFERENCE DOCUMENTS (${docs.length} file${docs.length > 1 ? "s" : ""} on record)\n${docs.map(d => `  • ${d.filename}${d.description ? ` — ${d.description}` : ""}`).join("\n")}\nAll specifications and technical requirements above are derived from these source documents. Bidders must obtain copies from the project authority.\n`
    : "";

  const method = parsed.data.procurementMethod?.replace(/_/g, " ") ?? "open competitive";
  const value = parsed.data.estimatedValue ? `USD ${Number(parsed.data.estimatedValue).toLocaleString()}` : "as per BoQ";

  const aiDraft = `════════════════════════════════════════════════════════════
AI-DRAFTED TENDER PACK — FOR INTERNAL REVIEW ONLY
Generated: ${new Date().toUTCString()}
Procurement Method: ${method.toUpperCase()}
Estimated Contract Value: ${value}
════════════════════════════════════════════════════════════
${docSection}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 1 — INVITATION TO BID (ITB)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This Invitation to Bid is issued under ${method} procurement procedures in strict accordance with applicable national procurement regulations and the financing agency's guidelines.

1.1 ELIGIBILITY: Bidders must be legally incorporated, not debarred, and possess proven experience in executing contracts of comparable scope. Joint ventures are permitted provided the lead partner holds at least 51% equity and all partners sign a JV agreement.

1.2 BID SECURITY: Each bidder shall furnish, as part of their bid, a Bid Security of not less than 2% of the bid price, valid for 28 days beyond bid validity.

1.3 BID VALIDITY: Bids must remain valid for 120 days from the submission deadline. Extension may be requested; refusal to extend will not forfeit the bid security.

1.4 OPENING: Bids will be opened publicly in the presence of bidder representatives who choose to attend, at the date and location stated in the Bidding Data Sheet.

1.5 CONFIDENTIALITY: After opening, information relating to the examination, clarification, and evaluation of bids shall not be disclosed to bidders until contract award.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 2 — BILL OF QUANTITIES (BoQ)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Note: Quantities below are indicative. Bidders are required to verify all quantities independently.

Item  Description                           Unit   Qty    Unit Rate   Amount
───────────────────────────────────────────────────────────────────────────────
1.0   Mobilisation & Site Preparation
  1.1 Site clearing & hoarding              LS      1      —           ___________
  1.2 Temporary facilities & services       LS      1      —           ___________
  1.3 Demobilisation & site reinstatement   LS      1      —           ___________

2.0   Civil & Structural Works
  2.1 Earthworks — cut and fill             m³    TBD      —           ___________
  2.2 Reinforced concrete foundations       m³    TBD      —           ___________
  2.3 Structural steelwork                  ton   TBD      —           ___________
  2.4 Masonry and finishing works           m²    TBD      —           ___________

3.0   Mechanical & Electrical
  3.1 Mechanical systems supply & install   LS      1      —           ___________
  3.2 Electrical systems supply & install   LS      1      —           ___________
  3.3 Instrumentation & controls            LS      1      —           ___________

4.0   Provisional Sums
  4.1 Contingency allowance (5%)            LS      1      —           ___________
  4.2 Day-works schedule                    LS      1      —           ___________

                                                     TOTAL BID PRICE   ___________

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 3 — EVALUATION CRITERIA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Evaluation will be conducted using a two-envelope, merit-point system:

STAGE 1 — TECHNICAL EVALUATION (60 points)
  a) Relevant experience — similar contracts last 10 years         20 pts
  b) Technical approach & methodology (incl. innovation)          15 pts
  c) Key personnel qualifications & availability                   15 pts
  d) Equipment & resource mobilisation plan                        10 pts

STAGE 2 — FINANCIAL EVALUATION (40 points)
  a) Competitiveness of total bid price vs. estimate               25 pts
  b) Unit rate reasonableness (BoQ line-item audit)                10 pts
  c) Payment schedule and cash-flow alignment                       5 pts

MINIMUM QUALIFYING SCORE: 70 / 100 combined. Bids scoring below 42 on the technical stage will not proceed to financial evaluation.

CONTRACT AWARD: Subject to no-objection from financing authority, the contract will be awarded to the responsive bidder with the highest combined score.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
REQUIRED ATTACHMENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  □  Certificate of Incorporation / Registration
  □  Audited financial statements (last 3 years)
  □  Tax clearance certificate
  □  List of similar completed contracts with employer references
  □  CVs of proposed key personnel
  □  Equipment ownership / lease certificates
  □  Signed bid form and price schedules
  □  Bid security (bank guarantee or certified cheque)
  □  Power of Attorney (if signing authority is delegated)

────────────────────────────────────────────────────────────
⚠  This is an AI-generated draft. All clauses, quantities, and
   criteria must be reviewed and approved by Procurement, Legal,
   Technical, and Finance teams before external publication.
────────────────────────────────────────────────────────────`;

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

  const docNote = docs.length > 0 ? `; enriched from ${docs.length} project document(s)` : "";
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tender.id, action: "created", actor: "System", detail: `Tender "${tender.title}" created with AI draft pack${docNote}`, aiAttributed: true, projectId });
  res.status(201).json(GetTenderResponse.parse(coerceTender(tender)));
});

router.get("/projects/:projectId/tenders/:id", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  res.json(GetTenderResponse.parse(coerceTender(tender)));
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
  res.json(GetTenderResponse.parse(coerceTender(tender)));
});

router.post("/projects/:projectId/tenders/:id/submit-for-review", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  if (!["draft", "under_review"].includes(tender.status)) {
    res.status(400).json({ error: `Tender is in "${tender.status}" status and cannot be submitted for review` });
    return;
  }

  await db.delete(tenderReviewsTable).where(eq(tenderReviewsTable.tenderId, id));
  await db.insert(tenderReviewsTable).values(
    REVIEW_TEAMS.map(role => ({ tenderId: id, teamRole: role, status: "pending" }))
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(tendersTable).set({ status: "under_review" } as any).where(eq(tendersTable.id, id)).returning();
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "submitted_for_review", actor: "User", detail: `Tender "${tender.title}" submitted for multi-team review (Procurement, Legal, Technical, Finance)`, aiAttributed: false, projectId });
  res.json(GetTenderResponse.parse(coerceTender(updated)));
});

router.get("/projects/:projectId/tenders/:id/reviews", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid tender id" }); return; }
  const reviews = await db.select().from(tenderReviewsTable).where(eq(tenderReviewsTable.tenderId, id)).orderBy(tenderReviewsTable.teamRole);
  res.json(ListTenderReviewsResponse.parse(reviews));
});

router.post("/projects/:projectId/tenders/:id/reviews", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }

  const parsed = SubmitTenderReviewBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select().from(tenderReviewsTable).where(and(eq(tenderReviewsTable.tenderId, id), eq(tenderReviewsTable.teamRole, parsed.data.teamRole)));
  if (!existing) { res.status(404).json({ error: `No review slot found for team "${parsed.data.teamRole}"` }); return; }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [review] = await db.update(tenderReviewsTable).set({ status: parsed.data.status, comments: parsed.data.comments ?? null, reviewedBy: parsed.data.reviewedBy ?? null, reviewedAt: new Date() } as any).where(eq(tenderReviewsTable.id, existing.id)).returning();

  const allReviews = await db.select().from(tenderReviewsTable).where(eq(tenderReviewsTable.tenderId, id));
  const allApproved = allReviews.every(r => r.status === "approved");
  const anyRejected = allReviews.some(r => r.status === "rejected");

  let newTenderStatus: string | null = null;
  if (allApproved) newTenderStatus = "approved";
  else if (anyRejected) newTenderStatus = "draft";

  if (newTenderStatus) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.update(tendersTable).set({ status: newTenderStatus } as any).where(eq(tendersTable.id, id));
  }

  const action = parsed.data.status === "approved" ? "review_approved" : "review_rejected";
  const detail = `${parsed.data.teamRole} team ${parsed.data.status} the tender${parsed.data.reviewedBy ? ` (reviewer: ${parsed.data.reviewedBy})` : ""}${newTenderStatus === "approved" ? " — all teams approved, tender ready for portal publication" : newTenderStatus === "draft" ? " — tender returned to draft for revision" : ""}`;
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action, actor: parsed.data.reviewedBy ?? "User", detail, aiAttributed: false, projectId });

  res.json(SubmitTenderReviewResponse.parse(review));
});

router.post("/projects/:projectId/tenders/:id/publish-to-portal", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  if (tender.status !== "approved") {
    res.status(400).json({ error: "Tender must be fully approved by all review teams before publishing to portal" });
    return;
  }

  const year = new Date().getFullYear();
  const portalRef = `GCP-${year}-T${String(id).padStart(4, "0")}`;
  const now = new Date();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(tendersTable).set({ status: "published", publishedAt: now, portalRef, portalPublishedAt: now } as any).where(eq(tendersTable.id, id)).returning();
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "published_to_portal", actor: "User", detail: `Tender "${tender.title}" published to external tender portal — Ref: ${portalRef}`, aiAttributed: false, projectId });
  res.json(GetTenderResponse.parse(coerceTender(updated)));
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
  res.json(AwardTenderResponse.parse(coerceTender(tender)));
});

export default router;
