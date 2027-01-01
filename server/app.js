const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("node:crypto");
const AuthSession = require("./models/AuthSession");
const { origin, browserGuard, setSessionCookie, clearSessionCookie } = require("./middleware/browserSession");

const Assessment = require("./models/Assessment");
const User = require("./models/User");
const RoadmapProgress =
  require("./models/RoadmapProgress");

const protect =
  require("./middleware/authMiddleware");

const app = express();
app.disable("x-powered-by");

// Private API responses should not be stored by browser or intermediary caches.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// ======================================
// SECURITY MIDDLEWARE
// ======================================

// Secure HTTP response headers
app.use(
  helmet()
);

// Allow requests only from the frontend
app.use(
  cors({
    origin,
    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "X-SkillPath-Request",
      "X-SkillPath-Session",
    ],
  })
);

app.use("/api", browserGuard);

// Limit JSON request body size
app.use(
  express.json({
    limit: "100kb",
  })
);

// ======================================
// GLOBAL API RATE LIMIT
// ======================================

const apiLimiter =
  rateLimit({
    windowMs:
      15 * 60 * 1000,

    max: 200,

    standardHeaders: true,
    legacyHeaders: false,

    message: {
      success: false,

      message:
        "Too many requests. Please try again later.",
    },
  });

app.use(
  "/api",
  apiLimiter
);

// All existing mutation routes require a JSON object.
app.use("/api", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    if (!req.is("application/json")) return res.status(415).json({ success: false, message: "Send application/json." });
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: "A JSON object is required." });
    }
  }
  next();
});

// ======================================
// AUTHENTICATION RATE LIMIT
// ======================================

const authLimiter =
  rateLimit({
    windowMs:
      15 * 60 * 1000,

    max: 30,

    standardHeaders: true,
    legacyHeaders: false,

    message: {
      success: false,

      message:
        "Too many authentication attempts. Please try again later.",
    },
  });

// ======================================
// SAFE EMAIL VALIDATION
// ======================================
//
// This intentionally avoids the previous
// polynomial regular expression that CodeQL
// flagged as a potential ReDoS vulnerability.
//

function isValidEmail(value) {
  if (
    typeof value !== "string" ||
    value.length < 5 ||
    value.length > 254
  ) {
    return false;
  }

  // Reject whitespace without using a
  // potentially expensive regular expression.
  for (const character of value) {
    if (
      character.trim() === ""
    ) {
      return false;
    }
  }

  const firstAt =
    value.indexOf("@");

  const lastAt =
    value.lastIndexOf("@");

  // Exactly one @ is required.
  if (
    firstAt <= 0 ||
    firstAt !== lastAt
  ) {
    return false;
  }

  const localPart =
    value.slice(
      0,
      firstAt
    );

  const domainPart =
    value.slice(
      firstAt + 1
    );

  // Standard email length limits.
  if (
    localPart.length === 0 ||
    localPart.length > 64 ||
    domainPart.length < 3 ||
    domainPart.length > 253
  ) {
    return false;
  }

  const lastDot =
    domainPart.lastIndexOf(".");

  // Domain must contain a dot with
  // characters before and after it.
  if (
    lastDot <= 0 ||
    lastDot ===
      domainPart.length - 1
  ) {
    return false;
  }

  // Prevent obviously malformed domains.
  if (
    domainPart.startsWith(".") ||
    domainPart.endsWith(".") ||
    domainPart.includes("..")
  ) {
    return false;
  }

  return true;
}

// ======================================
// HEALTH CHECK
// GET /api/health
// ======================================

app.get(
  "/api/health",

  (req, res) => {
    res
      .status(200)
      .json({
        success: true,

        message:
          "SkillPath API is running",

        database:
          mongoose.connection
            .readyState === 1
            ? "connected"
            : "disconnected",
      });
  }
);

// ======================================
// CREATE JWT TOKEN
// ======================================

async function createToken(user) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing.");
  const userId = user._id.toString();
  const sessionVersion = user.sessionVersion ?? 0;
  const jti = randomUUID();
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 24 * 60 * 60;
  const token = jwt.sign({ userId, sessionVersion, jti, iat, exp }, process.env.JWT_SECRET, {
    algorithm: "HS256", issuer: "skillpath", audience: "skillpath-browser",
  });
  await AuthSession.create({ user: userId, sessionId: jti, version: sessionVersion, expiresAt: new Date(exp * 1000) });
  return { token, sessionMarker: jti };
}

// ======================================
// ======================================
// REGISTER USER
// POST /api/auth/register
// ======================================

app.post(
  "/api/auth/register",

  authLimiter,

  async (req, res) => {
    try {
      const {
        name,
        email,
        password,
      } = req.body;

      if (
        typeof name !==
          "string" ||
        typeof email !==
          "string" ||
        typeof password !==
          "string" ||
        !name ||
        !email ||
        !password
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name, email and password are required.",
          });
      }

      const cleanName =
        name.trim();

      const cleanEmail =
        email
          .trim()
          .toLowerCase();

      if (
        cleanName.length < 2
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name must contain at least 2 characters.",
          });
      }

      if (
        cleanName.length > 60
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name cannot contain more than 60 characters.",
          });
      }

      // Safe deterministic email validation.
      // Replaces:
      // /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (
        !isValidEmail(
          cleanEmail
        )
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Please enter a valid email address.",
          });
      }

      if (
        password.length < 8 || Buffer.byteLength(password, "utf8") > 72
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Password must contain at least 8 characters and at most 72 UTF-8 bytes.",
          });
      }

      const existingUser =
        await User.findOne({
          email:
            cleanEmail,
        });

      if (existingUser) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "An account with this email already exists.",
          });
      }

      const passwordHash =
        await bcrypt.hash(
          password,
          12
        );

      const newUser =
        await User.create({
          name:
            cleanName,

          email:
            cleanEmail,

          passwordHash,
        });

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Account created successfully.",

          user: {
            id:
              newUser._id,

            name:
              newUser.name,

            email:
              newUser.email,

            createdAt:
              newUser.createdAt,
          },
        });
    } catch (error) {
      console.error(
        "Unable to register user:",
        error.message
      );

      if (
        error?.code === 11000
      ) {
        return res
          .status(409)
          .json({
            success: false,

            message:
              "An account with this email already exists.",
          });
      }

      if (
        error.name ===
        "ValidationError"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Invalid account information.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to create account.",
        });
    }
  }
);

// ======================================
// LOGIN USER
// POST /api/auth/login
// ======================================

app.post(
  "/api/auth/login",

  authLimiter,

  async (req, res) => {
    try {
      const {
        email,
        password,
      } = req.body;

      if (
        typeof email !==
          "string" ||
        typeof password !==
          "string" ||
        !email ||
        !password
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Email and password are required.",
          });
      }

      const cleanEmail =
        email
          .trim()
          .toLowerCase();

      const user =
        await User.findOne({
          email:
            cleanEmail,
        }).select(
          "+passwordHash +sessionVersion"
        );

      if (!user) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Invalid email or password.",
          });
      }

      const passwordMatches =
        await bcrypt.compare(
          password,
          user.passwordHash
        );

      if (
        !passwordMatches
      ) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Invalid email or password.",
          });
      }

      const { token, sessionMarker } = await createToken(user);
      setSessionCookie(res, token);

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Login successful.",

          sessionMarker,

          user: {
            id:
              user._id,

            name:
              user.name,

            email:
              user.email,
          },
        });
    } catch (error) {
      console.error(
        "Unable to login:",
        error.message
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to login.",
        });
    }
  }
);

// ======================================
// GET CURRENT USER
// GET /api/auth/me
// PROTECTED
// ======================================

app.get(
  "/api/auth/me",

  protect,

  async (req, res) => {
    try {
      const user =
        await User.findById(
          req.userId
        );

      if (!user) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "User account not found.",
          });
      }

      return res
        .status(200)
        .json({
          success: true,

          message:
            "User retrieved successfully.",

          user: {
            id:
              user._id,

            name:
              user.name,

            email:
              user.email,

            createdAt:
              user.createdAt,
          },
        });
    } catch (error) {
      console.error(
        "Unable to retrieve user:",
        error.message
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to retrieve user account.",
        });
    }
  }
);

// Revoke only the authenticated session. The request body is an empty JSON object.
app.post("/api/auth/logout", protect, async (req, res) => {
  try {
    await AuthSession.deleteOne({ user: req.userId, sessionId: req.sessionId });
    clearSessionCookie(res);
    return res.json({ success: true, message: "Session revoked." });
  } catch {
    return res.status(503).json({ success: false, message: "Unable to revoke session. Please retry." });
  }
});

// ======================================
// UPDATE CURRENT USER PROFILE
// PUT /api/auth/profile
// PROTECTED
// ======================================

app.put(
  "/api/auth/profile",

  protect,

  async (req, res) => {
    try {
      const {
        name,
      } = req.body;

      if (
        typeof name !==
        "string"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name is required.",
          });
      }

      const cleanName =
        name.trim();

      if (
        cleanName.length < 2
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name must contain at least 2 characters.",
          });
      }

      if (
        cleanName.length > 60
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Name cannot contain more than 60 characters.",
          });
      }

      const updatedUser =
        await User.findByIdAndUpdate(
          req.userId,

          {
            $set: {
              name:
                cleanName,
            },
          },

          {
            returnDocument:
              "after",

            runValidators:
              true,
          }
        );

      if (!updatedUser) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "User account not found.",
          });
      }

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Profile updated successfully.",

          user: {
            id:
              updatedUser._id,

            name:
              updatedUser.name,

            email:
              updatedUser.email,

            createdAt:
              updatedUser.createdAt,
          },
        });
    } catch (error) {
      console.error(
        "Unable to update profile:",
        error.message
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Invalid profile information.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to update profile.",
        });
    }
  }
);

// ======================================
// CHANGE CURRENT USER PASSWORD
// PUT /api/auth/change-password
// PROTECTED
// ======================================

app.put(
  "/api/auth/change-password",

  authLimiter,
  protect,

  async (req, res) => {
    try {
      const {
        currentPassword,
        newPassword,
      } = req.body;

      if (
        typeof currentPassword !==
          "string" ||
        typeof newPassword !==
          "string" ||
        !currentPassword ||
        !newPassword
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Current password and new password are required.",
          });
      }

      if (
        newPassword.length < 8 || Buffer.byteLength(newPassword, "utf8") > 72
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "New password must contain at least 8 characters and at most 72 UTF-8 bytes.",
          });
      }

      const user =
        await User.findById(
          req.userId
        ).select(
          "+passwordHash"
        );

      if (!user) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "User account not found.",
          });
      }

      const currentPasswordMatches =
        await bcrypt.compare(
          currentPassword,
          user.passwordHash
        );

      if (
        !currentPasswordMatches
      ) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Current password is incorrect.",
          });
      }

      const samePassword =
        await bcrypt.compare(
          newPassword,
          user.passwordHash
        );

      if (
        samePassword
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "New password must be different from your current password.",
          });
      }

      const newPasswordHash =
        await bcrypt.hash(
          newPassword,
          12
        );

      // Atomic compare-and-update prevents a concurrent change from restoring
      // a previous password or leaving previously issued sessions valid.
      const changed = await User.updateOne(
        { _id: req.userId, passwordHash: user.passwordHash },
        { $set: { passwordHash: newPasswordHash }, $inc: { sessionVersion: 1 } },
        { runValidators: true }
      );
      if (changed.modifiedCount !== 1) {
        return res.status(409).json({ success: false, message: "Password changed in another request. Log in again." });
      }
      // Every older session fails the version check immediately; TTL cleans records.
      clearSessionCookie(res);


      return res
        .status(200)
        .json({
          success: true,

          message:
            "Password changed successfully. Please log in again.",
        });
    } catch (error) {
      console.error(
        "Unable to change password:",
        error.message
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Invalid password information.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to change password.",
        });
    }
  }
);

// ======================================
// DELETE CURRENT USER ACCOUNT
// DELETE /api/auth/account
// PROTECTED
// ======================================

app.delete(
  "/api/auth/account",

  authLimiter,
  protect,

  async (req, res) => {
    try {
      const {
        currentPassword,
      } = req.body;

      if (
        typeof currentPassword !==
          "string" ||
        !currentPassword
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Current password is required to delete your account.",
          });
      }

      const user =
        await User.findById(
          req.userId
        ).select(
          "+passwordHash"
        );

      if (!user) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "User account not found.",
          });
      }

      const passwordMatches =
        await bcrypt.compare(
          currentPassword,
          user.passwordHash
        );

      if (
        !passwordMatches
      ) {
        return res
          .status(401)
          .json({
            success: false,

            message:
              "Current password is incorrect.",
          });
      }

      await Promise.all([
        Assessment.deleteMany({
          user:
            req.userId,
        }),

        RoadmapProgress.deleteMany({
          user:
            req.userId,
        }),
        AuthSession.deleteMany({ user: req.userId }),
      ]);

      await User.deleteOne({
        _id:
          req.userId,
      });
      clearSessionCookie(res);

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Your SkillPath account and associated data were deleted successfully.",
        });
    } catch (error) {
      console.error(
        "Unable to delete account:",
        error.message
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to delete account.",
        });
    }
  }
);

// ======================================
// CREATE ASSESSMENT
// POST /api/assessments
// PROTECTED
// ======================================

app.post(
  "/api/assessments",

  protect,

  async (req, res) => {
    try {
      const {
        education,
        technicalSkills,
        experience,
        problemSolving,
        careerInterest,
        goal,
        recommendedCareer,
        readinessScore,
      } = req.body;

      const validText = (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 160;
      const validOptionalText = (v) => v === undefined || (typeof v === "string" && v.length <= 160);
      if (![education, experience, problemSolving, careerInterest].every(validText) ||
          (technicalSkills !== undefined && (!Array.isArray(technicalSkills) || technicalSkills.length > 30 || !technicalSkills.every(validText))) ||
          !validOptionalText(goal) || !validOptionalText(recommendedCareer) ||
          (readinessScore !== undefined && (!Number.isFinite(readinessScore) || readinessScore < 0 || readinessScore > 100))) {
        return res.status(400).json({ success: false, message: "Invalid assessment data." });
      }

      const newAssessment =
        await Assessment.create({
          user:
            req.userId,

          education,

          technicalSkills:
            Array.isArray(
              technicalSkills
            )
              ? technicalSkills
              : [],

          experience,

          problemSolving,

          careerInterest,

          goal,

          recommendedCareer:
            recommendedCareer ||
            "",

          readinessScore:
            typeof readinessScore ===
            "number"
              ? readinessScore
              : 0,
        });

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Assessment saved successfully",

          assessment:
            newAssessment,
        });
    } catch (error) {
      console.error(
        "Unable to save assessment:",
        error.message
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Please provide all required assessment information.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to save assessment.",
        });
    }
  }
);

// ======================================
// GET LATEST USER ASSESSMENT
// GET /api/assessments/latest
// PROTECTED
// ======================================

app.get(
  "/api/assessments/latest",

  protect,

  async (req, res) => {
    try {
      const assessment =
        await Assessment.findOne({
          user:
            req.userId,
        })
          .sort({
            createdAt:
              -1,
          })
          .lean();

      if (!assessment) {
        return res
          .status(404)
          .json({
            success: false,

            message:
              "No assessment data found for this user.",
          });
      }

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Assessment retrieved successfully",

          assessment,
        });
    } catch (error) {
      console.error(
        "Unable to retrieve assessment:",
        error.message
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to retrieve assessment.",
        });
    }
  }
);

// ======================================
// GET USER ROADMAP PROGRESS
// GET /api/roadmap-progress
// PROTECTED
// ======================================

app.get(
  "/api/roadmap-progress",

  protect,

  async (req, res) => {
    try {
      const roadmapProgress =
        await RoadmapProgress.findOne({
          user:
            req.userId,
        }).lean();

      if (
        !roadmapProgress
      ) {
        return res
          .status(200)
          .json({
            success: true,

            message:
              "No roadmap progress found yet.",

            completedItems:
              [],
          });
      }

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Roadmap progress retrieved successfully.",

          completedItems:
            Array.isArray(
              roadmapProgress
                .completedItems
            )
              ? roadmapProgress
                  .completedItems
              : [],
        });
    } catch (error) {
      console.error(
        "Unable to retrieve roadmap progress:",
        error.message
      );

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to retrieve roadmap progress.",
        });
    }
  }
);

// ======================================
// SAVE USER ROADMAP PROGRESS
// PUT /api/roadmap-progress
// PROTECTED
// ======================================

app.put(
  "/api/roadmap-progress",

  protect,

  async (req, res) => {
    try {
      const {
        completedItems,
      } = req.body;

      if (
        !Array.isArray(completedItems) || completedItems.length > 200 ||
        !completedItems.every(item => typeof item === "string" && item.length <= 200)
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "completedItems must be an array of up to 200 short strings.",
          });
      }

      const cleanCompletedItems =
        [
          ...new Set(
            completedItems
              .filter(
                (item) =>
                  typeof item ===
                  "string"
              )
              .map(
                (item) =>
                  item.trim()
              )
              .filter(
                Boolean
              )
          ),
        ];

      const roadmapProgress =
        await RoadmapProgress
          .findOneAndUpdate(
            {
              user:
                req.userId,
            },

            {
              $set: {
                completedItems:
                  cleanCompletedItems,
              },
            },

            {
              returnDocument:
                "after",

              upsert:
                true,

              runValidators:
                true,
            }
          )
          .lean();

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Roadmap progress saved successfully.",

          completedItems:
            roadmapProgress
              .completedItems,
        });
    } catch (error) {
      console.error(
        "Unable to save roadmap progress:",
        error.message
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res
          .status(400)
          .json({
            success: false,

            message:
              "Invalid roadmap progress data.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            "Unable to save roadmap progress.",
        });
    }
  }
);

// Weighted career report API (keeps legacy endpoints intact).
app.use("/api/assessments/reports", require("./routes/careerReports"));

// ======================================
// 404 API HANDLER
// ======================================

app.use(
  "/api",

  (req, res) => {
    return res
      .status(404)
      .json({
        success: false,

        message:
          "API route not found.",
      });
  }
);

// ======================================
// EXPORT EXPRESS APP
// ======================================

// Handle malformed and oversized bodies without returning stack traces.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.too.large") return res.status(413).json({ success: false, message: "Request is too large." });
  if (error.type === "entity.parse.failed") return res.status(400).json({ success: false, message: "Invalid JSON." });
  console.error("Unhandled API error");
  return res.status(500).json({ success: false, message: "Unexpected server error." });
});

module.exports = app;