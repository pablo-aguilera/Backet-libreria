import "dotenv/config";
import "../src/db.js";
import User from "../src/models/User.js";
import Book from "../src/models/Book.js";
import bcrypt from "bcrypt";

const run = async () => {
  // Admin por defecto
  const adminEmail = "admin@demo.com";
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: "Admin",
      email: adminEmail,
      passwordHash: await bcrypt.hash("123456", 10),
      role: "admin"
    });
    console.log("Admin creado:", adminEmail, "(pass: 123456)");
  } else {
    console.log("Admin ya existe:", adminEmail);
  }

  // Upserts: asegura estos 2 libros por título (no duplica si ya existen)
  const wanted = [
    { title: "El Principito", author: "Saint-Exupéry", year: 1943, copies: 3, available: 3 },
    { title: "Cien Años de Soledad", author: "G. García Márquez", year: 1967, copies: 2, available: 2 }
  ];

  for (const b of wanted) {
    await Book.updateOne(
      { title: b.title },    // criterio (por título)
      { $setOnInsert: b },   // solo inserta si no existe
      { upsert: true }
    );
  }

  const total = await Book.countDocuments();
  console.log("Libros totales:", total);

  process.exit(0);
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
