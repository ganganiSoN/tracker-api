// routes/requirementRoutes.ts
import express, { Response } from "express";
import mongoose from "mongoose";
import Requirement from "../models/Requirement";
import { protect, AuthRequest } from "../middleware/auth";
import { analyzeRisk } from "../middleware/analyzeRisk";
import { GoogleGenerativeAI } from "@google/generative-ai";

const router = express.Router();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);

// GET /api/requirements
router.get(
  "/",
  protect,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const requirements = await Requirement.find({ user: req.user }).sort({
        createdAt: -1,
      });
      res.status(200).json(requirements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch requirements" });
    }
  },
);

// POST /api/requirements
router.post(
  "/",
  protect,
  analyzeRisk,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { title, type, details } = req.body;
      const riskScore = req.riskData?.riskScore || 0;
      const riskLevel = req.riskData?.riskLevel || "Safe";

      const prompt = `You are an expert software architect. Analyze the following system requirement and generate a logical flow architecture using Mermaid.js syntax. Requirement Title: ${title}. Requirement Details: ${details}. Rules: Use 'graph TD'. Respond ONLY with raw Mermaid.js code. No markdown formatting.`;
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
      const result = await model.generateContent(prompt);

      let architectureFlow = result.response
        .text()
        .replace(/```mermaid/gi, "")
        .replace(/```/g, "")
        .trim();

      const newRequirement = await Requirement.create({
        title,
        type,
        details,
        architectureFlow,
        riskScore,
        riskLevel,
        user: req.user,
      });

      res.status(201).json(newRequirement);
    } catch (error) {
      res.status(500).json({ message: "Failed to save requirement" });
    }
  },
);

// PUT /api/requirements/:id
router.put(
  "/:id",
  protect,
  analyzeRisk,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { title, type, details } = req.body;
      const riskScore = req.riskData?.riskScore || 0;
      const riskLevel = req.riskData?.riskLevel || "Safe";

      const prompt = `You are an expert software architect. Analyze the following system requirement and generate a logical flow architecture using Mermaid.js syntax. Requirement Title: ${title}. Requirement Details: ${details}. Rules: Use 'graph TD'. Respond ONLY with raw Mermaid.js code.`;
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
      const result = await model.generateContent(prompt);

      let architectureFlow = result.response
        .text()
        .replace(/```mermaid/gi, "")
        .replace(/```/g, "")
        .trim();

      const updatedRequirement = await Requirement.findOneAndUpdate(
        {
          _id: req.params.id,
          user: req.user,
        },
        { title, type, details, architectureFlow, riskScore, riskLevel },
        { new: true },
      );

      if (!updatedRequirement) {
        res.status(404).json({ message: "Not found" });
        return;
      }
      res.status(200).json(updatedRequirement);
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  },
);

// DELETE /api/requirements/:id
router.delete(
  "/:id",
  protect,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const deletedRequirement = await Requirement.findOneAndDelete({
        _id: req.params.id,
        user: req.user,
      });
      if (!deletedRequirement) {
        res.status(404).json({ message: "Not found" });
        return;
      }
      res.status(200).json({ message: "Deleted" });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  },
);

export default router;
