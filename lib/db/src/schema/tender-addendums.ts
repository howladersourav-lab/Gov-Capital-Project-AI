import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";

export const tenderAddendumsTable = pgTable("tender_addendums", {
  id: serial("id").primaryKey(),
  tenderId: integer("tender_id").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  content: text("content").notNull(),
  description: text("description"),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export type TenderAddendum = typeof tenderAddendumsTable.$inferSelect;
