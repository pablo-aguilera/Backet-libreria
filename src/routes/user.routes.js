import { Router } from "express";
import { auth, permit } from "../middleware/auth.js";
import User from "../models/User.js";
import Loan from "../models/Loan.js";
import { body, param, query, validationResult } from "express-validator";
import bcrypt from "bcryptjs";

const router = Router();

const handleVal = (req, res, next) => {
  const e = validationResult(req);
  if (!e.isEmpty()) return res.status(400).json({ error: "Validation error", details: e.array() });
  next();
};

/* =========================
 * PERFIL autenticado
 * ========================= */
router.get("/me", auth, async (req, res) => {
  const u = await User.findById(req.user.id)
    .select("_id name email role createdAt")
    .lean();
  if (!u) return res.status(404).json({ error: "Usuario no existe" });

  // normalizamos _id -> id para el front
  res.json({ id: String(u._id), name: u.name, email: u.email, role: u.role, createdAt: u.createdAt });
});

router.get("/me/loans", auth, async (req, res) => {
  const loans = await Loan.find({ user: req.user.id })
    .populate("book")
    .sort({ createdAt: -1 })
    .lean();
  res.json(loans);
});

/* =========================
 * ADMIN: listar usuarios
 * GET /api/users?role=student|admin (opcional)
 * ========================= */
router.get(
  "/",
  auth,
  permit("admin"),
  [query("role").optional().isIn(["admin", "student"])],
  handleVal,
  async (req, res) => {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;

    const users = await User.find(filter)
      .select("_id name email role createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const out = users.map(u => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    }));

    res.json(out);
  }
);

/* =========================
 * ADMIN: crear usuario
 * POST /api/users
 * Body: { name, email, password, role }
 * ========================= */
router.post(
  "/",
  auth,
  permit("admin"),
  [
    body("name").isString().trim().notEmpty(),
    body("email").isEmail().normalizeEmail(),
    body("password").isString().isLength({ min: 6 }),
    body("role").isIn(["admin", "student"]),
  ],
  handleVal,
  async (req, res) => {
    const { name, email, password, role } = req.body;

    const exists = await User.findOne({ email }).lean();
    if (exists) return res.status(400).json({ error: "Email ya registrado" });

    // usar passwordHash (el esquema lo exige)
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name: name.trim(), email, passwordHash, role });

    res.json({
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    });
  }
);

/* =========================
 * ADMIN: actualizar usuario (nombre/email/role/password)
 * PUT /api/users/:id
 * ========================= */
router.put(
  "/:id",
  auth,
  permit("admin"),
  [
    param("id").isMongoId(),
    body("name").optional().isString().trim().notEmpty(),
    body("email").optional().isEmail().normalizeEmail(),
    body("role").optional().isIn(["admin", "student"]),
    body("password").optional().isString().isLength({ min: 6 }),
  ],
  handleVal,
  async (req, res) => {
    const { id } = req.params;

    // No permitir degradarse a uno mismo
    if (req.user.id === id && req.body.role && req.body.role !== "admin") {
      return res.status(400).json({ error: "No puedes degradar tu propio rol" });
    }

    const patch = {};
    if (typeof req.body.name === "string") patch.name = req.body.name.trim();
    if (typeof req.body.email === "string") patch.email = req.body.email;
    if (typeof req.body.role === "string") patch.role = req.body.role;

    // Si viene password, actualizar passwordHash
    if (typeof req.body.password === "string") {
      patch.passwordHash = await bcrypt.hash(req.body.password, 10);
    }

    // evitar colisión de email con otro usuario
    if (patch.email) {
      const dup = await User.findOne({ email: patch.email, _id: { $ne: id } }).lean();
      if (dup) return res.status(400).json({ error: "Email ya registrado por otro usuario" });
    }

    const user = await User.findByIdAndUpdate(id, patch, { new: true })
      .select("_id name email role createdAt")
      .lean();

    if (!user) return res.status(404).json({ error: "Usuario no existe" });

    res.json({
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    });
  }
);

/* =========================
 * ADMIN: cambiar rol (atajo)
 * PATCH /api/users/:id/role
 * ========================= */
router.patch(
  "/:id/role",
  auth,
  permit("admin"),
  [param("id").isMongoId(), body("role").isIn(["admin", "student"])],
  handleVal,
  async (req, res) => {
    const { id } = req.params;
    const nextRole = req.body.role;

    if (req.user.id === id) {
      return res.status(400).json({ error: "No puedes cambiar tu propio rol" });
    }

    const user = await User.findByIdAndUpdate(id, { role: nextRole }, { new: true })
      .select("_id name email role")
      .lean();

    if (!user) return res.status(404).json({ error: "Usuario no existe" });

    res.json({ id: String(user._id), name: user.name, email: user.email, role: user.role });
  }
);

/* =========================
 * ADMIN: eliminar usuario
 * DELETE /api/users/:id
 * ========================= */
router.delete(
  "/:id",
  auth,
  permit("admin"),
  [param("id").isMongoId()],
  handleVal,
  async (req, res) => {
    if (req.user.id === req.params.id) return res.status(400).json({ error: "No puedes eliminarte a ti mismo" });

    const deleted = await User.findByIdAndDelete(req.params.id).lean();
    if (!deleted) return res.status(404).json({ error: "Usuario no existe" });

    res.json({ ok: true });
  }
);

export default router;
