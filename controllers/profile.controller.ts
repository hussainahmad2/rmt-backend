import type { Express } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { storage } from "../storage";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const uploadDir = path.join(__dirname, "..", "uploads", "profile_photos");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export function registerProfileController(app: Express) {
  app.post("/api/user/profile-photo", upload.single("photo"), async (req, res) => {
    if (!req.isAuthenticated() || !req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const fileUrl = `/uploads/profile_photos/${req.file.filename}`;

    try {
      await storage.updateUser((req.user as { id: string }).id, { profileImageUrl: fileUrl });
      res.json({ message: "Profile photo updated", imageUrl: fileUrl });
    } catch (error) {
      console.error("Profile upload error:", error);
      res.status(500).json({ message: "Failed to update profile photo" });
    }
  });
}
