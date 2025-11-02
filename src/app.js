import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import "./db.js";
import authRoutes from "./routes/auth.routes.js";
import bookRoutes from "./routes/book.routes.js";
import loanRoutes from "./routes/loan.routes.js";
import userRoutes from "./routes/users.routes.js";
import { notFound, errorHandler } from "./middleware/error.js";
import { swaggerUi, swaggerSpec } from "./docs/swagger.js";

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

// 404 + errores
app.use(notFound);
app.use(errorHandler);

export default app;
