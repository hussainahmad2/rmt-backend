import type { Express } from "express";
import { api } from "@shared/routes";
import { storage } from "../storage";

export function registerInvoiceController(app: Express) {
  app.get(api.invoices.list.path, async (req, res) => {
    const invoices = await storage.getInvoices(Number(req.params.orgId));
    res.json(invoices);
  });

  app.get(api.invoices.get.path, async (req, res) => {
    const invoice = await storage.getInvoice(Number(req.params.id));
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    res.json(invoice);
  });

  app.post(api.invoices.create.path, async (req, res) => {
    try {
      const user = req.user as { claims: { sub: string } } | undefined;
      if (!user) return res.status(401).json({ message: "Unauthorized" });

      const employee = await storage.getEmployeeByUserId(user.claims.sub);
      if (!employee) return res.status(403).json({ message: "User is not an employee" });

      const input = api.invoices.create.input.parse(req.body);
      const invoice = await storage.createInvoice({
        ...input,
        orgId: Number(req.params.orgId),
        createdById: employee.id,
      });
      res.status(201).json(invoice);
    } catch (err) {
      console.error(err);
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.patch(api.invoices.update.path, async (req, res) => {
    try {
      const input = api.invoices.update.input.parse(req.body);
      const invoice = await storage.updateInvoice(Number(req.params.id), input);
      if (!invoice) return res.status(404).json({ message: "Invoice not found" });
      res.json(invoice);
    } catch {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.delete(api.invoices.delete.path, async (req, res) => {
    await storage.deleteInvoice(Number(req.params.id));
    res.status(204).send();
  });
}
