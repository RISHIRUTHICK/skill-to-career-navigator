const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AuthSession = require("../models/AuthSession");
const { readSessionCookie } = require("./browserSession");

module.exports = async function protect(req, res, next) {
  const unauthorized = () => res.status(401).json({ success: false, message: "Please log in again." });
  const token = readSessionCookie(req);
  const marker = req.headers["x-skillpath-session"];
  if (!token || typeof marker !== "string" || !/^[a-f0-9-]{36}$/i.test(marker)) return unauthorized();
  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(503).json({ success: false, message: "Authentication unavailable." });
  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"], issuer: "skillpath", audience: "skillpath-browser" });
  } catch {
    return unauthorized();
  }
  if (!payload || typeof payload.userId !== "string" || !/^[a-f0-9]{24}$/i.test(payload.userId) ||
      typeof payload.jti !== "string" || payload.jti !== marker || !/^[a-f0-9-]{36}$/i.test(payload.jti) ||
      !Number.isSafeInteger(payload.sessionVersion) || payload.sessionVersion < 0 ||
      !Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000) return unauthorized();
  try {
    const user = await User.findById(payload.userId).select("+sessionVersion").lean();
    if (!user || (user.sessionVersion ?? 0) !== payload.sessionVersion) return unauthorized();
    const session = await AuthSession.exists({
      user: payload.userId, sessionId: payload.jti,
      version: payload.sessionVersion, expiresAt: { $gt: new Date() },
    });
    if (!session) return unauthorized();
  } catch {
    return res.status(503).json({ success: false, message: "Authentication temporarily unavailable." });
  }
  req.userId = payload.userId;
  req.sessionId = payload.jti;
  req.sessionVersion = payload.sessionVersion;
  return next();
};
