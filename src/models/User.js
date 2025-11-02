import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,        // Deja este unique y NO declares schema.index({ email: 1 }) aparte
      lowercase: true,
      trim: true
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "student"],
      default: "student",
      index: true
    }
  },
  { timestamps: true }
);

// Oculta campos sensibles al serializar
UserSchema.set("toJSON", {
  transform(_doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  }
});

export default mongoose.model("User", UserSchema);
