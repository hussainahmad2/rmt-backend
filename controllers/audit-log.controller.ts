import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";
import { isAuthenticated } from "../integrations/auth/auth";
import { requireRole } from "../middleware/rbac";

export function registerAuditLogController(app: Express) {
  const auditAccess = requireRole(["CEO", "superadmin"]);

  app.get(api.auditLogs.list.path, isAuthenticated, auditAccess, async (req, res) => {
    const filters: { userId?: string; tableName?: string; startDate?: Date; endDate?: Date } = {};

    if (req.query.userId) filters.userId = String(req.query.userId);
    if (req.query.tableName) filters.tableName = String(req.query.tableName);
    if (req.query.startDate) filters.startDate = new Date(String(req.query.startDate));
    if (req.query.endDate) filters.endDate = new Date(String(req.query.endDate));

    const logs = await storage.getAuditLogs(filters);
    res.json(logs);
  });

  app.get(api.auditLogs.get.path, isAuthenticated, auditAccess, async (req, res) => {
    const log = await storage.getAuditLog(Number(req.params.id));
    if (!log) return res.status(404).json({ message: "Audit log not found" });
    res.json(log);
  });

  app.post(api.auditLogs.create.path, isAuthenticated, auditAccess, async (req, res) => {
    try {
      const input = api.auditLogs.create.input.parse(req.body);
      const log = await storage.createAuditLog(input);
      res.status(201).json(log);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid input" });
    }
  });
}
