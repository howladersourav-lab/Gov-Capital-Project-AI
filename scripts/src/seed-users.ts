import { db, usersTable, masterDataTable, appSettingsTable } from "@workspace/db";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

async function seedUsers() {
  console.log("Seeding users, master data, and app settings…");

  const SALT = 10;

  const users = [
    { name: "System Administrator", email: "admin@govcap.gov", username: "admin", password: "admin123", role: "admin", department: "IT & Administration", avatarInitials: "SA" },
    { name: "Aisha Kamara", email: "a.kamara@govcap.gov", username: "pm.kamara", password: "pm123", role: "project_manager", department: "Project Delivery Unit", avatarInitials: "AK" },
    { name: "Engr. Chidi Obi", email: "c.obi@govcap.gov", username: "proc.obi", password: "proc123", role: "procurement_officer", department: "Procurement Directorate", avatarInitials: "CO" },
    { name: "Ms. Priya Sharma", email: "p.sharma@govcap.gov", username: "fin.sharma", password: "fin123", role: "finance_officer", department: "Finance & Accounts", avatarInitials: "PS" },
    { name: "Dr. Kwame Asante", email: "k.asante@govcap.gov", username: "audit.asante", password: "audit123", role: "auditor", department: "Internal Audit", avatarInitials: "KA" },
  ];

  for (const u of users) {
    const existing = await db.select().from(usersTable).where(eq(usersTable.username, u.username));
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash(u.password, SALT);
      await db.insert(usersTable).values({
        name: u.name, email: u.email, username: u.username, passwordHash,
        role: u.role, department: u.department, avatarInitials: u.avatarInitials,
      });
      console.log(`  Created user: ${u.username} (${u.role})`);
    } else {
      console.log(`  Skipped existing user: ${u.username}`);
    }
  }

  const masterData = [
    // Implementing Agencies
    { category: "implementing_agency", code: "FMWH", label: "Federal Ministry of Works & Housing", description: "Nigeria — Roads, Buildings", sortOrder: 1 },
    { category: "implementing_agency", code: "REA", label: "Rural Electrification Agency", description: "Nigeria — Off-grid Energy", sortOrder: 2 },
    { category: "implementing_agency", code: "GWC", label: "Ghana Water Company Limited", description: "Ghana — Water Supply", sortOrder: 3 },
    { category: "implementing_agency", code: "FMOH", label: "Federal Ministry of Health", description: "Nigeria — Health Infrastructure", sortOrder: 4 },
    { category: "implementing_agency", code: "KPA", label: "Kenya Ports Authority", description: "Kenya — Port Development", sortOrder: 5 },
    { category: "implementing_agency", code: "DAWASA", label: "DAWASA Urban Authority", description: "Tanzania — Urban Infrastructure", sortOrder: 6 },
    // Sectors
    { category: "sector", code: "TRANSPORT", label: "Transport & Highways", sortOrder: 1 },
    { category: "sector", code: "ENERGY", label: "Energy & Power", sortOrder: 2 },
    { category: "sector", code: "WATER", label: "Water & Sanitation", sortOrder: 3 },
    { category: "sector", code: "HEALTH", label: "Health Infrastructure", sortOrder: 4 },
    { category: "sector", code: "EDUCATION", label: "Education Facilities", sortOrder: 5 },
    { category: "sector", code: "ICT", label: "Information & Communications", sortOrder: 6 },
    { category: "sector", code: "AGRIC", label: "Agriculture & Irrigation", sortOrder: 7 },
    { category: "sector", code: "URBAN", label: "Urban Development", sortOrder: 8 },
    // Funding Sources
    { category: "funding_source", code: "GOV_OWN", label: "Government Own Revenue", description: "Domestically financed", sortOrder: 1 },
    { category: "funding_source", code: "WORLD_BANK", label: "World Bank / IDA", description: "International Development Association", sortOrder: 2 },
    { category: "funding_source", code: "AfDB", label: "African Development Bank", description: "AfDB Loan / Grant", sortOrder: 3 },
    { category: "funding_source", code: "MDB", label: "Multilateral Development Bank", description: "General MDB financing", sortOrder: 4 },
    { category: "funding_source", code: "DEV_FUND", label: "Development Fund", description: "Bilateral development fund", sortOrder: 5 },
    { category: "funding_source", code: "DONOR", label: "Donor Grant", description: "Grant from bilateral donor", sortOrder: 6 },
    { category: "funding_source", code: "PPP", label: "Public-Private Partnership", description: "PPP arrangement", sortOrder: 7 },
    // Currencies
    { category: "currency", code: "INR", label: "Indian Rupee", description: "₹ — Default platform currency", sortOrder: 1 },
    { category: "currency", code: "USD", label: "US Dollar", description: "$ — 1 USD = 84.5 INR", sortOrder: 2 },
    { category: "currency", code: "EUR", label: "Euro", description: "€ — 1 EUR = 91.2 INR", sortOrder: 3 },
    { category: "currency", code: "GBP", label: "British Pound", description: "£ — 1 GBP = 107.8 INR", sortOrder: 4 },
    { category: "currency", code: "NGN", label: "Nigerian Naira", description: "₦ — 1 NGN = 0.056 INR", sortOrder: 5 },
    { category: "currency", code: "KES", label: "Kenyan Shilling", description: "KSh — 1 KES = 0.65 INR", sortOrder: 6 },
    { category: "currency", code: "GHS", label: "Ghanaian Cedi", description: "₵ — 1 GHS = 5.8 INR", sortOrder: 7 },
    // Risk Categories
    { category: "risk_category", code: "LOW", label: "Low Risk", description: "Minimal delivery concerns", sortOrder: 1 },
    { category: "risk_category", code: "MEDIUM", label: "Medium Risk", description: "Some delivery concerns — monitor closely", sortOrder: 2 },
    { category: "risk_category", code: "HIGH", label: "High Risk", description: "Significant concerns — escalate", sortOrder: 3 },
    { category: "risk_category", code: "CRITICAL", label: "Critical Risk", description: "Project at risk — immediate action required", sortOrder: 4 },
    // Procurement Methods
    { category: "procurement_method", code: "ICB", label: "International Competitive Bidding", description: "Open to all qualified international firms", sortOrder: 1 },
    { category: "procurement_method", code: "NCB", label: "National Competitive Bidding", description: "Open to national firms only", sortOrder: 2 },
    { category: "procurement_method", code: "QCBS", label: "Quality & Cost-Based Selection", description: "Consultants — balanced quality/cost", sortOrder: 3 },
    { category: "procurement_method", code: "SINGLE", label: "Single Source / Direct Contracting", description: "No competition — justified exceptions only", sortOrder: 4 },
    { category: "procurement_method", code: "SHOPPING", label: "Request for Quotations", description: "Small value procurements", sortOrder: 5 },
    // Countries
    { category: "country", code: "NG", label: "Nigeria", sortOrder: 1 },
    { category: "country", code: "GH", label: "Ghana", sortOrder: 2 },
    { category: "country", code: "KE", label: "Kenya", sortOrder: 3 },
    { category: "country", code: "TZ", label: "Tanzania", sortOrder: 4 },
    { category: "country", code: "IN", label: "India", sortOrder: 5 },
    { category: "country", code: "ET", label: "Ethiopia", sortOrder: 6 },
    { category: "country", code: "SN", label: "Senegal", sortOrder: 7 },
  ];

  for (const md of masterData) {
    const existing = await db.select().from(masterDataTable)
      .where(eq(masterDataTable.code, md.code));
    if (existing.length === 0) {
      await db.insert(masterDataTable).values({ ...md, description: md.description ?? null });
    }
  }
  console.log(`  Seeded ${masterData.length} master data entries`);

  const defaults: { key: string; value: string }[] = [
    { key: "branding", value: JSON.stringify({ appName: "GovCap", tagline: "Capital Projects Platform", primaryColor: "default", logoText: "GC" }) },
    { key: "roleMenuAccess", value: JSON.stringify({ dashboard: ["admin","project_manager","procurement_officer","finance_officer","auditor"], projects: ["admin","project_manager","procurement_officer","finance_officer"], audit: ["admin","project_manager","procurement_officer","finance_officer","auditor"], masterData: ["admin"], settings: ["admin"] }) },
    { key: "defaultCurrency", value: "INR" },
  ];
  for (const s of defaults) {
    const existing = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, s.key));
    if (existing.length === 0) {
      await db.insert(appSettingsTable).values(s);
      console.log(`  Set default setting: ${s.key}`);
    }
  }

  console.log("\nUser seed complete!");
  console.log("  Login credentials:");
  for (const u of users) console.log(`    ${u.username} / ${u.password} → ${u.role}`);
  process.exit(0);
}

seedUsers().catch(e => { console.error(e); process.exit(1); });
