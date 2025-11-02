import mongoose from "mongoose";

const loanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true, index: true },

    // Estados compatibles con las rutas:
    // requested (solicitado), active (prestado), returned (devuelto), rejected (rechazado)
    status: {
      type: String,
      enum: ["requested", "active", "returned", "rejected"],
      default: "requested",
      index: true
    },

    // Fechas
    startDate: { type: Date, index: true },  // se setea al pasar a "active"
    dueDate: { type: Date },                 // opcional (si aplicas fecha de vencimiento)
    returnDate: { type: Date },              // se setea al devolver

    // Auditoría de decisión (si el admin aprueba/rechaza)
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // admin que decide
    decidedAt: { type: Date },
    decisionReason: { type: String } // motivo libre para rechazo, opcional
  },
  { timestamps: true }
);

// Índices de apoyo para listados frecuentes
loanSchema.index({ user: 1, status: 1, createdAt: -1 });
loanSchema.index({ book: 1, status: 1 });

// Regla clave: UN préstamo ABIERTO por (usuario, libro).
// "Abierto" = requested o active. Permite múltiples si están returned/rejected.
loanSchema.index(
  { user: 1, book: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["requested", "active"] } },
    name: "uniq_open_loan_per_user_book"
  }
);

export default mongoose.model("Loan", loanSchema);
