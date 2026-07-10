import type { Express } from "express";
import type { Server } from "http";
import { setupAuth, registerAuthRoutes } from "./integrations/auth";
import { wsManager } from "./websocket-manager";
import { registerHealthController } from "./controllers/health.controller";
import { registerProfileController } from "./controllers/profile.controller";
import { registerUserController } from "./controllers/user.controller";
import { registerMessagingController } from "./controllers/messaging.controller";
import { registerPermissionController } from "./controllers/permission.controller";
import { registerInvoiceController } from "./controllers/invoice.controller";
import { registerLeaveRequestController } from "./controllers/leave-request.controller";
import { registerAuditLogController } from "./controllers/audit-log.controller";
import { registerOrganizationController } from "./controllers/organization.controller";
import { registerDepartmentController } from "./controllers/department.controller";
import { registerEmployeeController } from "./controllers/employee.controller";
import { registerTaskController } from "./controllers/task.controller";
import { registerAnalyticsController } from "./controllers/analytics.controller";
import { registerSuperadminController } from "./controllers/superadmin.controller";
import { registerLunchController } from "./controllers/lunch.controller";
import { activityLogger } from "./middleware/activity-logger";

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  console.log("Setting up auth...");
  await setupAuth(app);
  console.log("Auth setup complete");
  registerAuthRoutes(app);
  app.use("/api", activityLogger());

  console.log("Setting up WebSocket server...");
  wsManager.attachToServer(httpServer);
  console.log("WebSocket server setup complete");

  registerProfileController(app);
  registerHealthController(app);
  registerUserController(app);
  registerMessagingController(app);
  registerPermissionController(app);
  registerInvoiceController(app);
  registerLeaveRequestController(app);
  registerAuditLogController(app);
  registerOrganizationController(app);
  registerDepartmentController(app);
  registerEmployeeController(app);
  registerTaskController(app);
  registerAnalyticsController(app);
  registerSuperadminController(app);
  registerLunchController(app);

  return httpServer;
}
