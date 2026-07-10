import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerLeaveRequestController(app: Express) {
  app.get(api.leaveRequests.list.path, async (req, res) => {
    const leaveRequests = await storage.getLeaveRequests(Number(req.params.employeeId));
    res.json(leaveRequests);
  });

  app.get(api.leaveRequests.get.path, async (req, res) => {
    const leaveRequest = await storage.getLeaveRequest(Number(req.params.id));
    if (!leaveRequest) return res.status(404).json({ message: "Leave request not found" });
    res.json(leaveRequest);
  });

  app.post(api.leaveRequests.create.path, async (req, res) => {
    try {
      const input = api.leaveRequests.create.input.parse(req.body);
      const leaveRequest = await storage.createLeaveRequest({
        ...input,
        employeeId: Number(req.params.employeeId),
      });
      res.status(201).json(leaveRequest);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch(api.leaveRequests.update.path, async (req, res) => {
    try {
      const input = api.leaveRequests.update.input.parse(req.body);
      const leaveRequest = await storage.updateLeaveRequest(Number(req.params.id), input);
      if (!leaveRequest) return res.status(404).json({ message: "Leave request not found" });
      res.json(leaveRequest);
    } catch {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.post(api.leaveRequests.approve.path, async (req, res) => {
    try {
      const user = req.user as { claims: { sub: string } } | undefined;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const employee = await storage.getEmployeeByUserId(user.claims.sub);
      if (!employee) return res.status(403).json({ message: "User is not an employee" });

      const leaveRequest = await storage.getLeaveRequest(Number(req.params.id));
      if (!leaveRequest) return res.status(404).json({ message: "Leave request not found" });

      let updatedRequest;
      if (employee.role === "HR Manager" || (employee.role && employee.role.includes("HR"))) {
        updatedRequest = await storage.approveByHR(Number(req.params.id), employee.id, req.body.notes);
      } else if (
        employee.role === "Admin Manager" ||
        employee.id === leaveRequest.employee.managerId ||
        (employee.role && employee.role.includes("Manager"))
      ) {
        updatedRequest = await storage.approveByManager(Number(req.params.id), employee.id, req.body.notes);
      } else {
        return res.status(403).json({ message: "Insufficient permissions to approve this leave request" });
      }

      res.json(updatedRequest);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Approval failed" });
    }
  });

  app.post(api.leaveRequests.reject.path, async (req, res) => {
    try {
      const input = api.leaveRequests.reject.input.parse(req.body);
      const user = req.user as { claims: { sub: string } } | undefined;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const employee = await storage.getEmployeeByUserId(user.claims.sub);
      if (!employee) return res.status(403).json({ message: "User is not an employee" });

      const leaveRequest = await storage.getLeaveRequest(Number(req.params.id));
      if (!leaveRequest) return res.status(404).json({ message: "Leave request not found" });

      let updatedRequest;
      if (employee.role === "HR Manager" || (employee.role && employee.role.includes("HR"))) {
        updatedRequest = await storage.rejectByHR(Number(req.params.id), employee.id, input?.rejectionReason);
      } else if (
        employee.role === "Admin Manager" ||
        employee.id === leaveRequest.employee.managerId ||
        (employee.role && employee.role.includes("Manager"))
      ) {
        updatedRequest = await storage.rejectByManager(Number(req.params.id), employee.id, input?.rejectionReason);
      } else {
        return res.status(403).json({ message: "Insufficient permissions to reject this leave request" });
      }

      res.json(updatedRequest);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Rejection failed" });
    }
  });
}
