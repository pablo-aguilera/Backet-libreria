import jwt from "jsonwebtoken";
import User from "../models/User.js";

/**
 * Middleware de autenticación por JWT
 * - Adjunta req.user = { id, name, email, role }
 */
async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Token faltante" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("_id name email role");
    if (!user) return res.status(401).json({ error: "Usuario inválido" });

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch (e) {
    return res.status(401).json({ error: "Token inválido" });
  }
}

/**
 * Middleware de autorización por rol sencillo.
 * Ejemplo de uso en rutas:
 *   router.post('/books', auth, permit('admin'), handler)
 */
function permit(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "No autenticado" });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "No autorizado" });
    }
    next();
  };
}

// Export default y nombrados para cubrir ambos estilos de import en tus rutas
export default auth;
export { auth, permit };
