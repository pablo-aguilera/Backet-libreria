import mongoose from "mongoose";

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      index: true, // index simple para búsquedas por título
    },
    author: {
      type: String,
      required: true,
      trim: true,
      index: true, // index simple para búsquedas por autor
    },
    year: {
      type: Number,
      min: 0,
      max: 3000,
      default: 1900,
      index: true, // filtrar/ordenar por año
    },
    copies: {
      type: Number,
      required: true,
      min: [0, "copies no puede ser negativo"],
    },
    available: {
      type: Number,
      required: true,
      min: [0, "available no puede ser negativo"],
      // validación coherente contra copies
      validate: {
        validator(v) {
          return typeof this.copies !== "number" ? true : v <= this.copies;
        },
        message: "available no puede superar copies",
      },
    },
  },
  { timestamps: true }
);

// Índice compuesto para búsquedas combinadas y orden
bookSchema.index({ author: 1, title: 1 });
// Opcional: texto para búsquedas más libres (si quisieras $text)
/// bookSchema.index({ title: "text", author: "text" });

export default mongoose.model("Book", bookSchema);
