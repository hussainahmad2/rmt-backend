import type { Express } from "express";
import { storage } from "../storage";
import { requirePermission, requireRole } from "../middleware/rbac";

export function registerPermissionController(app: Express) {
  app.get("/api/auth/permissions", async (req, res) => {
    if (!req.isAuthenticated() || !req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const permissions = await storage.getUserPermissions((req.user as { id: string }).id);
    res.json(permissions);
  });

  app.get("/api/permissions", requireRole(["CEO", "CTO", "CPO", "superadmin"]), async (_req, res) => {
    const perms = await storage.getAllPermissions();
    res.json(perms);
  });

  app.get("/api/permissions/role/:role", requireRole(["CEO", "CTO", "CPO", "superadmin"]), async (req, res) => {
    const perms = await storage.getRolePermissions(req.params.role);
    res.json(perms);
  });

  app.put("/api/permissions/role/:role", requirePermission("permissions.manage"), async (req, res) => {
    const { permissionIds } = req.body;
    if (!Array.isArray(permissionIds)) {
      return res.status(400).json({ message: "permissionIds must be an array" });
    }

    await storage.updateRolePermissions(req.params.role, permissionIds);
    res.json({ message: "Permissions updated successfully" });
  });
}
