import "dotenv/config";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Mongo error: MONGODB_URI no está definido en .env");
  process.exit(1);
}

mongoose
  .connect(uri)
  .then(() => console.log("MongoDB connected"))
  .catch((e) => console.error("Mongo error:", e.message));
