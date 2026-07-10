import type { Express } from "express";
import { z } from "zod";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerOrganizationController(app: Express) {
  app.get(api.organizations.list.path, async (_req, res) => {
    const orgs = await storage.getAllOrganizations();
    res.json(orgs);
  });

  app.post(api.organizations.create.path, async (req, res) => {
    try {
      const input = api.organizations.create.input.parse(req.body);
      const org = await storage.createOrganization(input.name, input.slug);
      res.status(201).json(org);
    } catch (err) {
      if (err instanceof z.ZodError) res.status(400).json({ message: err.message });
      else res.status(500).json({ message: "Internal Server Error" });
    }
  });
}
