const mongoose = require("mongoose");

const assessmentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  education: { type: String, required: true, trim: true },
  technicalSkills: { type: [String], default: [] },
  experience: { type: String, required: true, trim: true },
  problemSolving: { type: String, required: true, trim: true },
  careerInterest: { type: String, required: true, trim: true },
  goal: { type: String, default: "", trim: true },
  recommendedCareer: { type: String, default: "", trim: true },
  readinessScore: { type: Number, default: 0, min: 0, max: 100 },
  // New fields. The report is normalized by the new report endpoint.
  reportId: { type: String },
  report: { type: mongoose.Schema.Types.Mixed },
  completedSteps: { type: [Number], default: [] },
}, { timestamps: true });

// Legacy documents have no reportId, so they remain valid.
assessmentSchema.index({ user: 1, reportId: 1 }, {
  unique: true,
  partialFilterExpression: { reportId: { $type: "string" } },
  name: "unique_user_career_report",
});

module.exports = mongoose.models.Assessment ||
  mongoose.model("Assessment", assessmentSchema);
