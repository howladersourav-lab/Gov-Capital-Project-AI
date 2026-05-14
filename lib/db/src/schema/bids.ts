import { pgTable, text, serial, timestamp, numeric, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const bidsTable = pgTable("bids", {
  id: serial("id").primaryKey(),
  tenderId: integer("tender_id").notNull(),
  vendorName: text("vendor_name").notNull(),
  vendorRef: text("vendor_ref"),
  bidAmount: numeric("bid_amount", { precision: 18, scale: 2 }).notNull(),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("submitted"),
  technicalScore: numeric("technical_score", { precision: 5, scale: 2 }),
  commercialScore: numeric("commercial_score", { precision: 5, scale: 2 }),
  compositeScore: numeric("composite_score", { precision: 5, scale: 2 }),
  anomalyFlag: text("anomaly_flag"),
  collusionFlag: boolean("collusion_flag"),
  evaluatorNotes: text("evaluator_notes"),
  aiEvalSummary: text("ai_eval_summary"),
  rank: integer("rank"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBidSchema = createInsertSchema(bidsTable).omit({ id: true, createdAt: true, updatedAt: true, submittedAt: true });
export type InsertBid = z.infer<typeof insertBidSchema>;
export type Bid = typeof bidsTable.$inferSelect;
