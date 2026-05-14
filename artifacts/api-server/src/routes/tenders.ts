import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, tendersTable, bidsTable, auditLogsTable, tenderReviewsTable, projectDocumentsTable, projectsTable, tenderAddendumsTable, masterDataTable } from "@workspace/db";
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
  ListTenderAddendumsResponse,
  UploadTenderAddendumBody,
  DeleteTenderAddendumParams,
} from "@workspace/api-zod";

const REVIEW_TEAMS = ["operations", "finance", "technical"] as const;

const router: IRouter = Router();

function coerceTender(t: typeof tendersTable.$inferSelect) {
  return { ...t, estimatedValue: t.estimatedValue != null ? Number(t.estimatedValue) : null };
}

function formatINR(amount: number): string {
  if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(2)} Crore`;
  if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(2)} Lakh`;
  return `₹${amount.toLocaleString("en-IN")}`;
}

function buildIndianGovtTenderPack(params: {
  title: string;
  procurementMethod: string;
  estimatedValue: number | null;
  currency: string;
  closingDate: string | null;
  tenderId: number;
  projectTitle: string;
  agency: string;
  sector: string;
  location: string;
  docs: Array<{ filename: string; description?: string | null }>;
  templateContent?: string | null;
}): string {
  const { title, procurementMethod, estimatedValue, currency, tenderId, projectTitle, agency, sector, location, docs, closingDate, templateContent } = params;

  const nitNo = `${agency.substring(0, 3).toUpperCase()}/NIT/${new Date().getFullYear()}-${String(new Date().getFullYear() + 1).slice(2)}/${String(tenderId).padStart(3, "0")}`;
  const method = procurementMethod.replace(/_/g, " ").toUpperCase();
  const isINR = currency === "INR" || currency === "₹";
  const valueStr = estimatedValue
    ? (isINR ? formatINR(estimatedValue) : `${currency} ${estimatedValue.toLocaleString()}`)
    : "As per Schedule of Quantities";
  const emd = estimatedValue ? (isINR ? formatINR(Math.min(estimatedValue * 0.02, 20000000)) : `${currency} ${(estimatedValue * 0.02).toLocaleString()}`) : "2% of Bid Value";
  const integrityPact = estimatedValue && (isINR ? estimatedValue >= 1e7 : false) ? "Yes (mandatory for contracts ≥ ₹1 Crore)" : "Not applicable";
  const closingStr = closingDate ? new Date(closingDate).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" }) : "As notified on CPPP";
  const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

  const docSection = docs.length > 0
    ? `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 0 — REFERENCE PROJECT DOCUMENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The following project documents are referenced in the preparation of this NIT and are available for inspection at the office of ${agency}:

${docs.map((d, i) => `  ${i + 1}. ${d.filename}${d.description ? `\n     ${d.description}` : ""}`).join("\n")}

Prospective bidders are advised to study these documents before submitting their bids.

`
    : "";

  return `════════════════════════════════════════════════════════════
GOVERNMENT OF INDIA
${agency.toUpperCase()}
════════════════════════════════════════════════════════════

⚠  AI-DRAFTED — FOR INTERNAL REVIEW ONLY
   Not for public release until approved by Procurement,
   Legal, Technical & Finance teams and issued through CPPP

════════════════════════════════════════════════════════════
NOTICE INVITING TENDER (NIT)
════════════════════════════════════════════════════════════

NIT No.          : ${nitNo}
Date of Issue    : ${today}
Procurement Mode : ${method} (e-Procurement)
Portal           : Central Public Procurement Portal (CPPP)
                   www.eprocure.gov.in
Sector           : ${sector}
Location         : ${location}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
NAME OF WORK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"${title}"
Project: ${projectTitle}

Estimated Cost Put to Tender : ${valueStr}
Earnest Money Deposit (EMD)  : ${emd}
Period of Completion         : As per Schedule of Work
Last Date for Bid Submission : ${closingStr}
Integrity Pact               : ${integrityPact}

${docSection}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 1 — INSTRUCTIONS TO BIDDERS (ITB)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[As per General Financial Rules (GFR) 2017 — Rule 149 & 160]

1.1  ELIGIBILITY CRITERIA

  (a) The bidder must be a registered firm/company/entity legally
      constituted under applicable Indian law.

  (b) The bidder must not be blacklisted/debarred by any Central
      Government Ministry, State Government, or PSU.

  (c) Financial Qualification:
      — Minimum Average Annual Turnover: ${estimatedValue ? (isINR ? formatINR(estimatedValue * 0.3) : `${currency} ${(estimatedValue * 0.3).toLocaleString()}`) : "30% of Estimated Cost"} (last 3 financial years)
      — Net Worth must be positive in last audited financial year.

  (d) Technical Qualification:
      — Satisfactory completion of at least one similar work of value
        not less than ${estimatedValue ? (isINR ? formatINR(estimatedValue * 0.8) : `${currency} ${(estimatedValue * 0.8).toLocaleString()}`) : "80% of Estimated Cost"} in the last 7 years;
        OR two similar works each costing not less than ${estimatedValue ? (isINR ? formatINR(estimatedValue * 0.5) : `${currency} ${(estimatedValue * 0.5).toLocaleString()}`) : "50% of Estimated Cost"}.

  (e) Make in India: Preference shall be given to domestically
      manufactured goods/services as per Public Procurement
      (Preference to Make in India) Order, 2017 and amendments thereof.

  (f) MSME Preference: Registered Micro and Small Enterprises (MSEs)
      shall be eligible for benefits as per Public Procurement Policy
      for Micro and Small Enterprises (MSEs) Order, 2012.

1.2  EARNEST MONEY DEPOSIT (EMD)

  Amount : ${emd}
  Mode   : Demand Draft / Banker's Cheque / Bank Guarantee / Online
           NEFT-RTGS to the designated account of ${agency}.
  
  EMD exemption: MSEs registered with NSIC/Udyam are exempt from
  depositing EMD up to the monetary limit registered with NSIC.
  Startup entities recognised by DPIIT are also exempt.

1.3  BID SECURITY DECLARATION (BSD)

  In lieu of EMD, bidders may submit a Bid Security Declaration as
  per OM No. F.9/4/2020-PPD dated 12.11.2020 of MoF (DoE).

1.4  BID VALIDITY

  Bids shall remain valid for a period of 180 (One Hundred and Eighty)
  days from the last date of submission of bids. Extension may be
  sought; bidders have the right to refuse without forfeiture.

1.5  e-PROCUREMENT (MANDATORY)

  All bids shall be submitted EXCLUSIVELY through the Central Public
  Procurement Portal (CPPP) at www.eprocure.gov.in. Physical/manual
  bids shall NOT be accepted.

  Bidders must possess a valid Class-III Digital Signature Certificate
  (DSC) issued by a Certifying Authority authorised by CCA, India.

  Helpdesk: 1800-3070-2232 (Toll Free) | support-eprocure@gov.in

1.6  BID OPENING

  Technical bids shall be opened online on the CPPP portal on the
  scheduled date in the presence of bidder representatives who may
  log in to the portal. Financial bids of only technically qualified
  bidders shall be opened subsequently.

1.7  INTEGRITY PACT${integrityPact !== "Not applicable" ? `

  As per CVC guidelines, an Integrity Pact shall be executed between
  ${agency} and every bidder. The Integrity Pact proforma is annexed
  to this bid document. Non-submission of signed Integrity Pact shall
  render the bid non-responsive.` : "\n  Not applicable for this contract value."}

1.8  CONFLICT OF INTEREST

  Bidders found to have a conflict of interest with other bidders
  or with the Employer shall be disqualified. Related parties (as per
  Companies Act 2013) must disclose such relationships.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 2 — SCHEDULE OF QUANTITIES / BILL OF QUANTITIES (BoQ)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[CPWD / PWD Standard Format — Item Rate Contract]

Name of Work: ${title}
Estimated Cost: ${valueStr}

Note: Quantities are indicative. Bidders must verify independently.
All items are subject to IS Codes and CPWD Specifications.

S.No  Description of Item           Unit  Qty.  Rate(₹)  Amount(₹)
──────────────────────────────────────────────────────────────────────

PART A — CIVIL WORKS
A1    Site preparation & clearing    Ha   TBD    ——       __________
A2    Earthwork in excavation        Cum  TBD    ——       __________
A3    PCC M15 (1:2:4)               Cum  TBD    ——       __________
A4    RCC M25 incl. shuttering      Cum  TBD    ——       __________
A5    Brick masonry 1:6 CM          Cum  TBD    ——       __________
A6    Plaster 12mm 1:6 CM           Sqm  TBD    ——       __________
A7    Flooring & finishing           Sqm  TBD    ——       __________
                                    Sub-total (A)        __________

PART B — STRUCTURAL / SPECIALISED WORKS
B1    Structural steel fabrication   MT   TBD    ——       __________
B2    Roofing / cladding             Sqm  TBD    ——       __________
B3    Doors, windows & glazing       Nos  TBD    ——       __________
                                    Sub-total (B)        __________

PART C — MECHANICAL, ELECTRICAL & PLUMBING (MEP)
C1    Water supply & plumbing        LS   1      ——       __________
C2    Internal electrification       LS   1      ——       __________
C3    Firefighting system            LS   1      ——       __________
C4    HVAC / ventilation             LS   1      ——       __________
                                    Sub-total (C)        __________

PART D — EXTERNAL DEVELOPMENT
D1    Roads, paths & paving          Sqm  TBD    ——       __________
D2    Landscaping & plantation        LS   1      ——       __________
D3    External electrification        LS   1      ——       __________
D4    Boundary wall & gate           Rmt  TBD    ——       __________
                                    Sub-total (D)        __________

──────────────────────────────────────────────────────────────────────
                           GROSS TOTAL (A+B+C+D)        __________
      GST @ applicable rate (to be quoted separately)   __________
                           TOTAL BID VALUE               __________
──────────────────────────────────────────────────────────────────────

Note: Rates shall be inclusive of all taxes except GST. GST shall
be reimbursed at actuals on submission of valid tax invoice.
Input Tax Credit (ITC) availed by the contractor shall be deducted.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 3 — EVALUATION CRITERIA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[Two-Envelope / Two-Stage Bidding System as per GFR 2017]

STAGE 1 — TECHNICAL BID (Pass/Fail)

  Documents to be submitted in Envelope-I (Technical Bid):
  □ Certificate of Incorporation / Partnership Deed
  □ GST Registration Certificate (GSTIN)
  □ PAN Card
  □ MSME/Udyam Registration Certificate (if applicable)
  □ Valid EPF & ESIC Registration
  □ Audited Balance Sheets & P&L (last 3 years)
  □ Work Experience Certificates from competent authority
  □ Solvency Certificate from Nationalised/Scheduled Bank
  □ Declaration of No Black-listing / Debarment
  □ Integrity Pact (duly signed by authorised signatory)
  □ Make in India declaration (if claiming preference)
  □ Power of Attorney for authorised signatory

  Minimum Qualifying Criteria: All mandatory documents must be
  submitted. Non-compliance renders the bid non-responsive.

STAGE 2 — FINANCIAL BID (Envelope-II / Price Bid)

  Award Basis: LOWEST QUOTED (L1) from technically qualified
  and responsive bidders, subject to:
  
  (a) Reasonableness of rates: Rates shall be analysed against
      DSR (Delhi Schedule of Rates) / State PWD Schedule / Market
      rates. L1 rates exceeding 10% below estimate shall require
      detailed rate analysis before acceptance.
  
  (b) Abnormally Low Bids (ALB): As per Rule 175 of GFR 2017,
      bids found to be abnormally low shall be scrutinised for
      adequacy of rates. If unsatisfactory, the bid may be rejected.
  
  (c) Negotiations: As per CVC guidelines, negotiations with L1
      shall be conducted only in exceptional and documented cases.
      Counter-offers to L2/L3 are strictly prohibited.
  
  (d) No-Objection: Award is subject to receiving no-objection
      from the competent financial authority as per DFP (Delegation
      of Financial Powers) of ${agency}.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 4 — CONTRACT CONDITIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

4.1  PERFORMANCE SECURITY
     5% (Five Percent) of Contract Value
     Mode: Bank Guarantee from a Scheduled Bank in India
     Valid for: Contract period + 60 days after DLP expiry

4.2  DEFECT LIABILITY PERIOD (DLP)
     12 (Twelve) months from the date of Virtual Completion
     Certificate (extendable at Employer's discretion)

4.3  PAYMENT TERMS
     — Mobilisation advance: Up to 10% against BG (if applicable)
     — Running Account (RA) Bills: Monthly, certified by Engineer-in-Charge
     — Final Bill: Within 90 days of completion
     — Retention: 5% of each RA bill; released after DLP
     — All payments subject to deduction of TDS as per Income Tax Act

4.4  PRICE VARIATION CLAUSE (PVC)
     Applicable for contracts > 12 months (as per MoF OM F.1/17/2011-PPD).
     Indices: CPWD/RBI indices as applicable.

4.5  LIQUIDATED DAMAGES (LD)
     0.5% of Contract Value per week of delay; maximum 10% of
     Contract Value. LD shall be recovered without prejudice to
     any other remedies available to the Employer.

4.6  DISPUTE RESOLUTION
     (a) Engineer's Decision → (b) DAB (Dispute Adjudication Board)
         → (c) Arbitration as per the Arbitration and Conciliation
         Act, 1996 (as amended by Act 33 of 2019). Venue: ${location || "New Delhi"}.

4.7  APPLICABLE LAW
     Laws of India. Jurisdiction: Courts of ${location || "New Delhi"}.

4.8  FORCE MAJEURE
     As per standard CPWD conditions and applicable Indian law.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 5 — SPECIAL CONDITIONS & COMPLIANCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

5.1  MAKE IN INDIA (Class I / Class II Local Supplier)
     Per Public Procurement (Preference to Make in India) Order 2017
     and Ministry of ${sector} nodal ministry orders. Local content
     requirements and self-certification format to be submitted.

5.2  SUBCONTRACTING
     Permitted up to 25% of contract value with prior written
     approval of Engineer-in-Charge. Core activities shall not
     be subcontracted.

5.3  ENVIRONMENT & SAFETY
     Contractor shall comply with Environment Protection Act 1986,
     Building & Construction Workers Act 1996, BOCW Cess Act 1996.
     Mandatory: Safety officer, first-aid facility, PPE for workers.

5.4  LABOUR COMPLIANCE
     Compliance with Contract Labour (R&A) Act 1970, Minimum Wages
     Act 1948, ESI Act 1948, EPF & MP Act 1952, Payment of Wages
     Act 1936 is mandatory.

5.5  QUALITY ASSURANCE
     All materials shall conform to relevant Bureau of Indian
     Standards (BIS) specifications. Third-party quality audit
     may be mandated at employer's discretion.

5.6  BANNED ENTITIES (CHINA CLAUSE)
     As per MoF OM dated 23.07.2020, any country sharing land
     border with India is restricted. Bidders from such countries
     require prior political clearance. All equipment and
     materials must be from non-restricted countries.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 6 — KEY DATES (INDICATIVE)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  NIT Publication on CPPP            : ${today}
  Pre-Bid Conference                  : As notified on CPPP
  Last Date for Seeking Clarification : As notified on CPPP
  Last Date for Bid Submission        : ${closingStr}
  Technical Bid Opening               : ${closingStr} (or next working day)
  Financial Bid Opening               : After technical evaluation
  Award of Work (Target)              : Within 45 days of bid opening

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
FOR OFFICE USE — APPROVALS REQUIRED BEFORE PUBLICATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  □ Operations Team  — Verify implementation scope & project readiness
  □ Finance Team     — Verify budget availability, EMD, & PVC terms
  □ Technical Team   — Verify BoQ quantities, specifications & DLP

────────────────────────────────────────────────────────────
⚠  This document has been auto-drafted by the GovCap AI
   system. It is a WORKING DRAFT and must be reviewed and
   approved by all three teams above before publication on
   CPPP (www.eprocure.gov.in).
   Reference: GFR 2017, CVC Guidelines, CPWD Manual.
────────────────────────────────────────────────────────────${templateContent ? `

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 7 — MASTER TEMPLATE (Organisation Standard Clauses)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
The following standard clauses from the organisation's approved tender
template are incorporated into this NIT by reference:

${templateContent}` : ""}`;
}

// ── Routes ────────────────────────────────────────────────────────────────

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

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  const docs = await db.select({ filename: projectDocumentsTable.filename, description: projectDocumentsTable.description })
    .from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, projectId));

  let templateContent: string | null = null;
  if (parsed.data.templateId) {
    const [tmpl] = await db.select().from(masterDataTable).where(eq(masterDataTable.id, parsed.data.templateId));
    const meta = tmpl?.metadata as Record<string, unknown> | null;
    if (meta?.content && typeof meta.content === "string") templateContent = meta.content;
  }

  const [tender] = await db.insert(tendersTable).values({
    projectId,
    title: parsed.data.title,
    procurementMethod: parsed.data.procurementMethod,
    estimatedValue: parsed.data.estimatedValue != null ? String(parsed.data.estimatedValue) : null,
    currency: parsed.data.currency ?? "INR",
    closingDate: parsed.data.closingDate ? new Date(parsed.data.closingDate) : null,
    itbText: parsed.data.itbText ?? null,
    boqText: parsed.data.boqText ?? null,
    evalCriteria: parsed.data.evalCriteria ?? null,
    aiDraftPack: "",
  }).returning();

  const aiDraft = buildIndianGovtTenderPack({
    title: parsed.data.title,
    procurementMethod: parsed.data.procurementMethod,
    estimatedValue: parsed.data.estimatedValue ?? null,
    currency: parsed.data.currency ?? "INR",
    closingDate: parsed.data.closingDate ? String(parsed.data.closingDate) : null,
    tenderId: tender.id,
    projectTitle: project?.title ?? "Capital Project",
    agency: project?.implementingAgency ?? "Government Department",
    sector: project?.sector ?? "Infrastructure",
    location: project?.location ?? "India",
    docs,
    templateContent,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(tendersTable).set({ aiDraftPack: aiDraft } as any).where(eq(tendersTable.id, tender.id)).returning();

  const docNote = docs.length > 0 ? `; enriched from ${docs.length} project document(s)` : "";
  const tmplNote = templateContent ? "; based on master-data template" : "";
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tender.id, action: "created", actor: "System", detail: `NIT "${tender.title}" created with AI draft (Indian Govt. format${docNote}${tmplNote})`, aiAttributed: true, projectId });
  res.status(201).json(GetTenderResponse.parse(coerceTender(updated)));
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
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "submitted_for_review", actor: "User", detail: `NIT "${tender.title}" submitted for multi-team review (Operations, Finance, Technical) per GFR 2017`, aiAttributed: false, projectId });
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
  const detail = `${parsed.data.teamRole} team ${parsed.data.status} the NIT${parsed.data.reviewedBy ? ` (reviewer: ${parsed.data.reviewedBy})` : ""}${newTenderStatus === "approved" ? " — all teams cleared; ready for CPPP publication" : newTenderStatus === "draft" ? " — NIT returned to draft for revision" : ""}`;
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
    res.status(400).json({ error: "NIT must be fully approved by all review teams before publishing to CPPP portal" });
    return;
  }

  const year = new Date().getFullYear();
  const portalRef = `CPPP/NIT/${year}/${String(id).padStart(6, "0")}`;
  const now = new Date();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(tendersTable).set({ status: "published", publishedAt: now, portalRef, portalPublishedAt: now } as any).where(eq(tendersTable.id, id)).returning();
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "published_to_portal", actor: "User", detail: `NIT "${tender.title}" published to CPPP (www.eprocure.gov.in) — Ref: ${portalRef}`, aiAttributed: false, projectId });
  res.json(GetTenderResponse.parse(coerceTender(updated)));
});

// ── Award Approval sign-off ───────────────────────────────────────────────

router.post("/projects/:projectId/tenders/:id/award-approval", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }

  const { department, approvedBy, comments, approved } = req.body as { department: string; approvedBy: string; comments?: string; approved: boolean };
  const AWARD_DEPTS = ["operations", "finance", "technical"] as const;
  if (!AWARD_DEPTS.includes(department as typeof AWARD_DEPTS[number])) {
    res.status(400).json({ error: "Invalid department. Must be: operations, finance, technical" }); return;
  }

  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const existing = (tender.awardApprovals as Record<string, unknown> | null) ?? {};
  const updated: Record<string, unknown> = {
    ...existing,
    [department]: { approvedBy, comments: comments ?? null, approved, signedAt: new Date().toISOString() },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updatedTender] = await db.update(tendersTable).set({ awardApprovals: updated } as any).where(eq(tendersTable.id, id)).returning();
  const action = approved ? "award_approval_signed" : "award_approval_rejected";
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action, actor: approvedBy ?? "User", detail: `${department} ${approved ? "approved" : "rejected"} vendor award`, aiAttributed: false, projectId });
  res.json(GetTenderResponse.parse(coerceTender(updatedTender)));
});

router.post("/tenders/:tenderId/award", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }
  const parsed = AwardTenderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [existing] = await db.select().from(tendersTable).where(eq(tendersTable.id, tenderId));
  if (!existing) { res.status(404).json({ error: "Tender not found" }); return; }

  const awardApprovals = (existing.awardApprovals as Record<string, { approved: boolean }> | null) ?? {};
  const AWARD_DEPTS = ["operations", "finance", "technical"] as const;
  const allSigned = AWARD_DEPTS.every(d => awardApprovals[d]?.approved === true);
  if (!allSigned) {
    const missing = AWARD_DEPTS.filter(d => !awardApprovals[d]?.approved);
    res.status(400).json({ error: `Award requires sign-off from: ${missing.join(", ")}` });
    return;
  }

  const [tender] = await db.update(tendersTable).set({ awardedBidId: parsed.data.bidId, status: "awarded" }).where(eq(tendersTable.id, tenderId)).returning();
  await db.update(bidsTable).set({ status: "awarded" }).where(and(eq(bidsTable.tenderId, tenderId), eq(bidsTable.id, parsed.data.bidId)));
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tenderId, action: "awarded", actor: "User", detail: `Bid #${parsed.data.bidId} awarded (Letter of Acceptance issued; all 3 departments approved)`, aiAttributed: false, projectId: tender.projectId });
  res.json(AwardTenderResponse.parse(coerceTender(tender)));
});

// ── Tender by ID (no projectId required — used by TenderDetail) ───────────

router.get("/tenders/:tenderId", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }
  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, tenderId));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  res.json(GetTenderResponse.parse(coerceTender(tender)));
});

router.post("/tenders/:tenderId/award-approval", async (req, res): Promise<void> => {
  const rawTid = Array.isArray(req.params.tenderId) ? req.params.tenderId[0] : req.params.tenderId;
  const tenderId = parseInt(rawTid, 10);
  if (isNaN(tenderId)) { res.status(400).json({ error: "Invalid tenderId" }); return; }

  const { department, approvedBy, comments, approved } = req.body as { department: string; approvedBy: string; comments?: string; approved: boolean };
  const AWARD_DEPTS = ["operations", "finance", "technical"] as const;
  if (!AWARD_DEPTS.includes(department as typeof AWARD_DEPTS[number])) {
    res.status(400).json({ error: "department must be: operations, finance, technical" }); return;
  }

  const [tender] = await db.select().from(tendersTable).where(eq(tendersTable.id, tenderId));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const existing = (tender.awardApprovals as Record<string, unknown> | null) ?? {};
  const updatedApprovals: Record<string, unknown> = {
    ...existing,
    [department]: { approvedBy, comments: comments ?? null, approved, signedAt: new Date().toISOString() },
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updatedTender] = await db.update(tendersTable).set({ awardApprovals: updatedApprovals } as any).where(eq(tendersTable.id, tenderId)).returning();
  const action = approved ? "award_approval_signed" : "award_approval_rejected";
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tenderId, action, actor: approvedBy ?? "User", detail: `${department} ${approved ? "approved" : "rejected"} vendor award selection`, aiAttributed: false, projectId: tender.projectId });
  res.json(GetTenderResponse.parse(coerceTender(updatedTender)));
});

// ── Regenerate NIT ────────────────────────────────────────────────────────

router.post("/projects/:projectId/tenders/:id/regenerate-nit", async (req, res): Promise<void> => {
  const rawPid = Array.isArray(req.params.projectId) ? req.params.projectId[0] : req.params.projectId;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawPid, 10);
  const id = parseInt(rawId, 10);
  if (isNaN(projectId) || isNaN(id)) { res.status(400).json({ error: "Invalid params" }); return; }

  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, id), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  const docs = await db.select({ filename: projectDocumentsTable.filename, description: projectDocumentsTable.description })
    .from(projectDocumentsTable).where(eq(projectDocumentsTable.projectId, projectId));

  const aiDraft = buildIndianGovtTenderPack({
    title: tender.title,
    procurementMethod: tender.procurementMethod,
    estimatedValue: tender.estimatedValue != null ? Number(tender.estimatedValue) : null,
    currency: tender.currency ?? "INR",
    closingDate: tender.closingDate ? String(tender.closingDate) : null,
    tenderId: tender.id,
    projectTitle: project?.title ?? "Capital Project",
    agency: project?.implementingAgency ?? "Government Department",
    sector: project?.sector ?? "Infrastructure",
    location: project?.location ?? "India",
    docs,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [updated] = await db.update(tendersTable).set({ aiDraftPack: aiDraft } as any).where(eq(tendersTable.id, id)).returning();
  const docNote = docs.length > 0 ? `; enriched from ${docs.length} project document(s)` : "";
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: id, action: "nit_regenerated", actor: "User", detail: `NIT "${tender.title}" regenerated (Indian Govt. format${docNote})`, aiAttributed: true, projectId });
  res.json(GetTenderResponse.parse(coerceTender(updated)));
});

// ── Tender Addendums ──────────────────────────────────────────────────────

router.get("/projects/:projectId/tenders/:id/addendums", async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.projectId, 10);
  const tenderId = parseInt(req.params.id, 10);
  if (isNaN(projectId) || isNaN(tenderId)) { res.status(400).json({ error: "Invalid params" }); return; }
  const addendums = await db.select({
    id: tenderAddendumsTable.id,
    tenderId: tenderAddendumsTable.tenderId,
    filename: tenderAddendumsTable.filename,
    mimeType: tenderAddendumsTable.mimeType,
    sizeBytes: tenderAddendumsTable.sizeBytes,
    description: tenderAddendumsTable.description,
    uploadedAt: tenderAddendumsTable.uploadedAt,
  }).from(tenderAddendumsTable).where(eq(tenderAddendumsTable.tenderId, tenderId)).orderBy(tenderAddendumsTable.uploadedAt);
  res.json(ListTenderAddendumsResponse.parse(addendums));
});

router.post("/projects/:projectId/tenders/:id/addendums", async (req, res): Promise<void> => {
  const projectId = parseInt(req.params.projectId, 10);
  const tenderId = parseInt(req.params.id, 10);
  if (isNaN(projectId) || isNaN(tenderId)) { res.status(400).json({ error: "Invalid params" }); return; }
  const [tender] = await db.select().from(tendersTable).where(and(eq(tendersTable.id, tenderId), eq(tendersTable.projectId, projectId)));
  if (!tender) { res.status(404).json({ error: "Tender not found" }); return; }
  const parsed = UploadTenderAddendumBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const [addendum] = await db.insert(tenderAddendumsTable).values({ tenderId, ...parsed.data }).returning();
  await db.insert(auditLogsTable).values({ entity: "tender", entityId: tenderId, action: "addendum_uploaded", actor: "User", detail: `Addendum "${parsed.data.filename}" uploaded to tender "${tender.title}"`, aiAttributed: false, projectId });
  res.status(201).json({ id: addendum.id, tenderId: addendum.tenderId, filename: addendum.filename, mimeType: addendum.mimeType, sizeBytes: addendum.sizeBytes, description: addendum.description, uploadedAt: addendum.uploadedAt });
});

router.delete("/projects/:projectId/tenders/:id/addendums/:addendumId", async (req, res): Promise<void> => {
  const params = DeleteTenderAddendumParams.safeParse({
    projectId: parseInt(req.params.projectId, 10),
    id: parseInt(req.params.id, 10),
    addendumId: parseInt(req.params.addendumId, 10),
  });
  if (!params.success) { res.status(400).json({ error: "Invalid params" }); return; }
  const [addendum] = await db.delete(tenderAddendumsTable).where(eq(tenderAddendumsTable.id, params.data.addendumId)).returning();
  if (!addendum) { res.status(404).json({ error: "Addendum not found" }); return; }
  res.sendStatus(204);
});

export default router;
