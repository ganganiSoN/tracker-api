// server.ts
import dotenv from "dotenv";

dotenv.config();
import express, { Application } from "express";
import mongoose from "mongoose";
import cors from "cors";

// Import Routers
import userRoutes from "./routes/userRoutes";
import requirementRoutes from "./routes/requirementRoutes";
import jobRoutes from "./routes/jobRoutes";

const app: Application = express();

// Middleware
app.use(express.json());
app.use(cors());

// Mount Routes
app.use("/api/users", userRoutes);
app.use("/api/requirements", requirementRoutes);
app.use("/api/jobs", jobRoutes);

// Database Connection
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI as string;

// Fix for querySrv ECONNREFUSED / ENOTFOUND
import dns from "dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

mongoose
  .connect(MONGO_URI, { family: 4 })
  .then(() => {
    app.listen(PORT, () =>
      console.log(`TypeScript Server running on port ${PORT}`),
    );
  })
  .catch((err) => console.error("MongoDB connection error:", err));
