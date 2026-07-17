import { describe, expect, it } from "vitest";

import { authFormSchema, loginSchema, signupSchema } from "./auth";

const validSignup = {
  firstName: "Jane",
  lastName: "Smith",
  address: "123 Main Street",
  city: "Austin",
  state: "tx",
  postalCode: "78701",
  dob: "1990-01-01",
  ssn: "123-45-6789",
  email: " Jane@Example.com ",
  password: "strong-password",
};

describe("authentication validation", () => {
  it("normalizes signup identity fields", () => {
    const result = signupSchema.parse(validSignup);

    expect(result.state).toBe("TX");
    expect(result.email).toBe("jane@example.com");
  });

  it("rejects short passwords for login and signup", () => {
    expect(
      loginSchema.safeParse({ email: "jane@example.com", password: "short" })
        .success
    ).toBe(false);
    expect(
      signupSchema.safeParse({ ...validSignup, password: "short" }).success
    ).toBe(false);
  });

  it("does not require identity fields on the sign-in form", () => {
    expect(
      authFormSchema("sign-in").safeParse({
        email: "jane@example.com",
        password: "strong-password",
      }).success
    ).toBe(true);
  });

  it("requires identity fields on the sign-up form", () => {
    expect(
      authFormSchema("sign-up").safeParse({
        email: "jane@example.com",
        password: "strong-password",
      }).success
    ).toBe(false);
  });
});
