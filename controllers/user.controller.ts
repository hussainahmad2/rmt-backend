import type { Express } from "express";
import { storage } from "../storage";
import { isAuthenticated } from "../integrations/auth/auth";
import { requireRole } from "../middleware/rbac";

export function registerUserController(app: Express) {
  app.get("/api/users", isAuthenticated, requireRole(["CEO", "superadmin"]), async (_req, res) => {
    try {
      const allUsers = await storage.getAllUsers();
      res.json({ users: allUsers });
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });
}
