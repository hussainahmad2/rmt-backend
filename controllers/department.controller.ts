import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerDepartmentController(app: Express) {
  app.get(api.departments.list.path, async (req, res) => {
    const depts = await storage.getDepartments(Number(req.params.orgId));
    res.json(depts);
  });

  app.post(api.departments.create.path, async (req, res) => {
    try {
      const input = api.departments.create.input.parse(req.body);
      const dept = await storage.createDepartment(Number(req.params.orgId), input.name);
      res.status(201).json(dept);
    } catch {
      res.status(400).json({ message: "Invalid input" });
    }
  });
}
