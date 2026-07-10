import { mysqlTable, text, int, boolean, timestamp, date, decimal, varchar } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";

export const lunchCategories = ["main", "side", "drink", "dessert", "snack"] as const;
export const lunchMenuStatus = ["draft", "published", "closed"] as const;
export const lunchOrderStatus = ["pending", "confirmed", "preparing", "served", "cancelled"] as const;
export const lunchBillStatus = ["pending", "paid", "waived"] as const;
export const lunchSheetStatus = ["draft", "submitted", "approved", "rejected"] as const;
export const lunchMeetingStatus = ["scheduled", "completed", "cancelled"] as const;

export const lunchManagers = mysqlTable("lunch_managers", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  employeeId: int("employee_id").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchStaff = mysqlTable("lunch_staff", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  employeeId: int("employee_id").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchMonthlySheets = mysqlTable("lunch_monthly_sheets", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  yearMonth: varchar("year_month", { length: 7 }).notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  status: varchar("status", { length: 20, enum: lunchSheetStatus }).default("draft"),
  submittedById: int("submitted_by_id"),
  approvedById: int("approved_by_id"),
  submittedAt: timestamp("submitted_at"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchSheetEntries = mysqlTable("lunch_sheet_entries", {
  id: int("id").primaryKey().autoincrement(),
  sheetId: int("sheet_id").notNull(),
  employeeId: int("employee_id").notNull(),
  daysPresent: int("days_present").default(0),
  totalMeals: int("total_meals").default(0),
  grossAmount: decimal("gross_amount", { precision: 10, scale: 2 }).default("0"),
  subsidyAmount: decimal("subsidy_amount", { precision: 10, scale: 2 }).default("0"),
  netAmount: decimal("net_amount", { precision: 10, scale: 2 }).default("0"),
  notes: text("notes"),
});

export const lunchTeamMeetings = mysqlTable("lunch_team_meetings", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  meetingDate: timestamp("meeting_date").notNull(),
  location: varchar("location", { length: 255 }),
  status: varchar("status", { length: 20, enum: lunchMeetingStatus }).default("scheduled"),
  attendeeIds: text("attendee_ids"),
  createdById: int("created_by_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchMenuItems = mysqlTable("lunch_menu_items", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 50, enum: lunchCategories }).notNull(),
  description: text("description"),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  calories: int("calories"),
  isVegetarian: boolean("is_vegetarian").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchMenus = mysqlTable("lunch_menus", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  menuDate: date("menu_date").notNull(),
  title: varchar("title", { length: 255 }),
  status: varchar("status", { length: 20, enum: lunchMenuStatus }).default("draft"),
  createdById: int("created_by_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchMenuDayItems = mysqlTable("lunch_menu_day_items", {
  id: int("id").primaryKey().autoincrement(),
  menuId: int("menu_id").notNull(),
  menuItemId: int("menu_item_id").notNull(),
  availableQty: int("available_qty").default(100),
});

export const lunchOrders = mysqlTable("lunch_orders", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  employeeId: int("employee_id").notNull(),
  menuId: int("menu_id"),
  orderDate: date("order_date").notNull(),
  status: varchar("status", { length: 20, enum: lunchOrderStatus }).default("pending"),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).default("0"),
  subsidyAmount: decimal("subsidy_amount", { precision: 10, scale: 2 }).default("0"),
  netAmount: decimal("net_amount", { precision: 10, scale: 2 }).default("0"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchOrderLines = mysqlTable("lunch_order_lines", {
  id: int("id").primaryKey().autoincrement(),
  orderId: int("order_id").notNull(),
  menuItemId: int("menu_item_id").notNull(),
  quantity: int("quantity").notNull().default(1),
  unitPrice: decimal("unit_price", { precision: 10, scale: 2 }).notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
});

export const lunchBills = mysqlTable("lunch_bills", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull(),
  employeeId: int("employee_id").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  totalMeals: int("total_meals").default(0),
  grossAmount: decimal("gross_amount", { precision: 10, scale: 2 }).default("0"),
  subsidyAmount: decimal("subsidy_amount", { precision: 10, scale: 2 }).default("0"),
  netAmount: decimal("net_amount", { precision: 10, scale: 2 }).default("0"),
  status: varchar("status", { length: 20, enum: lunchBillStatus }).default("pending"),
  monthlySheetId: int("monthly_sheet_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const lunchSettings = mysqlTable("lunch_settings", {
  id: int("id").primaryKey().autoincrement(),
  orgId: int("org_id").notNull().unique(),
  orderCutoffTime: varchar("order_cutoff_time", { length: 10 }).default("11:00"),
  defaultSubsidy: decimal("default_subsidy", { precision: 10, scale: 2 }).default("50.00"),
  companyContributionPct: decimal("company_contribution_pct", { precision: 5, scale: 2 }).default("30.00"),
  billingCycleDay: int("billing_cycle_day").default(1),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertLunchMenuItemSchema = createInsertSchema(lunchMenuItems).omit({ id: true, createdAt: true });
export const insertLunchMenuSchema = createInsertSchema(lunchMenus).omit({ id: true, createdAt: true });
export const insertLunchOrderSchema = createInsertSchema(lunchOrders).omit({ id: true, createdAt: true });
export const insertLunchManagerSchema = createInsertSchema(lunchManagers).omit({ id: true, createdAt: true });

export type LunchMenuItem = typeof lunchMenuItems.$inferSelect;
export type LunchMenu = typeof lunchMenus.$inferSelect;
export type LunchOrder = typeof lunchOrders.$inferSelect;
export type LunchBill = typeof lunchBills.$inferSelect;
export type LunchManager = typeof lunchManagers.$inferSelect;
export type LunchStaff = typeof lunchStaff.$inferSelect;
export type LunchMonthlySheet = typeof lunchMonthlySheets.$inferSelect;
export type LunchSheetEntry = typeof lunchSheetEntries.$inferSelect;
export type LunchTeamMeeting = typeof lunchTeamMeetings.$inferSelect;
export type LunchSettings = typeof lunchSettings.$inferSelect;
