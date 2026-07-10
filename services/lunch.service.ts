import { db } from "../db";
import { eq, and, desc, gte, lte, sql } from "drizzle-orm";
import {
  lunchManagers, lunchMenuItems, lunchMenus, lunchMenuDayItems,
  lunchOrders, lunchOrderLines, lunchBills, lunchSettings,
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
      .where(and(eq(lunchMenus.orgId, orgId), eq(lunchMenus.menuDate, menuDate)));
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
      menuDate: data.menuDate,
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
    if (filters?.date) conditions.push(eq(lunchOrders.orderDate, filters.date));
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
      orderDate: data.orderDate,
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
    if (periodStart) conditions.push(gte(lunchBills.periodStart, periodStart));
    if (periodEnd) conditions.push(lte(lunchBills.periodEnd, periodEnd));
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
      (o) => o.orderDate >= periodStart && o.orderDate <= periodEnd && o.status !== "cancelled"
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
        periodStart,
        periodEnd,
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
    const todayOrders = orders.filter((o) => o.orderDate === today);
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
