const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "local-development-secret-change-me";

function requireAuth(req, res, next) {
  const match = (req.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: "Please sign in to continue." });
  try {
    req.user = jwt.verify(match[1], JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: "Your session is invalid or has expired." });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Administrator access is required." });
  }
  return next();
}

module.exports = { JWT_SECRET, requireAuth, requireAdmin };
