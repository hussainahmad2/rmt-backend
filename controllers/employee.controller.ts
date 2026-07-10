import type { Express } from "express";
import { z } from "zod";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerEmployeeController(app: Express) {
  app.get(api.employees.list.path, async (req, res) => {
    const emps = await storage.getEmployees(Number(req.params.orgId));
    res.json(emps);
  });

  app.get(api.employees.get.path, async (req, res) => {
    const emp = await storage.getEmployee(Number(req.params.id));
    if (!emp) return res.status(404).json({ message: "Employee not found" });
    res.json(emp);
  });

  app.post(api.employees.create.path, async (req, res) => {
    try {
      const userData = {
        username: req.body.username,
        password: req.body.password,
        email: req.body.email,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
      };

      const { username, password, email, firstName, lastName, ...employeeData } = req.body;

      const employeeDataWithDate = {
        ...employeeData,
        joiningDate: employeeData.joiningDate ? new Date(employeeData.joiningDate) : undefined,
      };

      const input = api.employees.create.input.parse(employeeDataWithDate);
      const emp = await storage.createEmployee(
        { ...input, orgId: Number(req.params.orgId) } as Parameters<typeof storage.createEmployee>[0],
        userData,
      );

      res.status(201).json(emp);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid input", errors: err.errors });
      } else {
        res.status(400).json({ message: err instanceof Error ? err.message : "Invalid input" });
      }
    }
  });
}
