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
    status: "evaluated",
    publishedAt: new Date(Date.now() - 55 * 24 * 60 * 60 * 1000),
    closingDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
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

  // Bids for Highway Tender (awarded)
  const [bid1] = await db.insert(bidsTable).values({
    tenderId: highwayTender!.id,
    vendorName: "CRH Africa Materials Ltd",
    vendorRef: "TIN-202310045",
    bidAmount: "26800000",
    currency: "USD",
    status: "awarded",
    rank: 1,
    technicalScore: "87",
    commercialScore: "92",
    compositeScore: "89.2",
    evaluatorNotes: "Strong technical proposal with comprehensive quality management plan. Price 4.3% below engineer estimate — within acceptable range. World Bank reference contracts confirmed. Previous WB Phase 2 contract performance rated Satisfactory. Procurement Committee unanimously recommends for award.",
    aiEvalSummary: "AI RANKING ANALYSIS — RANK 1\n\nVendor: CRH Africa Materials Ltd | Bid: USD 26.8M (−4.3% vs estimate)\n\nTECHNICAL (87/100): Plant capacity 420 MT/day exceeds minimum 350 MT. ISO 9001:2015 certified. QC plan comprehensive. 3 comparable WB contracts in last 5 years. Key personnel CVs reviewed — Senior Engineer has 18 years road construction experience.\n\nCOMMERCIAL (92/100): All-in unit rates competitive. Mobilisation cost reasonable at 4.2% of contract value. No front-loading detected. Payment schedule aligned with delivery milestones.\n\nCOMPOSITE SCORE: 89.2 — highest in register.\n\nANOMALY SCREENING: CLEAR. Price within normal band (±15% of estimate). No statistical deviation.\nCOLLUSION SCREENING: CLEAR. Submission metadata, IP addresses, and unit rate patterns show no collusion indicators.\n\nRECOMMENDATION: AWARD. CRH Africa is the most responsive bidder with the best value-for-money score.",
  } as any).returning();

  if (bid1) {
    await db.update(tendersTable).set({
      awardedBidId: bid1.id,
      awardApprovals: [
        {
          department: "operations",
          approvedBy: "Engr. Babatunde Okafor",
          approved: true,
          comments: "Award recommendation reviewed. CRH Africa's technical capacity is well-documented and their implementation plan is credible. No operational risk concerns.",
          timestamp: new Date(Date.now() - 43 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          department: "finance",
          approvedBy: "Mrs. Fatima Al-Hassan",
          approved: true,
          comments: "Contract value USD 26.8M is within budget envelope. Payment schedule reviewed and approved. Procurement is compliant with World Bank Procurement Regulations.",
          timestamp: new Date(Date.now() - 42 * 24 * 60 * 60 * 1000).toISOString(),
        },
        {
          department: "technical",
          approvedBy: "Dr. Ibrahim Musa",
          approved: true,
          comments: "Technical evaluation endorsed. BoQ unit rates verified against market rates. Material specifications confirmed to meet design standards. Recommend proceeding to contract signing.",
          timestamp: new Date(Date.now() - 41 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
    } as any).where(eq(tendersTable.id, highwayTender!.id));
  }

  await db.insert(bidsTable).values([
    {
      tenderId: highwayTender!.id,
      vendorName: "Dangote Construction Ltd",
      vendorRef: "TIN-202303321",
      bidAmount: "29200000",
      currency: "USD",
      status: "rejected",
      rank: 2,
      technicalScore: "82",
      commercialScore: "78",
      compositeScore: "80.4",
      evaluatorNotes: "Technical proposal adequate but lacks detail on bituminous plant location. Price 4.3% above estimate. References verified. Ranked second but not selected — CRH Africa has superior score.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 2\n\nVendor: Dangote Construction Ltd | Bid: USD 29.2M (+4.3% vs estimate)\n\nTECHNICAL (82/100): Plant capacity meets minimum. ISO certification pending renewal (due Q3 2026). Quality plan adequate. Only 2 comparable WB contracts in window. Senior staff CVs acceptable.\n\nCOMMERCIAL (78/100): Price slightly above estimate. Mobilisation costs elevated at 6.1%. Some unit rates above market benchmark for bituminous emulsion (LOT 2).\n\nCOMPOSITE SCORE: 80.4 — second in register.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: NOT SELECTED. Technically responsive but price premium over Rank-1 bidder is not justified by performance differentials.",
    },
    {
      tenderId: highwayTender!.id,
      vendorName: "Atlas Roadworks Nigeria Ltd",
      vendorRef: "TIN-202311087",
      bidAmount: "27600000",
      currency: "USD",
      status: "rejected",
      rank: 3,
      technicalScore: "74",
      commercialScore: "88",
      compositeScore: "80.0",
      evaluatorNotes: "Commercial score competitive but technical proposal has gaps — no ISO certification, thin track record on WB contracts. Ranked third.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 3\n\nVendor: Atlas Roadworks Nigeria Ltd | Bid: USD 27.6M (−1.4% vs estimate)\n\nTECHNICAL (74/100): No ISO 9001 certification (−8 pts). Only 1 WB contract reference. Plant inspection report missing. Key personnel thin on relevant experience.\n\nCOMMERCIAL (88/100): Price near estimate. Unit rates balanced. No mobilisation front-loading.\n\nCOMPOSITE SCORE: 80.0 — third in register.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: NOT SELECTED. Price is competitive but technical weaknesses outweigh commercial advantage.",
    },
    {
      tenderId: highwayTender!.id,
      vendorName: "Zenith Road Materials Co",
      vendorRef: "TIN-202298876",
      bidAmount: "15200000",
      currency: "USD",
      status: "rejected",
      rank: 4,
      anomalyFlag: "Abnormally low bid — 45.7% below engineer estimate",
      collusionFlag: false,
      evaluatorNotes: "Bid price is 45.7% below engineer estimate. Classified as abnormally low bid under WB Procurement Regulations §7.14. Vendor failed to provide satisfactory clarification on pricing methodology. Rejected.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 4 (ANOMALY FLAG)\n\nVendor: Zenith Road Materials Co | Bid: USD 15.2M (−45.7% vs estimate)\n\nTECHNICAL (N/A — disqualified): Bid progressed to clarification stage only.\n\nANOMALY SCREENING: RED FLAG. Statistical analysis shows price is 3.1 standard deviations below the 4-bidder mean of USD 24.7M. The price is inconsistent with known market rates for hot-mix asphalt at current commodity prices (bitumen index: 142.3).\n\nCLARIFICATION RESPONSE: Vendor cited 'bulk purchase agreements' but failed to provide supporting documentation within the 7-day window. Explanation not substantiated.\n\nCOLLUSION SCREENING: CLEAR — no indicators.\n\nRECOMMENDATION: REJECT. Abnormally low bid. Front-loading risk and potential inability to complete contract. Rejection per WB Procurement Regulations paragraph 7.14.",
    },
  ] as any);

  // Bids for Solar Tender (evaluation complete — 5 vendors)
  await db.insert(bidsTable).values([
    {
      tenderId: solarTender!.id,
      vendorName: "Greentech Africa Consortium",
      vendorRef: "TIN-202401122",
      bidAmount: "54200000",
      currency: "USD",
      status: "shortlisted",
      rank: 1,
      technicalScore: "91",
      commercialScore: "89",
      compositeScore: "90.2",
      evaluatorNotes: "Highest-ranked bid. Consortium brings together Greentech Solar (lead, ISO 9001 + 14001), local EPC partner Solarfield Nigeria (40% local content), and O&M service provider Watts Africa. All 4 lots covered with dedicated site engineers. Performance guarantee: 98.5% uptime SLA with penalty clause.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 1\n\nVendor: Greentech Africa Consortium | Bid: USD 54.2M (−6.6% vs estimate USD 58M)\n\nTECHNICAL (91/100): 3 comparable mini-grid programmes (Ghana, Senegal, Rwanda) totalling 1,800 sites. Proprietary SCADA monitoring platform covers all 4 lots from a single dashboard. O&M plan includes spare parts depot in Lagos (2-hour response SLA). Local content: 44% (exceeds 30% target). Battery technology: LiFePO4 — industry-standard for tropical climates.\n\nCOMMERCIAL (89/100): Per-site cost USD 22,583 — competitive. Mobilisation: 5% — acceptable. Price escalation clause linked to CPI (capped at 3%) — reasonable. No unbalanced unit rates detected.\n\nCOMPOSITE SCORE (40/30/30 weighting): 90.2 — highest in register.\n\nANOMALY SCREENING: CLEAR. Price within normal band.\nCOLLUSION SCREENING: CLEAR. Submission metadata, IP addresses, and BoQ unit rates show no collusion indicators with any other bidder.\n\nRECOMMENDATION: SHORTLIST — RECOMMEND FOR AWARD. Best value-for-money. Strong local content. Proven technology.",
    },
    {
      tenderId: solarTender!.id,
      vendorName: "SunPower Infrastructure Ltd",
      vendorRef: "TIN-202399871",
      bidAmount: "56800000",
      currency: "USD",
      status: "shortlisted",
      rank: 2,
      technicalScore: "88",
      commercialScore: "82",
      compositeScore: "85.8",
      evaluatorNotes: "Strong technical proposal from established contractor. Price slightly above Rank-1 but within estimate. Local content at 31% marginally meets threshold. O&M plan adequate. Ranked second.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 2\n\nVendor: SunPower Infrastructure Ltd | Bid: USD 56.8M (−2.1% vs estimate)\n\nTECHNICAL (88/100): 2 comparable mini-grid projects (Nigeria — REA DARES programme, 450 sites; Côte d'Ivoire, 290 sites). Monocrystalline panel technology. Inverter brand: SMA Solar — tier-1 rated. Local content: 31% (meets minimum). Monitoring: cloud-based SCADA with 4G connectivity. Site surveys completed for Lots 1 and 2; Lots 3 and 4 desk-based only (minor deduction).\n\nCOMMERCIAL (82/100): Per-site cost USD 23,667. Mobilisation: 5.5%. Lot 4 (central monitoring) unit rates slightly above market benchmark.\n\nCOMPOSITE SCORE: 85.8 — second in register.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: SHORTLISTED. Technically strong but price premium over Rank-1 is not fully justified.",
    },
    {
      tenderId: solarTender!.id,
      vendorName: "Huawei Digital Power (West Africa)",
      vendorRef: "TIN-202388902",
      bidAmount: "51400000",
      currency: "USD",
      status: "shortlisted",
      rank: 3,
      technicalScore: "84",
      commercialScore: "95",
      compositeScore: "88.7",
      evaluatorNotes: "Lowest price with strong commercial score. Technical score reduced due to low local content (12% — below 30% threshold, penalty applied) and limited O&M local presence. Manual rank adjusted from AI rank 2 to rank 3 reflecting evaluator committee weighting of local content policy.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 2 (MANUAL OVERRIDE → RANK 3)\n\nVendor: Huawei Digital Power (West Africa) | Bid: USD 51.4M (−11.4% vs estimate)\n\nTECHNICAL (84/100): Huawei FusionSolar platform — market-leading monitoring capability. Panel and inverter specifications exceed minimum. However, local content is only 12% (−18 pts penalty per evaluation criteria). O&M office is Ghana-based; response time to Nigerian sites estimated 4-6 hours vs 2-hour SLA required. Proposes 3rd-party local O&M sub-contractor — agreement is non-binding MOU only.\n\nCOMMERCIAL (95/100): Lowest price in register at USD 21,417/site. Unit rates balanced and well-documented. Strong economies of scale from global supply chain.\n\nAI COMPOSITE SCORE: 88.7 — ranked 2nd by algorithm.\n\nANOMALY SCREENING: CLEAR. Price is lower than peers but supported by documented supply chain pricing.\nCOLLUSION SCREENING: CLEAR.\n\nMANUAL OVERRIDE: Evaluation Committee applied discretionary re-ranking per RFP Section 4.3 (local content policy priority). Rank adjusted from AI Rank 2 → Rank 3. Rationale: Non-compliance with 30% local content threshold is a substantive policy failure that the composite score formula under-penalises in this case.",
    },
    {
      tenderId: solarTender!.id,
      vendorName: "Volta Energy Systems GmbH",
      vendorRef: "REG-DE-229041",
      bidAmount: "61300000",
      currency: "USD",
      status: "rejected",
      rank: 4,
      technicalScore: "77",
      commercialScore: "68",
      compositeScore: "73.1",
      evaluatorNotes: "Both technical and commercial scores below shortlisting threshold of 75 composite. Price above estimate. Track record limited to European projects — no Sub-Saharan Africa reference. Rejected.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 4\n\nVendor: Volta Energy Systems GmbH | Bid: USD 61.3M (+5.7% vs estimate)\n\nTECHNICAL (77/100): European project references only (Germany, Netherlands). No tropical climate deployment experience. O&M plan does not address rainy-season maintenance protocols. Local partner agreement not submitted.\n\nCOMMERCIAL (68/100): Price above estimate. Lot 4 monitoring system cost is 2.3× market benchmark. Payment terms require 30% advance payment — above the programme's 15% cap.\n\nCOMPOSITE SCORE: 73.1 — below 75.0 shortlisting threshold.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: REJECT. Below shortlisting threshold. Price uncompetitive. No Sub-Saharan Africa track record.",
    },
    {
      tenderId: solarTender!.id,
      vendorName: "Radiance Solar & Storage Co",
      vendorRef: "TIN-202412005",
      bidAmount: "38900000",
      currency: "USD",
      status: "rejected",
      rank: 5,
      anomalyFlag: "Abnormally low bid — 32.9% below engineer estimate",
      collusionFlag: true,
      evaluatorNotes: "Disqualified. Price 32.9% below estimate — classified as abnormally low. Additionally, collusion screening flagged identical unit rates for 9 of 14 BoQ items with Volta Energy Systems GmbH. Submission IP addresses traced to same ISP block. Referred to Procurement Oversight Committee.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 5 (ANOMALY + COLLUSION — DISQUALIFIED)\n\nVendor: Radiance Solar & Storage Co | Bid: USD 38.9M (−32.9% vs estimate)\n\nANOMALY SCREENING: RED FLAG. Bid price is 2.7 standard deviations below the 5-bidder mean of USD 52.5M. Unit rates for solar panels, batteries, and inverters are inconsistent with current commodity indices. Vendor was requested to provide cost breakdown justification — response was incomplete.\n\nCOLLUSION SCREENING: RED FLAG — HIGH CONFIDENCE.\n► 9 of 14 BoQ unit rates are identical to Volta Energy Systems GmbH (items: solar panel supply, inverter supply, mounting structure, cable management, earthing system, SCADA hardware, commissioning, training, O&M year 1).\n► Submission timestamps 4 minutes apart.\n► IP geolocation: both submissions originated from the same ISP subnet (Lagos, subnet 196.49.x.x).\n► Directorship cross-reference: one common director identified in corporate registry search.\n\nRECOMMENDATION: DISQUALIFY AND REFER. Disqualify both Radiance Solar & Volta Energy Systems for suspected bid collusion. Refer to Procurement Oversight Committee and financing agency's Integrity Vice Presidency. Preserve all metadata as evidence.",
    },
  ] as any);

  // Bids for Mombasa tender (evaluated — 3 vendors, shortlisted + collusion)
  await db.insert(bidsTable).values([
    {
      tenderId: mombasaTender!.id,
      vendorName: "Liebherr Container Cranes GmbH",
      vendorRef: "REG-DE-447821",
      bidAmount: "38500000",
      currency: "USD",
      status: "shortlisted",
      rank: 1,
      technicalScore: "94",
      commercialScore: "88",
      compositeScore: "91.6",
      evaluatorNotes: "Top-ranked bid. Liebherr is the global market leader in port crane technology. Proposal includes 24-month performance warranty and resident engineer for commissioning. Factory acceptance test proposed in Ehingen, Germany. Delivery schedule 14 months — within project timeline.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 1\n\nVendor: Liebherr Container Cranes GmbH | Bid: USD 38.5M (+2.4% above ZPMC, −8.3% vs estimate)\n\nTECHNICAL (94/100): Liebherr LHM 800 crane — proven at 36 ports globally. STS crane outreach 63m (exceeds 60m spec). Lift capacity 104t under spreader. Automation-ready (port TOS integration). Spare parts availability: ex-stock Nairobi depot (48hr). Performance bond: 10%.\n\nCOMMERCIAL (88/100): Price within estimate. Payment terms: 20% advance, 70% on delivery, 10% on acceptance — standard. Delivery: 14 months. No escalation clause risk.\n\nCOMPOSITE SCORE: 91.6 — highest in register.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: SHORTLIST — RECOMMEND FOR AWARD APPROVAL. Best technical solution with proven track record.",
    },
    {
      tenderId: mombasaTender!.id,
      vendorName: "Konecranes Africa Ltd",
      vendorRef: "REG-KE-22041",
      bidAmount: "41800000",
      currency: "USD",
      status: "shortlisted",
      rank: 2,
      technicalScore: "79",
      commercialScore: "74",
      compositeScore: "77.1",
      evaluatorNotes: "Second-ranked bid. Konecranes has strong local presence (Nairobi service centre) and 68% local content. Price above Liebherr. Technical specification marginally meets minimum. Ranked second — would benefit programme local content objectives but price premium not justified.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 2\n\nVendor: Konecranes Africa Ltd | Bid: USD 41.8M (+8.6% vs estimate)\n\nTECHNICAL (79/100): Konecranes GOTTWALD ESP.7 — capable but fewer reference ports than Liebherr. Outreach 61m — meets minimum. Local content: 68% Kenyan (strong). Nairobi service centre provides rapid field support. Automation integration not included in base scope (optional add-on at extra cost).\n\nCOMMERCIAL (74/100): Highest price in the register. Mobilisation 8% — above benchmark. Local content premium partially justifies higher price but gap to Rank-1 is significant.\n\nCOMPOSITE SCORE: 77.1 — second in register.\n\nANOMALY SCREENING: CLEAR.\nCOLLUSION SCREENING: CLEAR.\n\nRECOMMENDATION: SHORTLISTED as reserve. Strong local content value but price premium of USD 3.3M over Rank-1 is not supported by performance differentials.",
    },
    {
      tenderId: mombasaTender!.id,
      vendorName: "ZPMC International",
      vendorRef: "REG-CN-88120",
      bidAmount: "33100000",
      currency: "USD",
      status: "rejected",
      rank: 3,
      technicalScore: "88",
      commercialScore: "93",
      compositeScore: "90.2",
      anomalyFlag: "Abnormally low bid — 21.2% below engineer estimate",
      collusionFlag: true,
      evaluatorNotes: "Disqualified despite high scores. AI collusion screening flagged identical IP metadata and unit rate patterns with a related entity. Referred to Procurement Oversight Committee. Abnormally low price classified under WB Procurement Regulations §7.14.",
      aiEvalSummary: "AI RANKING ANALYSIS — RANK 3 (ANOMALY + COLLUSION — DISQUALIFIED)\n\nVendor: ZPMC International | Bid: USD 33.1M (−21.2% vs estimate)\n\nTECHNICAL (88/100): Strong specifications. STS crane meets all requirements. ZPMC is the world's largest crane manufacturer by volume.\n\nCOMMERCIAL (93/100): Price significantly below estimate.\n\nANOMALY SCREENING: RED FLAG. Price 21.2% below estimate. Clarification requested — vendor cited 'strategic market entry pricing'. Justification not considered adequate under §7.14.\n\nCOLLUSION SCREENING: RED FLAG — HIGH CONFIDENCE.\n► Submission IP addresses for ZPMC and a related shell entity (ZPMC East Africa Trading Ltd, which submitted a non-compliant bid) are identical.\n► 7 of 12 BoQ unit prices are identical between the two submissions.\n► ZPMC East Africa registered 11 days before tender closing.\n\nRECOMMENDATION: DISQUALIFY. Refer to Procurement Oversight Committee. Notify financing agency Integrity Vice Presidency.",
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
    { entity: "bid", entityId: 3, action: "evaluated", actor: "Procurement Committee", detail: "Solar Tender: AI ranking complete — 5 bids scored. Rank 1: Greentech Africa Consortium (90.2). Collusion flag on Radiance Solar.", aiAttributed: true, projectId: solarProject.id, createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
    { entity: "bid", entityId: 4, action: "updated", actor: "Engr. Chidi Obi", detail: "Manual rank override applied — Huawei Digital Power adjusted Rank 2 → Rank 3 (local content policy)", aiAttributed: false, projectId: solarProject.id, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { entity: "tender", entityId: highwayTender!.id, action: "award_approved", actor: "Procurement Committee", detail: "Award approval signed off by all 3 departments (Operations, Finance, Technical). Contract to be issued to CRH Africa Materials Ltd.", aiAttributed: false, projectId: highwayProject.id, createdAt: new Date(Date.now() - 41 * 24 * 60 * 60 * 1000) },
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
