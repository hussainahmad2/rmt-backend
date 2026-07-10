import type { Request, Response, NextFunction } from "express";
import { logAuditEvent } from "./audit";

const TABLE_PATH_MAP: Record<string, string> = {
  "/api/employees": "employees",
  "/api/tasks": "tasks",
  "/api/departments": "departments",
  "/api/invoices": "invoices",
  "/api/leave-requests": "leave_requests",
  "/api/users": "users",
  "/api/organizations": "organizations",
  "/api/permissions": "permissions",
};

function extractTableName(path: string): string | null {
  for (const [prefix, table] of Object.entries(TABLE_PATH_MAP)) {
    if (path.startsWith(prefix)) return table;
  }
  if (path.includes("/departments")) return "departments";
  if (path.includes("/employees")) return "employees";
  return null;
}

function extractRecordId(req: Request): number {
  const paramId = req.params.id || req.params.orgId;
  if (paramId) {
    const parsed = parseInt(String(paramId), 10);
    if (!isNaN(parsed)) return parsed;
  }
  if (req.body?.id) {
    const parsed = parseInt(String(req.body.id), 10);
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
}

function mapMethodToAction(method: string): "CREATE" | "UPDATE" | "DELETE" | null {
  if (method === "POST") return "CREATE";
  if (method === "PUT" || method === "PATCH") return "UPDATE";
  if (method === "DELETE") return "DELETE";
  return null;
}

export function activityLogger() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.on("finish", () => {
      void (async () => {
        try {
          if (!req.isAuthenticated?.() || !req.user) return;
          if (res.statusCode >= 400) return;

          const action = mapMethodToAction(req.method);
          if (!action) return;

          const tableName = extractTableName(req.path);
          if (!tableName) return;

          const user = req.user as { id: string };
          await logAuditEvent({
            tableName,
            recordId: extractRecordId(req),
            action,
            userId: user.id,
            ipAddress: req.ip,
            userAgent: req.get("User-Agent") || "",
            newValue: req.body && Object.keys(req.body).length > 0 ? req.body : { path: req.path, method: req.method },
          });
        } catch (error) {
          console.error("Activity logging failed:", error);
        }
      })();
    });

    next();
  };
}
