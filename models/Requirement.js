const { default: mongoose } = require("mongoose");

const requirementSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["technical", "non-technical"],
      default: "technical",
    },
    details: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt dates!
  },
);

module.exports = mongoose.model("Requirement", requirementSchema);
