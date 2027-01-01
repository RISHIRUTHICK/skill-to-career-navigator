const production = process.env.NODE_ENV === "production";
const allowedOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173");
if (production && allowedOrigin.protocol !== "https:") throw new Error("Production CLIENT_URL must use HTTPS.");
const origin = allowedOrigin.origin;
const cookieName = production ? "__Host-skillpath-session" : "skillpath-session";
const cookieOptions = { httpOnly: true, secure: production, sameSite: "strict", path: "/" };
function setSessionCookie(res, token) {
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 24 * 60 * 60 * 1000 });
}
function clearSessionCookie(res) { res.clearCookie(cookieName, cookieOptions); }
function readSessionCookie(req) {
  const raw = req.headers.cookie;
  if (typeof raw !== "string" || raw.length > 16384) return null;
  const values = raw.split(";").map(part => part.trim()).filter(part => part.startsWith(cookieName + "="));
  if (values.length !== 1) return null;
  const token = values[0].slice(cookieName.length + 1);
  return token.length <= 4096 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) ? token : null;
}
function browserGuard(req, res, next) {
  const requestOrigin = req.headers.origin;
  const mutation = !["GET", "HEAD", "OPTIONS"].includes(req.method);
  if ((requestOrigin !== undefined && requestOrigin !== origin) ||
      (mutation && (requestOrigin !== origin || req.headers["x-skillpath-request"] !== "1"))) {
    return res.status(403).json({ success: false, message: "Request origin or CSRF check failed." });
  }
  return next();
}
module.exports = { origin, cookieName, cookieOptions, setSessionCookie, clearSessionCookie, readSessionCookie, browserGuard };
