import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerAnalyticsController(app: Express) {
  app.get(api.analytics.dashboard.path, async (req, res) => {
    const stats = await storage.getOrgStats(Number(req.params.orgId));
    res.json(stats);
  });
}
