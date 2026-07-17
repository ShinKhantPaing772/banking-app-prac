import { z } from "zod";

const email = z.string().trim().toLowerCase().email();
const password = z.string().min(8).max(128);

const signupFields = {
  firstName: z.string().trim().min(3).max(50),
  lastName: z.string().trim().min(3).max(50),
  address: z.string().trim().min(3).max(100),
  city: z.string().trim().min(2).max(50),
  state: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase()),
  postalCode: z.string().trim().min(3).max(10),
  dob: z.string().trim().min(8).max(10),
  ssn: z.string().trim().min(4).max(11),
};

export const loginSchema = z.object({ email, password });

export const signupSchema = z.object({
  ...signupFields,
  email,
  password,
});

export const authFormSchema = (type: "sign-in" | "sign-up") =>
  z.object({
    firstName:
      type === "sign-in" ? signupFields.firstName.optional() : signupFields.firstName,
    lastName:
      type === "sign-in" ? signupFields.lastName.optional() : signupFields.lastName,
    address:
      type === "sign-in" ? signupFields.address.optional() : signupFields.address,
    city: type === "sign-in" ? signupFields.city.optional() : signupFields.city,
    state:
      type === "sign-in" ? signupFields.state.optional() : signupFields.state,
    postalCode:
      type === "sign-in"
        ? signupFields.postalCode.optional()
        : signupFields.postalCode,
    dob: type === "sign-in" ? signupFields.dob.optional() : signupFields.dob,
    ssn: type === "sign-in" ? signupFields.ssn.optional() : signupFields.ssn,
    email,
    password,
  });
