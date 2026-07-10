import type { Express, Request, Response, NextFunction } from "express";
import { lunchStorage } from "../services/lunch.service";
import { isAuthenticated } from "../integrations/auth/auth";
import { storage } from "../storage";

async function getOrgId(req: Request): Promise<number | null> {
  const orgs = await storage.getAllOrganizations();
  return orgs[0]?.id ?? null;
}

async function requireLunchAccess(req: Request, res: Response, next: NextFunction) {
  const user = req.user as { id: string; role: string } | undefined;
  if (!user) return res.status(401).json({ message: "Unauthorized" });

  const adminRoles = ["Admin Manager", "CEO", "superadmin"];
  if (adminRoles.includes(user.role)) return next();

  const employee = await storage.getEmployeeByUserId(user.id);
  if (employee?.role === "Lunch Manager") return next();

  const orgId = await getOrgId(req);
  if (orgId) {
    const managers = await lunchStorage.getManagers(orgId);
    if (managers.some((m) => m.employeeId === employee?.id && m.isActive)) return next();
  }

  return res.status(403).json({ message: "Lunch management access required" });
}

export function registerLunchController(app: Express) {
  const guard = [isAuthenticated, requireLunchAccess];

  app.get("/api/organizations/:orgId/lunch/settings", ...guard, async (req, res) => {
    const settings = await lunchStorage.getSettings(Number(req.params.orgId));
    res.json(settings);
  });

  app.put("/api/organizations/:orgId/lunch/settings", ...guard, async (req, res) => {
    const settings = await lunchStorage.updateSettings(Number(req.params.orgId), req.body);
    res.json(settings);
  });

  app.get("/api/organizations/:orgId/lunch/managers", ...guard, async (req, res) => {
    res.json(await lunchStorage.getManagers(Number(req.params.orgId)));
  });

  app.post("/api/organizations/:orgId/lunch/managers", ...guard, async (req, res) => {
    const { employeeId } = req.body;
    if (!employeeId) return res.status(400).json({ message: "employeeId required" });
    const manager = await lunchStorage.addManager(Number(req.params.orgId), Number(employeeId));
    res.status(201).json(manager);
  });

  app.delete("/api/lunch/managers/:id", ...guard, async (req, res) => {
    await lunchStorage.removeManager(Number(req.params.id));
    res.sendStatus(204);
  });

  app.get("/api/organizations/:orgId/lunch/menu-items", ...guard, async (req, res) => {
    res.json(await lunchStorage.getMenuItems(Number(req.params.orgId)));
  });

  app.post("/api/organizations/:orgId/lunch/menu-items", ...guard, async (req, res) => {
    const item = await lunchStorage.createMenuItem(Number(req.params.orgId), req.body);
    res.status(201).json(item);
  });

  app.patch("/api/lunch/menu-items/:id", ...guard, async (req, res) => {
    const item = await lunchStorage.updateMenuItem(Number(req.params.id), req.body);
    res.json(item);
  });

  app.get("/api/organizations/:orgId/lunch/menus", ...guard, async (req, res) => {
    res.json(await lunchStorage.getMenus(Number(req.params.orgId)));
  });

  app.get("/api/organizations/:orgId/lunch/menus/date/:date", ...guard, async (req, res) => {
    const menu = await lunchStorage.getMenuByDate(Number(req.params.orgId), req.params.date);
    res.json(menu);
  });

  app.post("/api/organizations/:orgId/lunch/menus", ...guard, async (req, res) => {
    const menu = await lunchStorage.createMenu(Number(req.params.orgId), req.body);
    res.status(201).json(menu);
  });

  app.post("/api/lunch/menus/:id/publish", ...guard, async (req, res) => {
    const menu = await lunchStorage.publishMenu(Number(req.params.id));
    res.json(menu);
  });

  app.get("/api/organizations/:orgId/lunch/orders", ...guard, async (req, res) => {
    const filters: { date?: string; employeeId?: number; status?: string } = {};
    if (req.query.date) filters.date = String(req.query.date);
    if (req.query.employeeId) filters.employeeId = Number(req.query.employeeId);
    if (req.query.status) filters.status = String(req.query.status);
    res.json(await lunchStorage.getOrders(Number(req.params.orgId), filters));
  });

  app.post("/api/organizations/:orgId/lunch/orders", isAuthenticated, async (req, res) => {
    const order = await lunchStorage.createOrder(Number(req.params.orgId), req.body);
    res.status(201).json(order);
  });

  app.patch("/api/lunch/orders/:id/status", ...guard, async (req, res) => {
    const order = await lunchStorage.updateOrderStatus(Number(req.params.id), req.body.status);
    res.json(order);
  });

  app.get("/api/organizations/:orgId/lunch/bills", ...guard, async (req, res) => {
    res.json(await lunchStorage.getBills(
      Number(req.params.orgId),
      req.query.periodStart as string,
      req.query.periodEnd as string,
    ));
  });

  app.post("/api/organizations/:orgId/lunch/bills/generate", ...guard, async (req, res) => {
    const { periodStart, periodEnd } = req.body;
    const bills = await lunchStorage.generateBills(Number(req.params.orgId), periodStart, periodEnd);
    res.status(201).json(bills);
  });

  app.get("/api/organizations/:orgId/lunch/stats", ...guard, async (req, res) => {
    res.json(await lunchStorage.getStats(Number(req.params.orgId)));
  });
}
