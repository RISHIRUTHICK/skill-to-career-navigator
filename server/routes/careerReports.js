const express = require("express");
const Assessment = require("../models/Assessment");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

function invalid() {
  throw new Error("Invalid career report data.");
}

function text(value, max = 160) {
  if (typeof value !== "string" || !value.trim() || value.length > max) invalid();
  return value.trim();
}

function list(value, convert, max = 30) {
  if (!Array.isArray(value) || value.length > max) invalid();
  return value.map(convert);
}

function strings(value) {
  return [...new Set(list(value, (item) => text(item)))];
}

function score(value, nullable = false) {
  if (nullable && value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > 100) invalid();
  return value;
}

function roadmap(value) {
  const tasks = list(value, (task) => ({
    title: text(task?.title),
    description: text(task?.description, 800),
  }));
  // Generate stable task numbers from the submitted order.
  return tasks.map((task, i) => ({ step: i + 1, ...task }));
}

function normalizeReport(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  const completedAt = text(value.completedAt, 40);
  const timestamp = Date.parse(completedAt);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== completedAt || timestamp > Date.now() + 300000) invalid();

  const recommendations = list(value.recommendations, (career) => ({
    id: text(career?.id),
    title: text(career?.title),
    description: text(career?.description, 800),
    skillMatch: score(career?.skillMatch),
    preferredCareer: career?.preferredCareer === true,
    matchedSkills: strings(career?.matchedSkills),
    missingSkills: strings(career?.missingSkills),
    roadmap: roadmap(career?.roadmap),
    projects: strings(career?.projects),
  }), 3);

  const best = recommendations[0];
  // Use the first recommendation for the displayed summary, avoiding contradictions.
  return {
    education: text(value.education),
    technicalSkills: strings(value.technicalSkills),
    experience: text(value.experience),
    problemSolving: text(value.problemSolving),
    careerInterest: text(value.careerInterest),
    recommendedCareer: best?.title ?? "Career Exploration",
    matchedSkills: best?.matchedSkills ?? [],
    missingSkills: best?.missingSkills ?? [],
    skillMatch: best?.skillMatch ?? null,
    roadmap: best?.roadmap ?? roadmap(value.roadmap),
    projects: best?.projects ?? [],
    recommendations,
    completedAt,
  };
}

// Ensure the retry-protection index exists before accepting uploads.
let indexPromise;
function ensureIndexes() {
  if (!indexPromise) {
    indexPromise = Assessment.createIndexes().catch((error) => {
      indexPromise = undefined;
      throw error;
    });
  }
  return indexPromise;
}

router.use(protect);

async function checkOwner(req, res, accountId) {
  if (typeof accountId !== "string" || accountId !== String(req.userId)) {
    res.status(403).json({ success: false, message: "Account mismatch." });
    return false;
  }
  return true;
}

// POST /api/assessments/reports
router.post("/", async (req, res) => {
  try {
    if (!(await checkOwner(req, res, req.body?.accountId))) return;
    let report;
    try {
      report = normalizeReport(req.body?.report);
    } catch {
      return res.status(400).json({ success: false, message: "Invalid career report data." });
    }
    await ensureIndexes();
    const filter = { user: req.userId, reportId: report.completedAt };
    let saved;
    try {
      saved = await Assessment.findOneAndUpdate(filter, {
        $setOnInsert: {
          education: report.education,
          technicalSkills: report.technicalSkills,
          experience: report.experience,
          problemSolving: report.problemSolving,
          careerInterest: report.careerInterest,
          recommendedCareer: report.recommendedCareer,
          report,
        },
      }, { upsert: true, returnDocument: "after", runValidators: true }).lean();
    } catch (error) {
      // Concurrent retries can race on the unique index.
      if (error?.code !== 11000) throw error;
      saved = await Assessment.findOne(filter).lean();
      if (!saved) throw error;
    }
    return res.status(200).json({ success: true, assessmentId: saved._id, assessment: saved.report });
  } catch (error) {
    console.error("Career report save failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to save career report." });
  }
});

// POST /api/assessments/reports/guidance/demo
// Authentication and account verification stay on the server.
const demoGuidance = require("./careerGuidance").createDemoHandler();
router.post("/guidance/demo", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (!(await checkOwner(req, res, req.body?.accountId))) return;
    return await demoGuidance(req, res);
  } catch {
    return res.status(500).json({ success: false, message: "Unable to verify the AI demo request." });
  }
});

// GET /api/assessments/reports/latest?accountId=...
router.get("/latest", async (req, res) => {
  try {
    if (!(await checkOwner(req, res, req.query.accountId))) return;
    const saved = await Assessment.findOne({
      user: req.userId,
      reportId: { $type: "string" },
    }).sort({ reportId: -1 }).lean();
    if (!saved) return res.status(404).json({ success: false, message: "No career report found." });
    return res.json({ success: true, assessmentId: saved._id, assessment: saved.report });
  } catch (error) {
    console.error("Career report load failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load career report." });
  }
});

// GET /api/assessments/reports/history?accountId=...&before=...
// Return a bounded page of reports belonging to the authenticated user.
router.get("/history", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (!(await checkOwner(req, res, req.query.accountId))) return;
    const before = req.query.before;
    const reportId = { $type: "string" };
    if (before !== undefined) {
      if (typeof before !== "string" || !Number.isFinite(Date.parse(before)) ||
          new Date(before).toISOString() !== before) {
        return res.status(400).json({ success: false, message: "Invalid history cursor." });
      }
      reportId.$lt = before;
    }
    const pageSize = 10;
    const docs = await Assessment.find({ user: req.userId, reportId })
      .select("reportId report completedSteps -_id")
      .sort({ reportId: -1 }).limit(pageSize + 1).lean();
    const page = docs.slice(0, pageSize);
    const reports = page.map((saved) => {
      const allowed = validSteps(saved);
      const completed = [...new Set(saved.completedSteps || [])]
        .filter((step) => allowed.has(step));
      return { reportId: saved.reportId, report: saved.report, completedSteps: completed };
    });
    return res.json({ success: true, reports,
      nextCursor: docs.length > pageSize ? page[page.length - 1].reportId : null });
  } catch (error) {
    console.error("Career report history failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load assessment history." });
  }
});

// Progress is stored on the existing report, not in the legacy roadmap collection.
function progressFilter(req) {
  const id = req.params.reportId;
  const timestamp = Date.parse(id);
  if (typeof id !== "string" || !Number.isFinite(timestamp) ||
      new Date(timestamp).toISOString() !== id) return null;
  return { user: req.userId, reportId: id };
}

function validSteps(saved) {
  return new Set((saved.report?.roadmap || []).map((task) => task.step));
}

function sendProgress(res, saved) {
  const allowed = validSteps(saved);
  const completedSteps = [...new Set(saved.completedSteps || [])]
    .filter((step) => allowed.has(step)).sort((a, b) => a - b);
  return res.json({ success: true, reportId: saved.reportId, completedSteps });
}

// GET /api/assessments/reports/:reportId/progress?accountId=...
router.get("/:reportId/progress", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (!(await checkOwner(req, res, req.query.accountId))) return;
    const filter = progressFilter(req);
    if (!filter) return res.status(400).json({ success: false, message: "Invalid report ID." });
    const saved = await Assessment.findOne(filter).lean();
    if (!saved) return res.status(404).json({ success: false, message: "Save your career report first." });
    return sendProgress(res, saved);
  } catch (error) {
    console.error("Career progress load failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load learning progress." });
  }
});

// PUT /api/assessments/reports/:reportId/progress
// Apply one explicit, idempotent operation instead of replacing a stale list.
router.put("/:reportId/progress", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (!(await checkOwner(req, res, req.body?.accountId))) return;
    const filter = progressFilter(req);
    if (!filter) return res.status(400).json({ success: false, message: "Invalid report ID." });
    const saved = await Assessment.findOne(filter).lean();
    if (!saved) return res.status(404).json({ success: false, message: "Save your career report first." });
    const { action, step } = req.body;
    let update;
    if (action === "reset") {
      update = { $set: { completedSteps: [] } };
    } else if ((action === "complete" || action === "uncomplete") &&
        Number.isInteger(step) && validSteps(saved).has(step)) {
      update = action === "complete"
        ? { $addToSet: { completedSteps: step } }
        : { $pull: { completedSteps: step } };
    } else {
      return res.status(400).json({ success: false, message: "Invalid progress operation." });
    }
    const updated = await Assessment.findOneAndUpdate(filter, update, {
      returnDocument: "after", runValidators: true,
    }).lean();
    if (!updated) return res.status(404).json({ success: false, message: "Career report not found." });
    return sendProgress(res, updated);
  } catch (error) {
    console.error("Career progress update failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to save learning progress." });
  }
});

module.exports = router;
