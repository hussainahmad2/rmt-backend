import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerAuditLogController(app: Express) {
  app.get(api.auditLogs.list.path, async (_req, res) => {
    const logs = await storage.getAuditLogs();
    res.json(logs);
  });

  app.get(api.auditLogs.get.path, async (req, res) => {
    const log = await storage.getAuditLog(Number(req.params.id));
    if (!log) return res.status(404).json({ message: "Audit log not found" });
    res.json(log);
  });

  app.post(api.auditLogs.create.path, async (req, res) => {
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
