import { Response, NextFunction } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { AuthRequest } from "./auth";

// Initialize the AI SDK (Typecast the API key as a string)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);

export const analyzeRisk = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { title, details } = req.body;

    const prompt = `
      You are a strict security and risk assessment AI.
      Analyze this system requirement:
      Title: ${title}
      Details: ${details}
      
      Provide a JSON response with exactly two keys:
      "riskScore": A number from 1 to 100.
      "riskLevel": One of "Safe", "Warning", or "Critical".
    `;

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);

    // Clean up the response just in case it brings back markdown
    let responseText = result.response
      .text()
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const riskData = JSON.parse(responseText);

    // TypeScript now allows this because we defined it in AuthRequest!
    req.riskData = {
      riskScore: riskData.riskScore,
      riskLevel: riskData.riskLevel as "Safe" | "Warning" | "Critical",
    };

    next();
  } catch (error) {
    console.error("Risk Analysis Failed:", error);
    // Fallback so the app doesn't crash, safely defaulting the properties
    req.riskData = { riskScore: 0, riskLevel: "Safe" };
    next();
  }
};
