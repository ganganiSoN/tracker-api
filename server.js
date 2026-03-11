require("dotenv").config(); // Loads our secret .env variables
const express = require("express");
const cors = require("cors");
const bcryptjs = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Requirement = require("./models/Requirement");
const User = require("./models/User");
const protect = require("./middleware/auth");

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
    // .find() grabs everything in the collection
    const requirments = await Requirement.find().sort({ createdAt: -1 });
    res.status(200).json(requirments);
  } catch (error) {
    res.status(500).json({ message: "Error fetching data", error });
  }
});

// 2. POST Request: Receive a new requirement from the frontend
app.post("/api/requirements", protect, async (req, res) => {
  try {
    const { title, type, details } = req.body;

    // Create a new document using our Mongoose model
    const newRequirement = await Requirement.create({
      title,
      type,
      details,
    });

    console.log("Saved to database:", newRequirement.title);
    res.status(201).json(newRequirement);
  } catch (error) {
    res.status(400).json({ message: "Failed to save requirement", error });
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
