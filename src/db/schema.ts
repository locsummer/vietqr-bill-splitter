import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export type DiscountType = "amount" | "percent";
export type RoundingMode = "exact" | "ceil_1000";

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 32 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    bankBin: varchar("bank_bin", { length: 16 }).notNull(),
    accountNo: varchar("account_no", { length: 40 }).notNull(),
    accountName: varchar("account_name", { length: 120 }),
    taxPercent: numeric("tax_percent", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    serviceFeePercent: numeric("service_fee_percent", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("0"),
    discountValue: integer("discount_value").notNull().default(0),
    discountType: varchar("discount_type", { length: 16 })
      .$type<DiscountType>()
      .notNull()
      .default("amount"),
    roundingMode: varchar("rounding_mode", { length: 16 })
      .$type<RoundingMode>()
      .notNull()
      .default("exact"),
    editSecret: varchar("edit_secret", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("bills_slug_unique_idx").on(table.slug)]
);

export const participants = pgTable(
  "participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    isPaid: boolean("is_paid").notNull().default(false),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (table) => [index("participants_bill_id_idx").on(table.billId)]
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 160 }).notNull(),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull().default(1),
  },
  (table) => [index("items_bill_id_idx").on(table.billId)]
);

export const itemAssignments = pgTable(
  "item_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    shareWeight: numeric("share_weight", { precision: 5, scale: 2 })
      .notNull()
      .default("1"),
  },
  (table) => [
    uniqueIndex("item_assignments_item_participant_unique_idx").on(
      table.itemId,
      table.participantId
    ),
    index("item_assignments_participant_id_idx").on(table.participantId),
  ]
);

export const billsRelations = relations(bills, ({ many }) => ({
  participants: many(participants),
  items: many(items),
}));

export const participantsRelations = relations(
  participants,
  ({ one, many }) => ({
    bill: one(bills, {
      fields: [participants.billId],
      references: [bills.id],
    }),
    assignments: many(itemAssignments),
  })
);

export const itemsRelations = relations(items, ({ one, many }) => ({
  bill: one(bills, {
    fields: [items.billId],
    references: [bills.id],
  }),
  assignments: many(itemAssignments),
}));

export const itemAssignmentsRelations = relations(
  itemAssignments,
  ({ one }) => ({
    item: one(items, {
      fields: [itemAssignments.itemId],
      references: [items.id],
    }),
    participant: one(participants, {
      fields: [itemAssignments.participantId],
      references: [participants.id],
    }),
  })
);

export type BillRow = typeof bills.$inferSelect;
export type NewBillRow = typeof bills.$inferInsert;
export type ParticipantRow = typeof participants.$inferSelect;
export type NewParticipantRow = typeof participants.$inferInsert;
export type ItemRow = typeof items.$inferSelect;
export type NewItemRow = typeof items.$inferInsert;
export type ItemAssignmentRow = typeof itemAssignments.$inferSelect;
export type NewItemAssignmentRow = typeof itemAssignments.$inferInsert;
