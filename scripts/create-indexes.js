import "dotenv/config";
import mongoose from "mongoose";
import "../src/db.js"; // se conecta con MONGODB_URI
import Book from "../src/models/Book.js";
import Loan from "../src/models/Loan.js";

(async () => {
  try {
    console.log("Conectado a Mongo. Creando índices…");
    await Book.syncIndexes(); // crea/actualiza índices de Book
    await Loan.syncIndexes(); // crea/actualiza índices de Loan
    console.log("Índices sincronizados con éxito ✅");
    process.exit(0);
  } catch (e) {
    console.error("Error creando índices:", e);
    process.exit(1);
  }
})();
