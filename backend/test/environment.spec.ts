import { describe, expect, it } from "@jest/globals";
import { validateEnvironment } from "../src/config/environment.js";
const valid = {
  DATABASE_URL: "postgresql://fixture:fixture@localhost/pollen_test",
  NEON_AUTH_URL: "http://localhost:4100/auth",
  AWS_ENDPOINT_URL_S3: "http://localhost:4100/storage",
  AWS_ACCESS_KEY_ID: "fixture",
  AWS_SECRET_ACCESS_KEY: "fixture",
};
describe("startup configuration", () => {
  it("accepts disabled optional providers and converts the port", () => {
    expect(validateEnvironment({ ...valid, PORT: "4001" }).PORT).toBe(4001);
  });
  it("rejects empty storage credentials and invalid database URLs", () => {
    expect(() =>
      validateEnvironment({ ...valid, AWS_SECRET_ACCESS_KEY: "" }),
    ).toThrow("AWS_SECRET_ACCESS_KEY");
    expect(() =>
      validateEnvironment({ ...valid, DATABASE_URL: "not-a-database" }),
    ).toThrow("PostgreSQL");
  });
  it("requires signature verification configuration when enabling Stripe", () => {
    expect(() =>
      validateEnvironment({ ...valid, STRIPE_SECRET_KEY: "sk_test_fixture" }),
    ).toThrow("STRIPE_WEBHOOK_SECRET");
  });
});
