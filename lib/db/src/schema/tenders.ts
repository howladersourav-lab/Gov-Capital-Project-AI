import { pgTable, text, serial, timestamp, numeric, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tendersTable = pgTable("tenders", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  title: text("title").notNull(),
  procurementMethod: text("procurement_method").notNull(),
  status: text("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  closingDate: timestamp("closing_date", { withTimezone: true }),
  estimatedValue: numeric("estimated_value", { precision: 18, scale: 2 }),
  currency: text("currency").default("USD"),
  itbText: text("itb_text"),
  boqText: text("boq_text"),
  evalCriteria: text("eval_criteria"),
  aiDraftPack: text("ai_draft_pack"),
  awardedBidId: integer("awarded_bid_id"),
  portalRef: text("portal_ref"),
  portalPublishedAt: timestamp("portal_published_at", { withTimezone: true }),
  awardApprovals: jsonb("award_approvals"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTenderSchema = createInsertSchema(tendersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTender = z.infer<typeof insertTenderSchema>;
export type Tender = typeof tendersTable.$inferSelect;
