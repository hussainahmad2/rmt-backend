import { db } from "../db";
import { eq, and, desc, gte, lte, sql } from "drizzle-orm";
import {
  lunchManagers, lunchStaff, lunchMenuItems, lunchMenus, lunchMenuDayItems,
  lunchOrders, lunchOrderLines, lunchBills, lunchSettings,
  lunchMonthlySheets, lunchSheetEntries, lunchTeamMeetings,
  employees,
} from "@shared/schema";

export const lunchStorage = {
  async getSettings(orgId: number) {
    const [s] = await db.select().from(lunchSettings).where(eq(lunchSettings.orgId, orgId));
    if (s) return s;
    await db.insert(lunchSettings).values({ orgId });
    const [created] = await db.select().from(lunchSettings).where(eq(lunchSettings.orgId, orgId));
    return created!;
  },

  async updateSettings(orgId: number, data: Partial<typeof lunchSettings.$inferInsert>) {
    await db.update(lunchSettings).set(data).where(eq(lunchSettings.orgId, orgId));
    return this.getSettings(orgId);
  },

  async getManagers(orgId: number) {
    const managers = await db.select().from(lunchManagers).where(eq(lunchManagers.orgId, orgId));
    const result = [];
    for (const m of managers) {
      const emp = await db.query.employees.findFirst({
        where: eq(employees.id, m.employeeId),
        with: { user: true, department: true },
      });
      result.push({ ...m, employee: emp });
    }
    return result;
  },

  async addManager(orgId: number, employeeId: number) {
    const existing = await db.select().from(lunchManagers)
      .where(and(eq(lunchManagers.orgId, orgId), eq(lunchManagers.employeeId, employeeId)));
    if (existing.length) return existing[0];
    const [res] = await db.insert(lunchManagers).values({ orgId, employeeId });
    const [row] = await db.select().from(lunchManagers).where(eq(lunchManagers.id, res.insertId));
    return row!;
  },

  async removeManager(id: number) {
    await db.delete(lunchManagers).where(eq(lunchManagers.id, id));
  },

  async getStaff(orgId: number) {
    const staff = await db.select().from(lunchStaff).where(eq(lunchStaff.orgId, orgId));
    const result = [];
    for (const s of staff) {
      const emp = await db.query.employees.findFirst({
        where: eq(employees.id, s.employeeId),
        with: { user: true, department: true },
      });
      result.push({ ...s, employee: emp });
    }
    return result;
  },

  async addStaff(orgId: number, employeeId: number) {
    const existing = await db.select().from(lunchStaff)
      .where(and(eq(lunchStaff.orgId, orgId), eq(lunchStaff.employeeId, employeeId)));
    if (existing.length) return existing[0];
    const [res] = await db.insert(lunchStaff).values({ orgId, employeeId });
    const [row] = await db.select().from(lunchStaff).where(eq(lunchStaff.id, res.insertId));
    return row!;
  },

  async removeStaff(id: number) {
    await db.delete(lunchStaff).where(eq(lunchStaff.id, id));
  },

  async getMonthlySheets(orgId: number) {
    const sheets = await db.select().from(lunchMonthlySheets)
      .where(eq(lunchMonthlySheets.orgId, orgId))
      .orderBy(desc(lunchMonthlySheets.yearMonth));
    return sheets;
  },

  async getMonthlySheet(sheetId: number) {
    const [sheet] = await db.select().from(lunchMonthlySheets).where(eq(lunchMonthlySheets.id, sheetId));
    if (!sheet) return null;
    const entries = await db.select().from(lunchSheetEntries).where(eq(lunchSheetEntries.sheetId, sheetId));
    const enriched = [];
    for (const entry of entries) {
      const emp = await db.query.employees.findFirst({
        where: eq(employees.id, entry.employeeId),
        with: { user: true, department: true },
      });
      enriched.push({ ...entry, employee: emp });
    }
    let submittedBy = null;
    let approvedBy = null;
    if (sheet.submittedById) {
      submittedBy = await db.query.employees.findFirst({
        where: eq(employees.id, sheet.submittedById),
        with: { user: true },
      });
    }
    if (sheet.approvedById) {
      approvedBy = await db.query.employees.findFirst({
        where: eq(employees.id, sheet.approvedById),
        with: { user: true },
      });
    }
    return { ...sheet, entries: enriched, submittedBy, approvedBy };
  },

  async createMonthlySheet(orgId: number, yearMonth: string, createdById?: number) {
    const existing = await db.select().from(lunchMonthlySheets)
      .where(and(eq(lunchMonthlySheets.orgId, orgId), eq(lunchMonthlySheets.yearMonth, yearMonth)));
    if (existing.length) return this.getMonthlySheet(existing[0].id);

    const [y, m] = yearMonth.split("-").map(Number);
    const periodStart = `${yearMonth}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const periodEnd = `${yearMonth}-${String(lastDay).padStart(2, "0")}`;

    const [res] = await db.insert(lunchMonthlySheets).values({
      orgId,
      yearMonth,
      periodStart: new Date(periodStart),
      periodEnd: new Date(periodEnd),
      status: "draft",
      notes: createdById ? `Created by employee #${createdById}` : undefined,
    });
    return this.getMonthlySheet(res.insertId);
  },

  async saveSheetEntries(sheetId: number, entries: {
    employeeId: number;
    daysPresent: number;
    totalMeals: number;
    grossAmount: number;
    subsidyAmount: number;
    netAmount: number;
    notes?: string;
  }[]) {
    const [sheet] = await db.select().from(lunchMonthlySheets).where(eq(lunchMonthlySheets.id, sheetId));
    if (!sheet) throw new Error("Sheet not found");
    if (sheet.status !== "draft" && sheet.status !== "rejected") {
      throw new Error("Only draft or rejected sheets can be edited");
    }

    await db.delete(lunchSheetEntries).where(eq(lunchSheetEntries.sheetId, sheetId));
    if (entries.length) {
      await db.insert(lunchSheetEntries).values(
        entries.map((e) => ({
          sheetId,
          employeeId: e.employeeId,
          daysPresent: e.daysPresent,
          totalMeals: e.totalMeals,
          grossAmount: String(e.grossAmount),
          subsidyAmount: String(e.subsidyAmount),
          netAmount: String(e.netAmount),
          notes: e.notes,
        }))
      );
    }
    return this.getMonthlySheet(sheetId);
  },

  async submitMonthlySheet(sheetId: number, submittedById: number) {
    const [sheet] = await db.select().from(lunchMonthlySheets).where(eq(lunchMonthlySheets.id, sheetId));
    if (!sheet) throw new Error("Sheet not found");
    if (sheet.status !== "draft" && sheet.status !== "rejected") {
      throw new Error("Sheet cannot be submitted in current status");
    }
    const entries = await db.select().from(lunchSheetEntries).where(eq(lunchSheetEntries.sheetId, sheetId));
    if (!entries.length) throw new Error("Add at least one employee entry before submitting");

    await db.update(lunchMonthlySheets).set({
      status: "submitted",
      submittedById,
      submittedAt: new Date(),
      rejectionReason: null,
    }).where(eq(lunchMonthlySheets.id, sheetId));
    return this.getMonthlySheet(sheetId);
  },

  async approveMonthlySheet(sheetId: number, approvedById: number) {
    const sheet = await this.getMonthlySheet(sheetId);
    if (!sheet) throw new Error("Sheet not found");
    if (sheet.status !== "submitted") throw new Error("Only submitted sheets can be approved");

    await db.delete(lunchBills).where(eq(lunchBills.monthlySheetId, sheetId));

    for (const entry of sheet.entries) {
      await db.insert(lunchBills).values({
        orgId: sheet.orgId,
        employeeId: entry.employeeId,
        periodStart: new Date(String(sheet.periodStart)),
        periodEnd: new Date(String(sheet.periodEnd)),
        totalMeals: entry.totalMeals,
        grossAmount: entry.grossAmount,
        subsidyAmount: entry.subsidyAmount,
        netAmount: entry.netAmount,
        status: "pending",
        monthlySheetId: sheetId,
      });
    }

    await db.update(lunchMonthlySheets).set({
      status: "approved",
      approvedById,
      approvedAt: new Date(),
    }).where(eq(lunchMonthlySheets.id, sheetId));
    return this.getMonthlySheet(sheetId);
  },

  async rejectMonthlySheet(sheetId: number, approvedById: number, reason: string) {
    const [sheet] = await db.select().from(lunchMonthlySheets).where(eq(lunchMonthlySheets.id, sheetId));
    if (!sheet) throw new Error("Sheet not found");
    if (sheet.status !== "submitted") throw new Error("Only submitted sheets can be rejected");

    await db.update(lunchMonthlySheets).set({
      status: "rejected",
      approvedById,
      approvedAt: new Date(),
      rejectionReason: reason,
    }).where(eq(lunchMonthlySheets.id, sheetId));
    return this.getMonthlySheet(sheetId);
  },

  async getMeetings(orgId: number) {
    const meetings = await db.select().from(lunchTeamMeetings)
      .where(eq(lunchTeamMeetings.orgId, orgId))
      .orderBy(desc(lunchTeamMeetings.meetingDate));
    const result = [];
    for (const meeting of meetings) {
      let createdBy = null;
      if (meeting.createdById) {
        createdBy = await db.query.employees.findFirst({
          where: eq(employees.id, meeting.createdById),
          with: { user: true },
        });
      }
      const attendeeIds: number[] = meeting.attendeeIds ? JSON.parse(meeting.attendeeIds) : [];
      const attendees = [];
      for (const id of attendeeIds) {
        const emp = await db.query.employees.findFirst({
          where: eq(employees.id, id),
          with: { user: true },
        });
        if (emp) attendees.push(emp);
      }
      result.push({ ...meeting, createdBy, attendees, attendeeIds });
    }
    return result;
  },

  async createMeeting(orgId: number, data: {
    title: string;
    description?: string;
    meetingDate: string;
    location?: string;
    attendeeIds?: number[];
    createdById?: number;
  }) {
    const [res] = await db.insert(lunchTeamMeetings).values({
      orgId,
      title: data.title,
      description: data.description,
      meetingDate: new Date(data.meetingDate),
      location: data.location,
      attendeeIds: data.attendeeIds?.length ? JSON.stringify(data.attendeeIds) : null,
      createdById: data.createdById,
      status: "scheduled",
    });
    const meetings = await this.getMeetings(orgId);
    return meetings.find((m) => m.id === res.insertId)!;
  },

  async updateMeetingStatus(meetingId: number, status: string) {
    await db.update(lunchTeamMeetings).set({ status: status as any }).where(eq(lunchTeamMeetings.id, meetingId));
    const [meeting] = await db.select().from(lunchTeamMeetings).where(eq(lunchTeamMeetings.id, meetingId));
    return meeting;
  },

  async getMenuItems(orgId: number) {
    return db.select().from(lunchMenuItems)
      .where(eq(lunchMenuItems.orgId, orgId))
      .orderBy(lunchMenuItems.category, lunchMenuItems.name);
  },

  async createMenuItem(orgId: number, data: Omit<typeof lunchMenuItems.$inferInsert, "orgId">) {
    const [res] = await db.insert(lunchMenuItems).values({ ...data, orgId });
    const [row] = await db.select().from(lunchMenuItems).where(eq(lunchMenuItems.id, res.insertId));
    return row!;
  },

  async updateMenuItem(id: number, data: Partial<typeof lunchMenuItems.$inferInsert>) {
    await db.update(lunchMenuItems).set(data).where(eq(lunchMenuItems.id, id));
    const [row] = await db.select().from(lunchMenuItems).where(eq(lunchMenuItems.id, id));
    return row;
  },

  async getMenus(orgId: number) {
    return db.select().from(lunchMenus).where(eq(lunchMenus.orgId, orgId)).orderBy(desc(lunchMenus.menuDate));
  },

  async getMenuByDate(orgId: number, menuDate: string) {
    const [menu] = await db.select().from(lunchMenus)
      .where(and(eq(lunchMenus.orgId, orgId), eq(lunchMenus.menuDate, new Date(menuDate))));
    if (!menu) return null;
    const dayItems = await db.select({
      dayItem: lunchMenuDayItems,
      item: lunchMenuItems,
    }).from(lunchMenuDayItems)
      .innerJoin(lunchMenuItems, eq(lunchMenuDayItems.menuItemId, lunchMenuItems.id))
      .where(eq(lunchMenuDayItems.menuId, menu.id));
    return { ...menu, items: dayItems.map((d) => ({ ...d.item, availableQty: d.dayItem.availableQty, dayItemId: d.dayItem.id })) };
  },

  async createMenu(orgId: number, data: { menuDate: string; title?: string; itemIds?: number[]; createdById?: number }) {
    const [res] = await db.insert(lunchMenus).values({
      orgId,
      menuDate: new Date(data.menuDate),
      title: data.title || `Menu ${data.menuDate}`,
      status: "draft",
      createdById: data.createdById,
    });
    const menuId = res.insertId;
    if (data.itemIds?.length) {
      await db.insert(lunchMenuDayItems).values(
        data.itemIds.map((menuItemId) => ({ menuId, menuItemId }))
      );
    }
    const [menu] = await db.select().from(lunchMenus).where(eq(lunchMenus.id, menuId));
    return menu!;
  },

  async publishMenu(menuId: number) {
    await db.update(lunchMenus).set({ status: "published" }).where(eq(lunchMenus.id, menuId));
    const [menu] = await db.select().from(lunchMenus).where(eq(lunchMenus.id, menuId));
    return menu;
  },

  async getOrders(orgId: number, filters?: { date?: string; employeeId?: number; status?: string }) {
    const conditions = [eq(lunchOrders.orgId, orgId)];
    if (filters?.date) conditions.push(eq(lunchOrders.orderDate, new Date(filters.date)));
    if (filters?.employeeId) conditions.push(eq(lunchOrders.employeeId, filters.employeeId));
    if (filters?.status) conditions.push(eq(lunchOrders.status, filters.status as any));

    const orders = await db.select().from(lunchOrders).where(and(...conditions)).orderBy(desc(lunchOrders.createdAt));
    const result = [];
    for (const order of orders) {
      const lines = await db.select({
        line: lunchOrderLines,
        item: lunchMenuItems,
      }).from(lunchOrderLines)
        .innerJoin(lunchMenuItems, eq(lunchOrderLines.menuItemId, lunchMenuItems.id))
        .where(eq(lunchOrderLines.orderId, order.id));
      const emp = await db.query.employees.findFirst({
        where: eq(employees.id, order.employeeId),
        with: { user: true, department: true },
      });
      result.push({
        ...order,
        employee: emp,
        lines: lines.map((l) => ({ ...l.line, item: l.item })),
      });
    }
    return result;
  },

  async createOrder(orgId: number, data: {
    employeeId: number;
    menuId?: number;
    orderDate: string;
    lines: { menuItemId: number; quantity: number }[];
    notes?: string;
  }) {
    const settings = await this.getSettings(orgId);
    const subsidy = Number(settings.defaultSubsidy || 0);
    const pct = Number(settings.companyContributionPct || 0);

    let total = 0;
    const lineData = [];
    for (const line of data.lines) {
      const [item] = await db.select().from(lunchMenuItems).where(eq(lunchMenuItems.id, line.menuItemId));
      if (!item) continue;
      const unitPrice = Number(item.price);
      const subtotal = unitPrice * line.quantity;
      total += subtotal;
      lineData.push({ menuItemId: line.menuItemId, quantity: line.quantity, unitPrice: String(unitPrice), subtotal: String(subtotal) });
    }

    const subsidyAmount = Math.min(subsidy, total * (pct / 100));
    const netAmount = total - subsidyAmount;

    const [orderRes] = await db.insert(lunchOrders).values({
      orgId,
      employeeId: data.employeeId,
      menuId: data.menuId,
      orderDate: new Date(data.orderDate),
      status: "confirmed",
      totalAmount: String(total),
      subsidyAmount: String(subsidyAmount),
      netAmount: String(netAmount),
      notes: data.notes,
    });

    const orderId = orderRes.insertId;
    if (lineData.length) {
      await db.insert(lunchOrderLines).values(lineData.map((l) => ({ ...l, orderId })));
    }

    const [order] = await db.select().from(lunchOrders).where(eq(lunchOrders.id, orderId));
    return order!;
  },

  async updateOrderStatus(orderId: number, status: string) {
    await db.update(lunchOrders).set({ status: status as any }).where(eq(lunchOrders.id, orderId));
    const [order] = await db.select().from(lunchOrders).where(eq(lunchOrders.id, orderId));
    return order;
  },

  async getBills(orgId: number, periodStart?: string, periodEnd?: string) {
    const conditions = [eq(lunchBills.orgId, orgId)];
    if (periodStart) conditions.push(gte(lunchBills.periodStart, new Date(periodStart)));
    if (periodEnd) conditions.push(lte(lunchBills.periodEnd, new Date(periodEnd)));
    const bills = await db.select().from(lunchBills).where(and(...conditions)).orderBy(desc(lunchBills.periodEnd));
    const result = [];
    for (const bill of bills) {
      const emp = await db.query.employees.findFirst({
        where: eq(employees.id, bill.employeeId),
        with: { user: true, department: true },
      });
      result.push({ ...bill, employee: emp });
    }
    return result;
  },

  async generateBills(orgId: number, periodStart: string, periodEnd: string) {
    const orders = await this.getOrders(orgId);
    const periodOrders = orders.filter(
      (o) => String(o.orderDate) >= periodStart && String(o.orderDate) <= periodEnd && o.status !== "cancelled"
    );

    const byEmployee: Record<number, typeof periodOrders> = {};
    for (const o of periodOrders) {
      if (!byEmployee[o.employeeId]) byEmployee[o.employeeId] = [];
      byEmployee[o.employeeId].push(o);
    }

    const bills = [];
    for (const [empId, empOrders] of Object.entries(byEmployee)) {
      const gross = empOrders.reduce((s, o) => s + Number(o.totalAmount), 0);
      const subsidy = empOrders.reduce((s, o) => s + Number(o.subsidyAmount), 0);
      const net = empOrders.reduce((s, o) => s + Number(o.netAmount), 0);
      const [res] = await db.insert(lunchBills).values({
        orgId,
        employeeId: Number(empId),
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        totalMeals: empOrders.length,
        grossAmount: String(gross),
        subsidyAmount: String(subsidy),
        netAmount: String(net),
        status: "pending",
      });
      const [bill] = await db.select().from(lunchBills).where(eq(lunchBills.id, res.insertId));
      bills.push(bill);
    }
    return bills;
  },

  async getStats(orgId: number) {
    const orders = await this.getOrders(orgId);
    const items = await this.getMenuItems(orgId);
    const menus = await this.getMenus(orgId);
    const bills = await this.getBills(orgId);

    const today = new Date().toISOString().split("T")[0];
    const todayOrders = orders.filter((o) => String(o.orderDate) === today);
    const totalRevenue = orders.reduce((s, o) => s + Number(o.netAmount), 0);
    const byCategory: Record<string, number> = {};
    for (const order of orders) {
      for (const line of order.lines || []) {
        const cat = line.item?.category || "other";
        byCategory[cat] = (byCategory[cat] || 0) + line.quantity;
      }
    }

    const byDay: Record<string, { orders: number; revenue: number }> = {};
    for (const o of orders) {
      const d = String(o.orderDate);
      if (!byDay[d]) byDay[d] = { orders: 0, revenue: 0 };
      byDay[d].orders += 1;
      byDay[d].revenue += Number(o.netAmount);
    }

    const employeeWise = orders.reduce((acc: Record<string, { name: string; meals: number; spent: number }>, o) => {
      const key = String(o.employeeId);
      const name = o.employee?.user ? `${o.employee.user.firstName} ${o.employee.user.lastName}` : `Employee ${o.employeeId}`;
      if (!acc[key]) acc[key] = { name, meals: 0, spent: 0 };
      acc[key].meals += 1;
      acc[key].spent += Number(o.netAmount);
      return acc;
    }, {});

    return {
      totalOrders: orders.length,
      todayOrders: todayOrders.length,
      totalRevenue,
      activeMenuItems: items.filter((i) => i.isActive).length,
      publishedMenus: menus.filter((m) => m.status === "published").length,
      pendingBills: bills.filter((b) => b.status === "pending").length,
      byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value })),
      byDay: Object.entries(byDay).map(([date, data]) => ({ date, ...data })).slice(-14),
      employeeWise: Object.values(employeeWise),
    };
  },
};
