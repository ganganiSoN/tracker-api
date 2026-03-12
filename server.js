require("dotenv").config(); // Loads our secret .env variables
const express = require("express");
const cors = require("cors");
const bcryptjs = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Requirement = require("./models/Requirement");
const User = require("./models/User");
const protect = require("./middleware/auth");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const analyzeRisk = require("./middleware/analyzeRisk");

const app = express();
const PORT = process.env.PORT || 5000;

// --- MIDDLEWARE ---
// Allow requests from our Vite React app (which runs on port 5173)
app.use(
  cors({
    origin: "*", // Temporarily allow all origins for deployment testing
  }),
);

// Tell Express to parse incoming requests as JSON
app.use(express.json());

// Fix for Node.js DNS issue with MongoDB SRV on some local networks
require("dns").setServers(["8.8.8.8", "8.8.4.4"]);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("🔥 MongoDB Atlas Connected Successfully"))
  .catch((err) => console.log("❌ Database Connection Failed:", err));

// --- ROUTES ---
// 1. GET Request: Send all requirements to the frontend
app.get("/api/requirements", protect, async (req, res) => {
  try {
    // .find() grabs everything in the collection for the logged in user
    const requirments = await Requirement.find({ user: req.user }).sort({
      createdAt: -1,
    });
    res.status(200).json(requirments);
  } catch (error) {
    res.status(500).json({ message: "Error fetching data", error });
  }
});

// 2. POST Request: Receive a new requirement from the frontend
app.post("/api/requirements", protect, analyzeRisk, async (req, res) => {
  try {
    const { title, type, details } = req.body;

    // Extract the data attached by our new middleware!
    const { riskScore, riskLevel } = req.riskData;

    // --- 1. PROMPT ENGINEERING ---
    // We constrain the agent to act as an architect and return ONLY valid syntax
    const prompt = `
      You are an expert software architect. 
      Analyze the following system requirement and generate a logical flow architecture using Mermaid.js syntax.
      
      Requirement Title: ${title}
      Requirement Details: ${details}
      
      Rules:
      1. Use 'graph TD' for a top-down flowchart.
      2. Map out the logical steps, database interactions, or API flows implied by the details.
      3. Respond ONLY with the raw Mermaid.js code. Do NOT wrap it in markdown blockticks (like \`\`\`mermaid).
    `;

    // --- 2. CALL THE AI AGENT ---
    // We use the flash model for blazing fast text-to-text generation
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);

    // Clean up the response just in case the AI sneaks in extra whitespace
    const architectureFlow = result.response.text().trim();

    // Create a new document using our Mongoose model
    const newRequirement = await Requirement.create({
      title,
      type,
      details,
      riskScore,
      riskLevel,
      architectureFlow,
      user: req.user,
    });

    console.log("Saved to database:", newRequirement.title);
    res.status(201).json(newRequirement);
  } catch (error) {
    res.status(400).json({ message: "Failed to save requirement", error });
  }
});

app.put("/api/requirements/:id", protect, analyzeRisk, async (req, res) => {
  try {
    const { title, type, details } = req.body;

    // 1. Grab the fresh AI data from the middleware
    const riskScore = req.riskData?.riskScore || 0;
    const riskLevel = req.riskData?.riskLevel || "Safe";

    // 2. Re-run the Architecture AI prompt with the edited details
    const prompt = `
      You are an expert software architect. 
      Analyze the following system requirement and generate a logical flow architecture using Mermaid.js syntax.
      
      Requirement Title: ${title}
      Requirement Details: ${details}
      
      Rules:
      1. Use 'graph TD' for a top-down flowchart.
      2. Map out the logical steps, database interactions, or API flows implied by the details.
      3. Respond ONLY with the raw Mermaid.js code. Do NOT wrap it in markdown blockticks (like \`\`\`mermaid).
    `;

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);
    let architectureFlow = result.response.text().trim();
    architectureFlow = architectureFlow
      .replace(/```mermaid/gi, "")
      .replace(/```/g, "")
      .trim();

    // 3. Update the document in MongoDB (ensuring the user owns it)
    const updatedRequirement = await Requirement.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user,
      },
      {
        title,
        type,
        details,
        architectureFlow,
        riskScore,
        riskLevel,
      },
      { new: true },
    );

    if (!updatedRequirement) {
      return res
        .status(404)
        .json({ message: "Requirement not found or unauthorized" });
    }

    res.status(200).json(updatedRequirement);
  } catch (error) {
    console.error("Update Failed:", error);
    res.status(500).json({ message: "Server error during update" });
  }
});

app.delete("/api/requirements/:id", protect, async (req, res) => {
  try {
    console.log("::: deletedRequirement", req.params.id);
    const deletedRequirement = await Requirement.findOneAndDelete({
      _id: req.params.id,
      user: req.user, // The bouncer (auth middleware) provides this!
    });

    console.log("::: deletedRequirement", deletedRequirement);

    // If it doesn't exist or doesn't belong to them, reject it
    if (!deletedRequirement) {
      return res
        .status(404)
        .json({ message: "Requirement not found or unauthorized" });
    }

    res.status(200).json({ message: "Architecture deleted successfully" });
  } catch (error) {
    console.error("Delete Failed:", error);
    res.status(500).json({ message: "Server error during deletion" });
  }
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log("::: existingUser", email, password);
    // 1. Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    // 2. Hash the password
    const salt = await bcryptjs.genSalt(10);
    const hashPassword = await bcryptjs.hash(password, salt);

    // 3. Save the new user
    const newUser = await User.create({
      email,
      password: hashPassword,
    });

    res.status(201).json({ message: "User created successfully!" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
});

// Login an existing user
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log("email, password", email, password);

    // 1. Find the user by email
    const user = await User.findOne({ email });

    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    // 2. Check if password matches the hashed password in DB
    const isMatch = await bcryptjs.compare(password, user.password);

    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    // 3. Generate the JWT (The VIP Wristband)
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.status(200).json({ token, email: user.email });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
});

// --- SERVER START ---
app.listen(PORT, () => {
  console.log(`Server is locked and loaded on http://localhost:${PORT}`);
});
