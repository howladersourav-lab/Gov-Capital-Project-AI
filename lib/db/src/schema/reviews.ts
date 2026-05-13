import { pgTable, text, serial, timestamp, numeric, integer, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  type: text("type").notNull(),
  reviewDate: date("review_date").notNull(),
  status: text("status").notNull().default("draft"),
  physicalProgress: numeric("physical_progress", { precision: 5, scale: 2 }),
  financialProgress: numeric("financial_progress", { precision: 5, scale: 2 }),
  disbursementActual: numeric("disbursement_actual", { precision: 18, scale: 2 }),
  disbursementPlan: numeric("disbursement_plan", { precision: 18, scale: 2 }),
  issues: text("issues"),
  risks: text("risks"),
  actions: text("actions"),
  aiDraftReport: text("ai_draft_report"),
  forecastToCompletion: text("forecast_to_completion"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertReviewSchema = createInsertSchema(reviewsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviewsTable.$inferSelect;
