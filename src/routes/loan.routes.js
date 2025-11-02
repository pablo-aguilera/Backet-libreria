// src/routes/loan.routes.js
import { Router } from "express";
import { auth, permit } from "../middleware/auth.js";
import { body, param, validationResult } from "express-validator";
import Loan from "../models/Loan.js";
import Book from "../models/Book.js";
import User from "../models/User.js";

const router = Router();

const handleVal = (req, res, next) => {
  const e = validationResult(req);
  if (!e.isEmpty()) return res.status(400).json({ error: "Validation error", details: e.array() });
  next();
};

// Helpers
const popUserLite = { path: "user", select: "_id name email" };
const popBookLite = { path: "book", select: "_id title" };

// ==========================
//  Admin: listar todos
// ==========================
router.get("/", auth, permit("admin"), async (_req, res) => {
  const loans = await Loan.find().populate([popUserLite, popBookLite]).sort({ createdAt: -1 });
  res.json(loans);
});

// ==========================
//  Estudiante: mis préstamos
// ==========================
router.get("/mine", auth, async (req, res) => {
  const loans = await Loan.find({ user: req.user.id })
    .populate([popUserLite, popBookLite])
    .sort({ createdAt: -1 });
  res.json(loans);
});

// ===================================================
//  Admin: crear préstamo directo (estado: active)
// ===================================================
router.post(
  "/",
  auth,
  permit("admin"),
  [body("userId").isMongoId(), body("bookId").isMongoId()],
  handleVal,
  async (req, res) => {
    const { userId, bookId } = req.body;

    const [user, book] = await Promise.all([
      User.findById(userId).select("_id name email"),
      Book.findById(bookId),
    ]);
    if (!user) return res.status(404).json({ error: "Usuario no existe" });
    if (!book) return res.status(404).json({ error: "Libro no existe" });
    if ((book.available ?? 0) <= 0) return res.status(400).json({ error: "No hay disponibles" });

    // Evitar préstamo activo duplicado (la FK parcial también lo protege)
    const open = await Loan.findOne({
      user: user._id,
      book: book._id,
      status: { $in: ["requested", "active"] },
    });
    if (open) return res.status(409).json({ error: "Ya existe una solicitud/préstamo abierto para este libro" });

    // Crear préstamo activo
    const loan = await Loan.create({
      user: user._id,
      book: book._id,
      status: "active",
      startDate: new Date(),
    });

    // decrementar disponibilidad
    book.available = Math.max(0, (book.available ?? 0) - 1);
    await book.save();

    const populated = await Loan.findById(loan._id).populate([popUserLite, popBookLite]);
    res.json(populated);
  }
);

// ===========================================
//  Admin: devolver préstamo (-> returned)
// ===========================================
router.post(
  "/:id/return",
  auth,
  permit("admin"),
  [param("id").isMongoId()],
  handleVal,
  async (req, res) => {
    const { id } = req.params;
    const loan = await Loan.findById(id);
    if (!loan) return res.status(404).json({ error: "Préstamo no existe" });
    if (loan.status !== "active") return res.status(400).json({ error: "Préstamo no está activo" });

    loan.status = "returned";
    loan.returnDate = new Date();
    await loan.save();

    // aumentar disponibilidad
    const book = await Book.findById(loan.book);
    if (book) {
      const copies = book.copies ?? 0;
      const current = book.available ?? 0;
      book.available = Math.min(copies, current + 1);
      await book.save();
    }

    const populated = await Loan.findById(loan._id).populate([popUserLite, popBookLite]);
    res.json(populated);
  }
);

// ==========================================================
//  Estudiante: solicitar préstamo (-> requested)
//  POST /api/loans/requests { bookId }
// ==========================================================
router.post(
  "/requests",
  auth,
  [body("bookId").isMongoId()],
  handleVal,
  async (req, res) => {
    const { bookId } = req.body;

    const book = await Book.findById(bookId);
    if (!book) return res.status(404).json({ error: "Libro no existe" });

    // Evitar duplicados "abiertos" (requested/active)
    const open = await Loan.findOne({
      user: req.user.id,
      book: book._id,
      status: { $in: ["requested", "active"] },
    });
    if (open) return res.status(409).json({ error: "Ya tienes una solicitud/préstamo abierto para este libro" });

    const loan = await Loan.create({
      user: req.user.id,
      book: book._id,
      status: "requested",
    });

    const populated = await Loan.findById(loan._id).populate([popUserLite, popBookLite]);
    res.json(populated);
  }
);

// ==========================================================
//  Admin: listar solicitudes pendientes (requested)
//  GET /api/loans/requests
// ==========================================================
router.get("/requests", auth, permit("admin"), async (_req, res) => {
  const pending = await Loan.find({ status: "requested" })
    .populate([popUserLite, popBookLite])
    .sort({ createdAt: -1 });
  res.json(pending);
});

// ==========================================================
//  Admin: aprobar solicitud -> active (decrementa disponibles)
//  POST /api/loans/requests/:id/approve
// ==========================================================
router.post(
  "/requests/:id/approve",
  auth,
  permit("admin"),
  [param("id").isMongoId()],
  handleVal,
  async (req, res) => {
    const { id } = req.params;
    const loan = await Loan.findById(id);
    if (!loan) return res.status(404).json({ error: "Solicitud no existe" });
    if (loan.status !== "requested") return res.status(400).json({ error: "La solicitud no está en estado 'requested'" });

    const book = await Book.findById(loan.book);
    if (!book) return res.status(404).json({ error: "Libro no existe" });
    if ((book.available ?? 0) <= 0) return res.status(400).json({ error: "No hay disponibles" });

    // pasar a activo
    loan.status = "active";
    loan.startDate = new Date();
    loan.decidedBy = req.user.id;
    loan.decidedAt = new Date();
    await loan.save();

    // decrementar disponibilidad
    book.available = Math.max(0, (book.available ?? 0) - 1);
    await book.save();

    const populated = await Loan.findById(loan._id).populate([popUserLite, popBookLite]);
    res.json(populated);
  }
);

// ==========================================================
//  Admin: rechazar solicitud -> rejected (sin tocar stock)
//  POST /api/loans/requests/:id/reject { reason? }
// ==========================================================
router.post(
  "/requests/:id/reject",
  auth,
  permit("admin"),
  [param("id").isMongoId(), body("reason").optional().isString().isLength({ max: 500 })],
  handleVal,
  async (req, res) => {
    const { id } = req.params;
    const { reason } = req.body;

    const loan = await Loan.findById(id);
    if (!loan) return res.status(404).json({ error: "Solicitud no existe" });
    if (loan.status !== "requested") return res.status(400).json({ error: "La solicitud no está en estado 'requested'" });

    loan.status = "rejected";
    loan.decidedBy = req.user.id;
    loan.decidedAt = new Date();
    if (reason) loan.decisionReason = reason;
    await loan.save();

    const populated = await Loan.findById(loan._id).populate([popUserLite, popBookLite]);
    res.json(populated);
  }
);

export default router;
