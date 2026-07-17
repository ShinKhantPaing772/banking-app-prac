"use server";

import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  CountryCode,
  ProcessorTokenCreateRequest,
  ProcessorTokenCreateRequestProcessorEnum,
  Products,
} from "plaid";

import { addFundingSource, createDwollaCustomer } from "./dwolla.actions";
import { plaidClient } from "../plaid";
import { createAdminClient } from "../server/appwrite";
import {
  createBankDocument,
  createUserDocument,
  getUserDocumentByAuthId,
  requireCurrentUser,
  toPublicUser,
} from "../server/repositories";
import { loginSchema, signupSchema } from "../validation/auth";

import { z } from "zod";

const publicTokenSchema = z.string().min(1).max(512);

const setSessionCookie = async (secret: string, expire?: string) => {
  const cookieStore = await cookies();
  cookieStore.set("appwrite-session", secret, {
    path: "/",
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    ...(expire ? { expires: new Date(expire) } : {}),
  });
};

export const signIn = async (input: signInProps) => {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Enter a valid email and password." };
  }

  try {
    const { account } = await createAdminClient();
    const session = await account.createEmailPasswordSession(
      parsed.data.email,
      parsed.data.password
    );
    const user = await getUserDocumentByAuthId(session.userId);

    if (!user) {
      await account.deleteSession(session.$id);
      return { success: false as const, error: "User profile not found." };
    }

    await setSessionCookie(session.secret, session.expire);
    return { success: true as const, user: toPublicUser(user) };
  } catch {
    return { success: false as const, error: "Invalid email or password." };
  }
};

export const signUp = async (input: SignUpParams) => {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Check your signup information." };
  }

  const { password, dob, ssn, ...profile } = parsed.data;
  let authUserId: string | null = null;

  try {
    const { account } = await createAdminClient();
    const authUser = await account.create(
      "unique()",
      profile.email,
      password,
      `${profile.firstName} ${profile.lastName}`
    );
    authUserId = authUser.$id;

    const dwollaCustomerUrl = await createDwollaCustomer({
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      address1: profile.address,
      city: profile.city,
      state: profile.state,
      postalCode: profile.postalCode,
      dateOfBirth: dob,
      ssn,
      type: "personal",
    });

    if (!dwollaCustomerUrl) throw new Error("Dwolla customer creation failed");

    const dwollaCustomerId = dwollaCustomerUrl.split("/").pop();
    if (!dwollaCustomerId) throw new Error("Invalid Dwolla customer URL");

    const user = await createUserDocument({
      ...profile,
      userId: authUser.$id,
      dwollaCustomerId,
      dwollaCustomerUrl,
    });

    const session = await account.createEmailPasswordSession(
      profile.email,
      password
    );
    await setSessionCookie(session.secret, session.expire);

    return { success: true as const, user: toPublicUser(user) };
  } catch {
    if (authUserId) {
      try {
        const { users } = await createAdminClient();
        await users.delete(authUserId);
      } catch {
        // Cleanup is best effort; external customer cleanup may require support.
      }
    }
    return {
      success: false as const,
      error: "Unable to create your account. Please try again.",
    };
  }
};

export async function getLoggedInUser() {
  try {
    return toPublicUser(await requireCurrentUser());
  } catch {
    return null;
  }
}

export const logoutAccount = async () => {
  try {
    const { createSessionClient } = await import("../server/appwrite");
    const { account } = await createSessionClient();
    await account.deleteSession("current");
  } catch {
    // Always clear the local cookie, even if the remote session already expired.
  } finally {
    const cookieStore = await cookies();
    cookieStore.delete("appwrite-session");
  }

  return true;
};

export const createLinkToken = async () => {
  try {
    const user = await requireCurrentUser();
    const response = await plaidClient.linkTokenCreate({
      user: { client_user_id: user.$id },
      client_name: `${user.firstName} ${user.lastName}`,
      products: [Products.Auth, Products.Transactions],
      language: "en",
      country_codes: [CountryCode.Us],
    });

    return { success: true as const, linkToken: response.data.link_token };
  } catch {
    return { success: false as const, error: "Unable to start Plaid Link." };
  }
};

export const exchangePublicToken = async (input: string) => {
  const parsed = publicTokenSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid Plaid token." };
  }

  try {
    const user = await requireCurrentUser();
    const response = await plaidClient.itemPublicTokenExchange({
      public_token: parsed.data,
    });
    const accessToken = response.data.access_token;
    const itemId = response.data.item_id;
    const accountsResponse = await plaidClient.accountsGet({
      access_token: accessToken,
    });
    const accountData = accountsResponse.data.accounts[0];

    if (!accountData) throw new Error("Plaid returned no accounts");

    const request: ProcessorTokenCreateRequest = {
      access_token: accessToken,
      account_id: accountData.account_id,
      processor: ProcessorTokenCreateRequestProcessorEnum.Dwolla,
    };
    const processorTokenResponse = await plaidClient.processorTokenCreate(
      request
    );
    const fundingSourceUrl = await addFundingSource({
      dwollaCustomerId: user.dwollaCustomerId,
      processorToken: processorTokenResponse.data.processor_token,
      bankName: accountData.name,
    });

    if (!fundingSourceUrl) throw new Error("Funding source creation failed");

    await createBankDocument({
      userId: user.$id,
      bankId: itemId,
      accountId: accountData.account_id,
      accessToken,
      fundingSourceUrl,
      sharableId: randomUUID(),
    });

    revalidatePath("/");
    revalidatePath("/my-banks");
    return { success: true as const };
  } catch {
    return {
      success: false as const,
      error: "Unable to connect this bank account.",
    };
  }
};
