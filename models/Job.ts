import mongoose, { Document, Schema } from "mongoose";

export interface IJob extends Document {
  title: string;
  department: string;
  type: string;
  location: string;
  description: string;
  postedBy: mongoose.Types.ObjectId;
  status: "Active" | "Closed" | "Draft";
  createdAt?: Date;
  updatedAt?: Date;
}

const jobSchema = new Schema<IJob>(
  {
    title: { type: String, required: true },
    department: { type: String, required: true },
    type: { type: String, required: true },
    location: { type: String, required: true },
    description: { type: String, required: true },
    postedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["Active", "Closed", "Draft"],
      default: "Active",
    },
  },
  { timestamps: true },
);

export default mongoose.model<IJob>("Job", jobSchema);
