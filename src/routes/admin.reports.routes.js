import { Router } from "express";
import { auth, permit } from "../middleware/auth.js";
import Loan from "../models/Loan.js";
import Book from "../models/Book.js";

const router = Router();

// Todas las rutas de este archivo: solo ADMIN
router.use(auth, permit("admin"));

/**
 * GET /api/admin/top-active-books
 * Top 10 libros con más préstamos ACTIVOS
 * Devuelve: [{ bookId, title, activos }]
 */
router.get("/top-active-books", async (_req, res, next) => {
  try {
    const agg = await Loan.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: "$book", activos: { $sum: 1 } } },
      { $sort: { activos: -1 } },
      { $limit: 10 }
    ]);

    // Enriquecer con el título del libro
    const ids = agg.map(a => a._id);
    const books = await Book.find({ _id: { $in: ids } }, { title: 1 }).lean();
    const map = new Map(books.map(b => [b._id.toString(), b.title]));

    const result = agg.map(a => ({
      bookId: a._id,
      title: map.get(a._id.toString()) || "(desconocido)",
      activos: a.activos
    }));

    res.json(result);
  } catch (e) {
    next(e);
  }
});

/**
 * GET /api/admin/loans-summary
 * Resumen por usuario y estado (active/returned)
 * Devuelve: [{ userId, status, count }]
 */
router.get("/loans-summary", async (_req, res, next) => {
  try {
    const resumen = await Loan.aggregate([
      { $group: { _id: { user: "$user", status: "$status" }, count: { $sum: 1 } } },
      { $sort: { "_id.user": 1 } }
    ]);
    const result = resumen.map(r => ({
      userId: r._id.user,
      status: r._id.status,
      count: r.count
    }));
    res.json(result);
  } catch (e) {
    next(e);
  }
});

export default router;
