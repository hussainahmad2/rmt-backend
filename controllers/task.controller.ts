import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerTaskController(app: Express) {
  app.get(api.tasks.list.path, async (req, res) => {
    const filters = {
      assigneeId: req.query.assigneeId ? Number(req.query.assigneeId) : undefined,
      status: req.query.status as string,
      priority: req.query.priority as string,
    };
    const tasks = await storage.getTasks(Number(req.params.orgId), filters);
    res.json(tasks);
  });

  app.post(api.tasks.create.path, async (req, res) => {
    try {
      const user = req.user as { claims: { sub: string } } | undefined;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const employee = await storage.getEmployeeByUserId(user.claims.sub);
      if (!employee) return res.status(403).json({ message: "User is not an employee" });

      const input = api.tasks.create.input.parse(req.body);
      const task = await storage.createTask({
        ...input,
        orgId: Number(req.params.orgId),
        createdById: employee.id,
      });
      res.status(201).json(task);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch(api.tasks.update.path, async (req, res) => {
    try {
      const input = api.tasks.update.input.parse(req.body);
      const task = await storage.updateTask(Number(req.params.id), input);
      if (!task) return res.status(404).json({ message: "Task not found" });
      res.json(task);
    } catch {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.delete(api.tasks.delete.path, async (req, res) => {
    await storage.deleteTask(Number(req.params.id));
    res.status(204).send();
  });
}
