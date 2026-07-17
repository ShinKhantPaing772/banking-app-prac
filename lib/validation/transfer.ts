import { z } from "zod";

export const transferDetailsSchema = z.object({
  senderBankId: z.string().min(1, "Select a bank account").max(64),
  recipientEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address"),
  sharableId: z.string().trim().min(8, "Enter a valid share ID").max(128),
  amount: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, "Enter a valid USD amount")
    .refine((value) => Number(value) > 0, "Amount must be greater than zero")
    .refine((value) => Number(value) <= 10_000, "Amount exceeds the limit"),
  note: z.string().trim().max(140, "Transfer note is too long").optional().default(""),
});

export const sendTransferSchema = transferDetailsSchema.extend({
  requestId: z.string().uuid(),
});

const DWOLLA_API_HOSTS = new Set([
  "api.dwolla.com",
  "api-sandbox.dwolla.com",
]);

export const isDwollaFundingSourceUrl = (value: string) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      DWOLLA_API_HOSTS.has(url.hostname) &&
      url.port === "" &&
      url.username === "" &&
      url.password === "" &&
      url.search === "" &&
      url.hash === "" &&
      /^\/funding-sources\/[^/]+\/?$/.test(url.pathname)
    );
  } catch {
    return false;
  }
};
