import { describe, expect, it } from "vitest";

import {
  isDwollaFundingSourceUrl,
  sendTransferSchema,
  transferDetailsSchema,
} from "./transfer";

const validTransfer = {
  senderBankId: "bank-document-id",
  recipientEmail: "recipient@example.com",
  sharableId: "b719930f-c477-4b80-8d7f-a687558e2d22",
  amount: "25.50",
  note: "Dinner",
};

describe("transferDetailsSchema", () => {
  it("normalizes text fields and accepts a valid USD amount", () => {
    const result = transferDetailsSchema.parse({
      ...validTransfer,
      recipientEmail: "  Recipient@Example.com ",
      sharableId: `  ${validTransfer.sharableId}  `,
      note: "  Dinner  ",
    });

    expect(result).toEqual(validTransfer);
  });

  it.each(["0", "-1", "1.001", "1e2", "10000.01", "NaN"])(
    "rejects unsafe amount %s",
    (amount) => {
      expect(
        transferDetailsSchema.safeParse({ ...validTransfer, amount }).success
      ).toBe(false);
    }
  );

  it("defaults an omitted note to an empty string", () => {
    const { note } = transferDetailsSchema.parse({
      ...validTransfer,
      note: undefined,
    });

    expect(note).toBe("");
  });
});

describe("sendTransferSchema", () => {
  it("requires a UUID idempotency key", () => {
    expect(
      sendTransferSchema.safeParse({
        ...validTransfer,
        requestId: "not-a-uuid",
      }).success
    ).toBe(false);

    expect(
      sendTransferSchema.safeParse({
        ...validTransfer,
        requestId: "4d5059e0-f802-4a63-b7d7-85ad03736672",
      }).success
    ).toBe(true);
  });
});

describe("isDwollaFundingSourceUrl", () => {
  it.each([
    "https://api.dwolla.com/funding-sources/abc-123",
    "https://api-sandbox.dwolla.com/funding-sources/abc-123/",
  ])("accepts an official funding source URL", (url) => {
    expect(isDwollaFundingSourceUrl(url)).toBe(true);
  });

  it.each([
    "http://api.dwolla.com/funding-sources/abc-123",
    "https://notdwolla.com/funding-sources/abc-123",
    "https://api.dwolla.com.evil.example/funding-sources/abc-123",
    "https://api.dwolla.com:444/funding-sources/abc-123",
    "https://api.dwolla.com/customers/abc-123",
    "https://api.dwolla.com/funding-sources/abc-123?redirect=evil",
  ])("rejects a non-canonical funding source URL", (url) => {
    expect(isDwollaFundingSourceUrl(url)).toBe(false);
  });
});
