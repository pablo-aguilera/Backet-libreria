import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import "./src/db.js";

import authRoutes from "./src/routes/auth.routes.js";
import bookRoutes from "./src/routes/book.routes.js";
import loanRoutes from "./src/routes/loan.routes.js";
import userRoutes from "./src/routes/user.routes.js";
import adminReportsRoutes from "./src/routes/admin.reports.routes.js";

import { notFound, errorHandler } from "./src/middleware/error.js";
import { swaggerUi, swaggerSpec } from "./src/docs/swagger.js";

const app = express();

// CORS (lista separada por comas o * en dev)
const origins =
  process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== "*"
    ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
    : "*";

app.use(helmet());
app.use(cors({ origin: origins }));
app.use(express.json());
app.use(morgan("dev"));

// rate limit: 500 req / 15 min
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 500 }));

// healthcheck
app.get("/", (_req, res) =>
  res.json({ ok: true, service: "library-api", ts: new Date().toISOString() })
);

// Swagger docs
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API
app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminReportsRoutes);

// 404 + errores
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`API on :${PORT}`));
