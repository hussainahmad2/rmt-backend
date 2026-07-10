import type { Express } from "express";
import { storage } from "../storage";
import { isAuthenticated } from "../integrations/auth/auth";
import { requireRole } from "../middleware/rbac";

export function registerSuperadminController(app: Express) {
  const superadminOnly = requireRole(["superadmin"]);

  app.get("/api/superadmin/overview", isAuthenticated, superadminOnly, async (_req, res) => {
    try {
      const orgs = await storage.getAllOrganizations();
      const activeOrg = orgs[0];
      const orgId = activeOrg?.id;

      const [employees, departments, tasks, auditLogs, allUsers, allPermissions] = await Promise.all([
        orgId ? storage.getEmployees(orgId) : Promise.resolve([]),
        orgId ? storage.getDepartments(orgId) : Promise.resolve([]),
        orgId ? storage.getTasks(orgId) : Promise.resolve([]),
        storage.getAuditLogs(),
        storage.getAllUsers(),
        storage.getAllPermissions(),
      ]);

      const employeesByRole: Record<string, number> = {};
      const employeesByDepartment: Record<string, number> = {};

      for (const emp of employees) {
        const role = emp.role || "Unknown";
        employeesByRole[role] = (employeesByRole[role] || 0) + 1;

        const deptName = (emp as any).department?.name || "Unassigned";
        employeesByDepartment[deptName] = (employeesByDepartment[deptName] || 0) + 1;
      }

      const activityByTable: Record<string, number> = {};
      const activityByUser: Record<string, number> = {};
      const recentActivity = auditLogs.slice(0, 20);

      for (const log of auditLogs) {
        activityByTable[log.tableName] = (activityByTable[log.tableName] || 0) + 1;
        if (log.userId) {
          activityByUser[log.userId] = (activityByUser[log.userId] || 0) + 1;
        }
      }

      const tasksByStatus: Record<string, number> = {};
      for (const task of tasks) {
        const status = task.status || "unknown";
        tasksByStatus[status] = (tasksByStatus[status] || 0) + 1;
      }

      res.json({
        organization: activeOrg || null,
        totals: {
          users: allUsers.length,
          employees: employees.length,
          departments: departments.length,
          tasks: tasks.length,
          permissions: allPermissions.length,
          auditLogs: auditLogs.length,
        },
        employeesByRole,
        employeesByDepartment,
        tasksByStatus,
        activityByTable,
        activityByUser,
        recentActivity,
        departments: departments.map((dept) => ({
          ...dept,
          employeeCount: employees.filter((e) => e.departmentId === dept.id).length,
          employees: employees
            .filter((e) => e.departmentId === dept.id)
            .map((e) => ({
              id: e.id,
              role: e.role,
              designation: e.designation,
              isActive: e.isActive,
              user: (e as any).user,
            })),
        })),
      });
    } catch (error) {
      console.error("Superadmin overview error:", error);
      res.status(500).json({ message: "Failed to load superadmin overview" });
    }
  });
}
