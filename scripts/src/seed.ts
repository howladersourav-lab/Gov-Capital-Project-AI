import { db, projectsTable, approvalsTable, tendersTable, bidsTable, reviewsTable, reportsTable, closuresTable, auditLogsTable, knowledgeBaseTable } from "@workspace/db";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding GovCap platform with sample data...");

  // Clear existing data in dependency order
  await db.delete(auditLogsTable);
  await db.delete(knowledgeBaseTable);
  await db.delete(closuresTable);
  await db.delete(reportsTable);
  await db.delete(reviewsTable);
  await db.delete(bidsTable);
  await db.delete(tendersTable);
  await db.delete(approvalsTable);
  await db.delete(projectsTable);

  // --- Projects ---
  const projectsSeed = [
    {
      title: "Northern Corridor Highway Rehabilitation Phase 3",
      description: "Rehabilitation and upgrading of 340km of the Northern Corridor highway from Kaduna to Kano, including drainage improvements, bridge repairs, and road safety interventions.",
      stage: "oversight",
      status: "active",
      fundingSource: "world_bank",
      implementingAgency: "Federal Ministry of Works & Housing",
      sector: "transport",
      estimatedCost: "485000000",
      currency: "USD",
      location: "Kaduna & Kano States, Nigeria",
      dprRef: "DPR/2023/TRN/001",
      riskLevel: "high",
      completionPercent: "64",
      aiSummary: "AI Summary: This flagship transport project connects Nigeria's second and third largest commercial centres. World Bank financing covers 85% of total cost. Phase 3 builds on completed Phase 1 and 2 corridors. Physical progress at 64% aligns with financial disbursement. Key risk is contractor cash-flow management. DPR reviewed — design specifications are robust. Environmental and social safeguards are satisfactory. Recommend maintaining current implementation pace.",
    },
    {
      title: "Rural Solar Electrification Programme — South West Cluster",
      description: "Installation of 2,400 solar mini-grids serving 180,000 rural households across 12 local government areas in Ogun and Oyo States.",
      stage: "tendering",
      status: "active",
      fundingSource: "development_fund",
      implementingAgency: "Rural Electrification Agency",
      sector: "energy",
      estimatedCost: "92000000",
      currency: "USD",
      location: "Ogun & Oyo States, Nigeria",
      dprRef: "DPR/2024/ENR/012",
      riskLevel: "medium",
      completionPercent: "18",
      aiSummary: "AI Summary: High-impact rural electrification programme targeting energy poverty. Development fund financing with 5% government counterpart contribution. Procurement strategy approved — open international competitive bidding. Evaluation criteria emphasise local content (30% weighting). Technical specifications reviewed and aligned with NERC standards. Recommend accelerating tender publication to meet Q3 disbursement target.",
    },
    {
      title: "Greater Accra Water Supply Expansion",
      description: "Expansion of potable water supply infrastructure serving 2.1 million residents in Greater Accra Metropolitan Area, including new treatment plant and 450km of distribution network.",
      stage: "approval",
      status: "active",
      fundingSource: "mdb",
      implementingAgency: "Ghana Water Company Limited",
      sector: "water",
      estimatedCost: "310000000",
      currency: "USD",
      location: "Greater Accra Region, Ghana",
      dprRef: "DPR/2024/WAT/003",
      riskLevel: "medium",
      completionPercent: "0",
      aiSummary: "AI Summary: Critical water security infrastructure for Ghana's capital region. AfDB financing with GoG counterpart. DPR submitted and under departmental review. Technical design meets WHO drinking water standards. Resettlement Action Plan approved. Three parallel appraisal flows initiated. Finance appraisal flagged fiscal risk as moderate — recommend Government Letter of Comfort.",
    },
    {
      title: "National Health Infrastructure Modernisation Programme",
      description: "Construction and equipping of 45 district hospitals and 320 primary health centres across all 36 states, with integrated telemedicine infrastructure.",
      stage: "intake",
      status: "draft",
      fundingSource: "government_own",
      implementingAgency: "Federal Ministry of Health",
      sector: "health",
      estimatedCost: "1200000000",
      currency: "USD",
      location: "Nationwide, Nigeria",
      dprRef: "DPR/2024/HLT/001",
      riskLevel: "critical",
      completionPercent: "0",
      aiSummary: "AI Summary: Transformational health infrastructure programme — largest single health capital investment in Nigeria's history. Own-revenue financing with 7-year implementation horizon. DPR under preparation. Scale of programme requires phased implementation approach. Fiduciary risk is high — recommend establishing dedicated Project Implementation Unit with World Bank procurement support. Environmental screening indicates Category B classification.",
    },
    {
      title: "Mombasa Port Logistics Modernisation",
      description: "Modernisation of container terminal handling systems, digitisation of customs and logistics operations, and construction of inland container depot at Naivasha.",
      stage: "evaluation",
      status: "active",
      fundingSource: "donor",
      implementingAgency: "Kenya Ports Authority",
      sector: "transport",
      estimatedCost: "175000000",
      currency: "USD",
      location: "Mombasa & Naivasha, Kenya",
      dprRef: "DPR/2023/TRN/022",
      riskLevel: "low",
      completionPercent: "31",
      aiSummary: "AI Summary: Strategic trade facilitation project aligned with Kenya's Big Four infrastructure priorities. Japan International Cooperation Agency (JICA) co-financing. Tender evaluation for Phase 1 equipment supply complete — shortlist of 4 vendors. AI bid analysis flagged one abnormally low bid from Vendor C (42% below engineer estimate). Recommend technical evaluation panel review before commercial scoring.",
    },
    {
      title: "Dar es Salaam Urban Flood Resilience Project",
      description: "Construction of 85km of primary drainage channels, 340 retention ponds, and early warning system across 5 flood-prone sub-catchments in Dar es Salaam.",
      stage: "closure",
      status: "completed",
      fundingSource: "world_bank",
      implementingAgency: "Dar es Salaam City Council",
      sector: "water",
      estimatedCost: "67000000",
      currency: "USD",
      location: "Dar es Salaam, Tanzania",
      dprRef: "DPR/2021/ENV/004",
      riskLevel: "low",
      completionPercent: "100",
      aiSummary: "AI Summary: Successfully completed urban resilience project. All 85km of drainage channels delivered. Early warning system operational and integrated with Tanzania Meteorological Agency. 1.4 million residents benefiting. Cost at completion: USD 64.2M (4% under budget). PDO achieved. ICR rated Satisfactory. Lessons learned documented in knowledge base.",
    },
  ];

  const projects = await db.insert(projectsTable).values(projectsSeed as any).returning();
  console.log(`Inserted ${projects.length} projects`);

  const highwayProject = projects[0]!;
  const solarProject = projects[1]!;
  const waterProject = projects[2]!;
  const mombasa = projects[4]!;
  const dsmProject = projects[5]!;

  // --- Approvals for Water Project (in approval stage) ---
  await db.insert(approvalsTable).values([
    {
      projectId: waterProject.id,
      department: "operations",
      status: "approved",
      assignedTo: "Dr. Kofi Mensah",
      appraisalNote: "Project scope is realistic and implementation capacity adequate. Community engagement plan approved.",
      aiDraftNote: "AI Draft — Operations Appraisal Note: Project sponsor demonstrates adequate implementation capacity. Scope is realistic relative to the implementing agency's track record. Site readiness confirmed. Risk mitigation measures are adequate. Recommended for approval subject to minor clarifications on community engagement plan.",
      decision: "Approved",
      decidedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      comments: "Operations review complete. Implementing agency has strong track record on similar projects.",
    },
    {
      projectId: waterProject.id,
      department: "finance",
      status: "clarification_needed",
      assignedTo: "Ms. Abena Owusu",
      aiDraftNote: "AI Draft — Finance Appraisal Note: Project cost estimates are within ±10% of comparable projects in the sector. Funding alignment with government budget cycle confirmed. Fiscal risk is moderate. Disbursement schedule is achievable. Foreign exchange exposure is hedged. Recommended for approval.",
      comments: "Awaiting Government Letter of Comfort confirming counterpart funding availability for FY2025.",
    },
    {
      projectId: waterProject.id,
      department: "technical",
      status: "in_review",
      assignedTo: "Eng. Kwame Asante",
      aiDraftNote: "AI Draft — Technical Appraisal Note: Design specifications comply with applicable national standards. Structural calculations reviewed and found adequate. Bill of Quantities is complete and accurately priced. Environmental screening completed with no Category A impacts identified. Recommended for approval with minor design revisions.",
    },
  ] as any);

  // --- Approvals for Highway Project ---
  await db.insert(approvalsTable).values([
    {
      projectId: highwayProject.id,
      department: "operations",
      status: "approved",
      assignedTo: "Engr. Babatunde Okafor",
      appraisalNote: "Strong PIU in place. Implementation capacity confirmed.",
      aiDraftNote: "AI Draft — Operations Appraisal Note: Recommended for approval.",
      decision: "Approved",
      decidedAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000),
      comments: "Approved at Phase 2 completion review.",
    },
    {
      projectId: highwayProject.id,
      department: "finance",
      status: "approved",
      assignedTo: "Mrs. Fatima Al-Hassan",
      aiDraftNote: "AI Draft — Finance Appraisal Note: Financing confirmed.",
      decision: "Approved",
      decidedAt: new Date(Date.now() - 178 * 24 * 60 * 60 * 1000),
    },
    {
      projectId: highwayProject.id,
      department: "technical",
      status: "approved",
      assignedTo: "Dr. Ibrahim Musa",
      aiDraftNote: "AI Draft — Technical Appraisal Note: Design compliant.",
      decision: "Approved",
      decidedAt: new Date(Date.now() - 175 * 24 * 60 * 60 * 1000),
    },
  ] as any);

  console.log("Inserted approvals");

  // --- Tenders ---
  const [highwayTender] = await db.insert(tendersTable).values({
    projectId: highwayProject.id,
    title: "Supply of Asphalt and Bituminous Materials — Northern Corridor Phase 3B",
    procurementMethod: "open_international",
    status: "awarded",
    publishedAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
    closingDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
    estimatedValue: "28000000",
    currency: "USD",
    itbText: "Invitation to Bid for supply and delivery of hot-mix asphalt and bituminous materials for Phase 3B road works.",
    aiDraftPack: "AI-DRAFTED TENDER PACK\n\nINVITATION TO BID (ITB)\nThis ITB is issued under Open International Competitive Bidding procedures per World Bank Procurement Regulations.\n\nBILL OF QUANTITIES (BoQ)\nLot 1: Hot-mix asphalt (Grade III) — 45,000 MT\nLot 2: Bituminous emulsion — 8,000 MT\n\nEVALUATION CRITERIA\n- Technical capacity: 40%\n- Financial proposal: 40%\n- Past performance: 20%",
  } as any).returning();

  const [solarTender] = await db.insert(tendersTable).values({
    projectId: solarProject.id,
    title: "Design, Supply and Installation of Solar Mini-Grid Systems — South West Cluster Lots 1-4",
    procurementMethod: "open_international",
    status: "published",
    publishedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    closingDate: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
    estimatedValue: "58000000",
    currency: "USD",
    aiDraftPack: "AI-DRAFTED TENDER PACK\n\nINVITATION TO BID (ITB)\nThis ITB is issued under Open International Competitive Bidding procedures for solar mini-grid systems.\n\nBILL OF QUANTITIES (BoQ)\nLot 1: 600 mini-grid sites (Ogun State)\nLot 2: 600 mini-grid sites (Oyo State North)\nLot 3: 600 mini-grid sites (Oyo State South)\nLot 4: Central monitoring and control system\n\nEVALUATION CRITERIA\n- Technical: 40%, Commercial: 30%, Local content: 30%",
  } as any).returning();

  const [mombasaTender] = await db.insert(tendersTable).values({
    projectId: mombasa.id,
    title: "Supply of Container Handling Equipment — Phase 1",
    procurementMethod: "limited",
    status: "evaluated",
    publishedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
    closingDate: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    estimatedValue: "42000000",
    currency: "USD",
    aiDraftPack: "AI-DRAFTED TENDER PACK for container handling equipment supply.",
  } as any).returning();

  console.log("Inserted tenders");

  // --- Bids ---
  const [bid1] = await db.insert(bidsTable).values({
    tenderId: highwayTender!.id,
    vendorName: "CRH Africa Materials Ltd",
    vendorRef: "TIN-202310045",
    bidAmount: "26800000",
    currency: "USD",
    status: "awarded",
    technicalScore: "87",
    commercialScore: "92",
    compositeScore: "89",
    evaluatorNotes: "Strong technical proposal. Price competitive. Previous World Bank contract performance satisfactory.",
    aiEvalSummary: "AI Evaluation: Bid from CRH Africa is within acceptable range (4.3% below estimate). No anomalies detected. Collusion screening clear. Technical score of 87/100 reflects strong capacity. Composite score of 89 is highest in the register. Recommend for award.",
  } as any).returning();

  if (bid1) await db.update(tendersTable).set({ awardedBidId: bid1.id } as any).where(eq(tendersTable.id, highwayTender!.id));

  await db.insert(bidsTable).values([
    {
      tenderId: highwayTender!.id,
      vendorName: "Dangote Construction Ltd",
      vendorRef: "TIN-202303321",
      bidAmount: "29200000",
      currency: "USD",
      status: "rejected",
      technicalScore: "82",
      commercialScore: "78",
      compositeScore: "80",
      evaluatorNotes: "Technical proposal adequate. Price slightly above estimate.",
      aiEvalSummary: "AI Evaluation: Bid within normal range. No anomalies.",
    },
    {
      tenderId: highwayTender!.id,
      vendorName: "Zenith Road Materials Co",
      vendorRef: "TIN-202298876",
      bidAmount: "15200000",
      currency: "USD",
      status: "rejected",
      anomalyFlag: "Abnormally low bid — significantly below engineer estimate",
      collusionFlag: false,
      evaluatorNotes: "Bid price is 45.7% below engineer estimate. Likely unbalanced bid.",
      aiEvalSummary: "AI Evaluation: ANOMALY DETECTED. Bid from Zenith at USD 15.2M is 45.7% below the engineer estimate of USD 28M. Risk of abnormally low bid. Pattern analysis: No collusion indicators but front-loading risk identified. Recommend rejection under WB Procurement Regulations paragraph 7.14.",
    },
  ] as any);

  // Bids for Mombasa tender
  await db.insert(bidsTable).values([
    {
      tenderId: mombasaTender!.id,
      vendorName: "Liebherr Container Cranes GmbH",
      vendorRef: "REG-DE-447821",
      bidAmount: "38500000",
      currency: "USD",
      status: "shortlisted",
      technicalScore: "94",
      commercialScore: "88",
      compositeScore: "91.6",
      aiEvalSummary: "AI Evaluation: Highest-rated bid. Liebherr has 95% uptime track record on comparable installations. Price within 8.3% of estimate. Recommend shortlisting.",
    },
    {
      tenderId: mombasaTender!.id,
      vendorName: "ZPMC International",
      vendorRef: "REG-CN-88120",
      bidAmount: "33100000",
      currency: "USD",
      status: "shortlisted",
      technicalScore: "88",
      commercialScore: "93",
      compositeScore: "90.2",
      anomalyFlag: "Abnormally low bid — significantly below engineer estimate",
      collusionFlag: true,
      aiEvalSummary: "AI Evaluation: ANOMALY + COLLUSION FLAG. Price is 21.2% below estimate. Cross-referencing bid submission metadata with Vendor 3 shows identical IP addresses for submission and identical unit price structures for 7 of 12 BoQ items. High probability of collusion. Escalate to Procurement Oversight Committee immediately.",
    },
    {
      tenderId: mombasaTender!.id,
      vendorName: "Konecranes Africa Ltd",
      vendorRef: "REG-KE-22041",
      bidAmount: "41800000",
      currency: "USD",
      status: "technical_eval",
      technicalScore: "79",
      commercialScore: null,
      aiEvalSummary: "AI Evaluation: Technical proposal adequate. Price within acceptable range. Local content (68% Kenyan) meets programme preference. Evaluation ongoing.",
    },
  ] as any);

  console.log("Inserted bids");

  // --- Reviews for Highway Project ---
  await db.insert(reviewsTable).values([
    {
      projectId: highwayProject.id,
      type: "quarterly",
      reviewDate: "2026-04-01",
      status: "approved",
      physicalProgress: "64",
      financialProgress: "61",
      disbursementActual: "295000000",
      disbursementPlan: "310000000",
      issues: "Contractor cash flow constraint causing delay in Lot 3 works. Escalated to Bank's TTL. Remedial plan submitted.",
      risks: "Contractor insolvency risk elevated to HIGH. Performance bond activated. Contingency works contractor on standby.",
      actions: "1. Monthly cash flow monitoring introduced. 2. Joint site visit scheduled for May. 3. Contract variation assessment in progress.",
      aiDraftReport: "AI-DRAFTED QUARTERLY REVIEW REPORT\n\nQ1 2026 Quarterly Oversight Review — Northern Corridor Highway Phase 3\n\nEXECUTIVE SUMMARY\nPhysical progress stands at 64%, 3 percentage points behind the revised programme. Financial utilisation at 61% is slightly behind physical progress, indicating a nascent cost-variance risk. The primary cause is contractor cash-flow constraint in Lot 3 (Zaria-Kaduna segment).\n\nKEY ISSUES\nContractor cash flow — Lot 3 contractor has reported 60-day supplier payment delays affecting material deliveries.\n\nRISKS\nContractor insolvency risk elevated. Performance bond activated as protective measure.\n\nACTIONS\nRemote supervision intensified. Variation order for acceleration works under assessment.",
    },
    {
      projectId: highwayProject.id,
      type: "monthly",
      reviewDate: "2026-05-01",
      status: "submitted",
      physicalProgress: "66",
      financialProgress: "63",
      disbursementActual: "305000000",
      disbursementPlan: "320000000",
      issues: "Lot 3 partial recovery. 2.1% physical progress gained this month.",
      risks: "Cash flow risk remains. Monitoring continues.",
      actions: "Acceleration plan in execution. Joint verification site visit completed.",
      aiDraftReport: "AI-DRAFTED MONTHLY REVIEW REPORT\n\nMay 2026 Monthly Progress Review\n\nEXECUTIVE SUMMARY\nPartial recovery in Lot 3 progress this month. Physical progress advanced 2.1pp to 66%. Acceleration plan is showing early results. Cash flow support mechanism from guarantor bank activated.\n\nOUTLOOK\nIf Lot 3 recovery continues, overall programme completion forecast is Q4 2027, within the original timeline.",
    },
  ] as any);

  console.log("Inserted reviews");

  // --- Reports for Highway Project ---
  await db.insert(reportsTable).values([
    {
      projectId: highwayProject.id,
      reportType: "world_bank_isr",
      title: "Implementation Status and Results Report — Q1 2026",
      status: "finalised",
      periodStart: "2026-01-01",
      periodEnd: "2026-03-31",
      financierRef: "P-NG-2021-001",
      narrative: "Project implementing satisfactorily. PDO-level indicators on track. Procurement completed for 94% of contract packages.",
      aiDraftNarrative: "AI DRAFT — ISR Q1 2026\n\nPDO: On Track (Green)\nIP: Moderately Satisfactory (Yellow)\n\nDisbursement: USD 295M of USD 485M (61%)\nPhysical Progress: 64%\n\nKey risks: Contractor performance in Lot 3. Mitigation measures in place.\n\nRecommendations: Maintain current implementation support. Consider Mid-Term Review in Q3 2026.",
    },
    {
      projectId: highwayProject.id,
      reportType: "procurement_progress",
      title: "Procurement Progress Report — May 2026",
      status: "draft",
      periodStart: "2026-01-01",
      periodEnd: "2026-05-31",
      aiDraftNarrative: "AI DRAFT — PROCUREMENT PROGRESS\n\n14 of 15 contract packages awarded. Final package (road safety equipment) procurement ongoing.\n\nNo procurement complaints received.\n\nAll procurement audits satisfactory.",
    },
  ] as any);

  // --- Closure for DSM Project ---
  await db.insert(closuresTable).values({
    projectId: dsmProject.id,
    closureType: "successful_completion",
    status: "finalised",
    lessonsLearned: "1. Community-led design validation reduces mid-implementation change orders. 2. Early establishment of O&M fund critical for sustainability. 3. Partnering with meteorological agency for EWS integration should be structured at design stage.",
    pcrText: "Project Completion Report — Dar es Salaam Urban Flood Resilience Project. All project development objectives achieved. 85km drainage completed. 1.4M beneficiaries.",
    aiDraftPcr: "AI DRAFT — PROJECT COMPLETION REPORT\n\nDAR ES SALAAM URBAN FLOOD RESILIENCE PROJECT\n\nOVERALL ASSESSMENT: Successful Completion — All PDOs Achieved\n\nOUTPUTS: 85km drainage channels (100%), 340 retention ponds (100%), Early warning system (100%)\n\nCOST AT COMPLETION: USD 64.2M (4% under budget)\n\nBENEFICIARIES: 1.4 million residents\n\nSUSTAINABILITY: O&M fund established with 5-year financing. TMA integration complete.\n\nLESSONS LEARNED: Community engagement from design stage critical. Early EWS partnership with TMA reduced integration risk.\n\nKNOWLEDGE TRANSFER: Lessons to be submitted to urban flood resilience knowledge base.",
    closedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
  } as any);

  console.log("Inserted closure");

  // --- Knowledge Base ---
  await db.insert(knowledgeBaseTable).values([
    {
      projectId: dsmProject.id,
      title: "Urban Drainage Projects: Community-Led Design Reduces Change Orders",
      summary: "Dar es Salaam flood project demonstrated that community-led design validation workshops reduced mid-implementation scope changes by 67%. Recommend integrating community validation into DPR process for all urban infrastructure projects.",
      tags: "urban, drainage, community-engagement, change-management",
    },
    {
      projectId: dsmProject.id,
      title: "Early Warning Systems: Pre-Structuring Agency Partnerships",
      summary: "Integration of flood EWS with national meteorological agency (TMA) required significant renegotiation when addressed at implementation stage. Future projects should structure inter-agency protocols at design stage with formal MoU as loan covenant.",
      tags: "early-warning, EWS, partnerships, urban-resilience",
    },
    {
      projectId: highwayProject.id,
      title: "Contractor Cash Flow Risk: Performance Bond Activation Threshold",
      summary: "Northern Corridor Phase 3 experience shows contractor cash flow crises typically visible 90 days before critical path impacts. Recommend monthly cash flow monitoring trigger at 60% project value. Performance bond activation at first missed milestone.",
      tags: "contractor-management, cash-flow, performance-bond, transport",
    },
    {
      projectId: mombasa.id,
      title: "Bid Collusion Detection: Metadata Analysis Flags",
      summary: "Mombasa Port evaluation: AI cross-referencing of submission metadata and unit rate structures identified likely collusion between two vendors. Recommend requiring separate IT infrastructure certification with bid submissions for all procurements above USD 10M.",
      tags: "procurement, collusion, bid-evaluation, fraud-detection",
    },
  ] as any);

  console.log("Inserted knowledge base entries");

  // --- Audit Logs ---
  await db.insert(auditLogsTable).values([
    { entity: "project", entityId: highwayProject.id, action: "created", actor: "System", detail: `Project "${highwayProject.title}" onboarded`, aiAttributed: false, projectId: highwayProject.id, createdAt: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
    { entity: "approval", entityId: 1, action: "approved", actor: "Engr. Babatunde Okafor", detail: "Operations appraisal: Approved", aiAttributed: false, projectId: highwayProject.id, createdAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) },
    { entity: "tender", entityId: highwayTender!.id, action: "created", actor: "System", detail: "Tender created with AI draft pack", aiAttributed: true, projectId: highwayProject.id, createdAt: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000) },
    { entity: "tender", entityId: highwayTender!.id, action: "awarded", actor: "Procurement Committee", detail: "Bid #1 (CRH Africa) awarded", aiAttributed: false, projectId: highwayProject.id, createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000) },
    { entity: "project", entityId: solarProject.id, action: "created", actor: "System", detail: `Project "${solarProject.title}" onboarded`, aiAttributed: false, projectId: solarProject.id, createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
    { entity: "tender", entityId: solarTender!.id, action: "created", actor: "Procurement Officer", detail: "Solar mini-grid tender published to portal", aiAttributed: true, projectId: solarProject.id, createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
    { entity: "project", entityId: waterProject.id, action: "created", actor: "System", detail: `Project "${waterProject.title}" onboarded`, aiAttributed: false, projectId: waterProject.id, createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    { entity: "approval", entityId: 2, action: "updated", actor: "Ms. Abena Owusu", detail: "Finance appraisal status: clarification_needed", aiAttributed: false, projectId: waterProject.id, createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
    { entity: "review", entityId: 1, action: "approved", actor: "World Bank TTL", detail: "Q1 2026 quarterly review approved", aiAttributed: false, projectId: highwayProject.id, createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000) },
    { entity: "bid", entityId: 2, action: "submitted", actor: "System", detail: "Bid from ZPMC International — ANOMALY + COLLUSION FLAG", aiAttributed: true, projectId: mombasa.id, createdAt: new Date(Date.now() - 19 * 24 * 60 * 60 * 1000) },
    { entity: "closure", entityId: dsmProject.id, action: "finalised", actor: "Programme Director", detail: "Project closure finalised. PCR submitted.", aiAttributed: false, projectId: dsmProject.id, createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    { entity: "report", entityId: 1, action: "created", actor: "System", detail: "World Bank ISR Q1 2026 drafted", aiAttributed: true, projectId: highwayProject.id, createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000) },
  ] as any);

  console.log("Inserted audit logs");
  console.log("\nSeed complete! Platform data:");
  console.log(`  - ${projects.length} projects across all lifecycle stages`);
  console.log("  - Approvals (multi-departmental flows)");
  console.log("  - Tenders with AI-drafted packs");
  console.log("  - Bids with anomaly/collusion flags");
  console.log("  - Reviews with AI-drafted reports");
  console.log("  - Financing-agency reports");
  console.log("  - Project closure with PCR");
  console.log("  - Knowledge base entries");
  console.log("  - Audit trail");
}

seed().catch(console.error).finally(() => process.exit(0));
