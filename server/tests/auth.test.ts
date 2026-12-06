import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("Authentication & Authorization API", () => {
  it("POST /api/auth/login with valid admin credentials should return JWT and user info", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty("token");
    expect(res.body.data.user).toMatchObject({
      email: "admin@oms.local",
      role: "ADMIN",
    });
    // Ensure password hash is NEVER leaked
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("POST /api/auth/login with wrong password should fail with 401 without leaking account details", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "WrongPassword!",
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBe("Invalid email or password");
  });

  it("POST /api/auth/login with non-existent email should return same generic 401 message", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "doesnotexist@nowhere.com",
      password: "SomePassword123",
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBe("Invalid email or password");
  });

  it("POST /api/auth/login with invalid email syntax should fail with validation error 400", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "not-an-email",
      password: "Password123",
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/auth/me without token should return 401 Unauthorized", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("GET /api/auth/me with valid Bearer token should return authenticated user profile", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "admin@oms.local",
      password: "Admin@12345",
    });

    const token = loginRes.body.data.token;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user.email).toBe("admin@oms.local");
    expect(meRes.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("POST /api/auth/logout should respond with 200 message", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
