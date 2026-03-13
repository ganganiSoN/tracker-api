import mongoose, { Schema, Document } from "mongoose";

export interface IRequirement extends Document {
  title: string;
  type: string;
  details: string;
  architectureFlow?: string;
  riskScore?: number;
  riskLevel?: "Safe" | "Warning" | "Critical";
  user: mongoose.Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const requirementSchema = new Schema<IRequirement>(
  {
    title: { type: String, required: true },
    type: { type: String, required: true },
    details: { type: String, required: true },
    architectureFlow: { type: String },
    riskScore: { type: Number, default: 0 },
    riskLevel: {
      type: String,
      enum: ["Safe", "Warning", "Critical"],
      default: "Safe",
    },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export default mongoose.model<IRequirement>("Requirement", requirementSchema);
