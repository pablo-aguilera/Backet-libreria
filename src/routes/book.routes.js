import { Router } from "express";
import Book from "../models/Book.js";
import { auth, permit } from "../middleware/auth.js";
import { body, param, query, validationResult } from "express-validator";

const router = Router();

const handleVal = (req, res, next) => {
  const e = validationResult(req);
  if (!e.isEmpty()) return res.status(400).json({ error: "Validation error", details: e.array() });
  next();
};

/**
 * GET /api/books
 * Público: listar/buscar con paginación
 */
router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }),
    // ⬇️ Aumentamos el máximo permitido a 500
    query("limit").optional().isInt({ min: 1, max: 500 }),
    query("q").optional().isString(),
  ],
  handleVal,
  async (req, res) => {
    const page = parseInt(req.query.page || "1", 10);
    const limit = parseInt(req.query.limit || "12", 10);
    const skip = (page - 1) * limit;
    const q = req.query.q?.trim();
    const filter = q
      ? {
          $or: [
            { title: new RegExp(q, "i") },
            { author: new RegExp(q, "i") },
            { isbn: new RegExp(q, "i") }, // si tu esquema incluye isbn
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      Book.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Book.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  }
);

/**
 * POST /api/books
 * Admin: crear (auditoría createdBy/updatedBy)
 * Reglas: si no viene `available`, se iguala a `copies`.
 *         si viene `available` > `copies`, se recorta a `copies`.
 */
router.post(
  "/",
  auth,
  permit("admin"),
  [
    body("title").isString().trim().notEmpty(),
    body("author").isString().trim().notEmpty(),
    body("year").optional().isInt({ min: 0, max: new Date().getFullYear() + 1 }),
    body("isbn").optional().isString().trim(),
    body("copies").optional().isInt({ min: 0 }),
    body("available").optional().isInt({ min: 0 }),
  ],
  handleVal,
  async (req, res) => {
    const payload = { ...req.body, createdBy: req.user.id, updatedBy: req.user.id };

    // Normalización de disponibilidad vs copias
    const copies = typeof payload.copies === "number" ? payload.copies : 0;
    if (typeof payload.available !== "number") {
      payload.available = copies;
    } else if (payload.available > copies) {
      payload.available = copies;
    }

    const book = await Book.create(payload);
    res.json(book);
  }
);

/**
 * PUT /api/books/:id
 * Admin: actualizar (auditoría updatedBy)
 * Reglas: después de aplicar cambios, `available` nunca puede superar `copies`.
 *         Si actualizas `copies` y no envías `available`, se hace cap automático
 *         sobre el `available` actual del libro.
 */
router.put(
  "/:id",
  auth,
  permit("admin"),
  [
    param("id").isMongoId(),
    body("title").optional().isString().trim().notEmpty(),
    body("author").optional().isString().trim().notEmpty(),
    body("year").optional().isInt({ min: 0, max: new Date().getFullYear() + 1 }),
    body("isbn").optional().isString().trim(),
    body("copies").optional().isInt({ min: 0 }),
    body("available").optional().isInt({ min: 0 }),
  ],
  handleVal,
  async (req, res) => {
    const { id } = req.params;
    const patch = { ...req.body };

    const book = await Book.findById(id);
    if (!book) return res.status(404).json({ error: "Libro no existe" });

    // Aplicar cambios de forma controlada
    if (typeof patch.title === "string") book.title = patch.title.trim();
    if (typeof patch.author === "string") book.author = patch.author.trim();
    if (typeof patch.year === "number") book.year = patch.year;
    if (typeof patch.isbn === "string") book.isbn = patch.isbn.trim();

    let nextCopies = book.copies;
    if (typeof patch.copies === "number") {
      nextCopies = patch.copies;
      book.copies = nextCopies;
    }

    // available propuesto (si lo enviaron)
    if (typeof patch.available === "number") {
      book.available = patch.available > nextCopies ? nextCopies : patch.available;
    } else {
      // si no enviaron available y sí cambiaron copies,
      // cap al available actual por si quedó mayor
      if (typeof patch.copies === "number" && book.available > nextCopies) {
        book.available = nextCopies;
      }
    }

    book.updatedBy = req.user.id;

    const saved = await book.save();
    res.json(saved);
  }
);

/**
 * DELETE /api/books/:id
 * Admin: eliminar
 */
router.delete(
  "/:id",
  auth,
  permit("admin"),
  [param("id").isMongoId()],
  handleVal,
  async (req, res) => {
    const deleted = await Book.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Libro no existe" });
    res.json({ ok: true });
  }
);

export default router;
