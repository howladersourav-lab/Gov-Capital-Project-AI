import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tenderReviewsTable = pgTable("tender_reviews", {
  id: serial("id").primaryKey(),
  tenderId: integer("tender_id").notNull(),
  teamRole: text("team_role").notNull(),
  status: text("status").notNull().default("pending"),
  comments: text("comments"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTenderReviewSchema = createInsertSchema(tenderReviewsTable).omit({ id: true, createdAt: true });
export type InsertTenderReview = z.infer<typeof insertTenderReviewSchema>;
export type TenderReview = typeof tenderReviewsTable.$inferSelect;
