// Middleware de autorización por rol (ESM)
export default function requireRole(...allowedRoles) {
  return (req, res, next) => {
    // Debe venir de auth.js que setea req.user
    if (!req.user) {
      return res.status(401).json({ error: "No autenticado" });
    }
    const role = req.user.role;
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ error: "No autorizado" });
    }
    next();
  };
}
