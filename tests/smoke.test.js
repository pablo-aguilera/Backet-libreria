// tests/smoke.test.js
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import mongoose from "mongoose";
import "dotenv/config";

let token;

before(async () => {
  // Login admin del seed (admin@demo.com / 123456)
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: "admin@demo.com", password: "123456" });
  assert.equal(res.statusCode, 200);
  assert.ok(res.body.token);
  token = res.body.token;
});

after(async () => {
  await mongoose.connection.close();
});

test("healthcheck responde ok", async () => {
  const res = await request(app).get("/");
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
});

test("libros público con paginación/búsqueda", async () => {
  const res = await request(app).get("/api/books?q=Principito&page=1&limit=5");
  assert.equal(res.statusCode, 200);
  assert.ok(Array.isArray(res.body.items));
  assert.ok(typeof res.body.total === "number");
});

test("crear libro (admin)", async () => {
  const res = await request(app)
    .post("/api/books")
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Test Book", author: "Anon", year: 2020, copies: 1, available: 1 });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.title, "Test Book");
});
