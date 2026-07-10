import type { Express } from "express";
import { wsManager } from "../websocket-manager";

export function registerHealthController(app: Express) {
  app.get("/api/ping", (_req, res) => {
    res.json({ message: "pong" });
  });

  app.get("/api/ws/stats", (_req, res) => {
    res.json(wsManager.getStats());
  });
}
