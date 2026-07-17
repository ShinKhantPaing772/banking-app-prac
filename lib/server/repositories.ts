import "server-only";

import { ID, Query } from "node-appwrite";

import { createAdminClient, createSessionClient } from "./appwrite";

const {
  APPWRITE_DATABASE_ID: DATABASE_ID,
  APPWRITE_USER_COLLECTION_ID: USER_COLLECTION_ID,
  APPWRITE_BANK_COLLECTION_ID: BANK_COLLECTION_ID,
} = process.env;

const requireConfig = (value: string | undefined, name: string) => {
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const databaseId = () => requireConfig(DATABASE_ID, "APPWRITE_DATABASE_ID");
const userCollectionId = () =>
  requireConfig(USER_COLLECTION_ID, "APPWRITE_USER_COLLECTION_ID");
const bankCollectionId = () =>
  requireConfig(BANK_COLLECTION_ID, "APPWRITE_BANK_COLLECTION_ID");

export type InternalUser = User & {
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  dwollaCustomerId: string;
  dwollaCustomerUrl: string;
};

export type InternalBank = Bank & {
  userId: string | InternalUser;
};

export const relationId = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "$id" in value) {
    return String((value as { $id: unknown }).$id);
  }
  return "";
};

export const toPublicUser = (user: InternalUser): User => ({
  $id: user.$id,
  userId: user.userId,
  email: user.email,
  firstName: user.firstName,
  lastName: user.lastName,
});

export const getUserDocumentByAuthId = async (authUserId: string) => {
  const { database } = await createAdminClient();
  const result = await database.listDocuments(
    databaseId(),
    userCollectionId(),
    [Query.equal("userId", [authUserId]), Query.limit(1)]
  );

  return (result.documents[0] as unknown as InternalUser | undefined) ?? null;
};

export const getUserDocumentById = async (documentId: string) => {
  const { database } = await createAdminClient();
  try {
    return (await database.getDocument(
      databaseId(),
      userCollectionId(),
      documentId
    )) as unknown as InternalUser;
  } catch {
    return null;
  }
};

export const requireCurrentUser = async () => {
  const { account } = await createSessionClient();
  const authUser = await account.get();
  const user = await getUserDocumentByAuthId(authUser.$id);

  if (!user) throw new Error("Authenticated user profile not found");
  return user;
};

export const createUserDocument = async (
  data: Omit<InternalUser, "$id">
) => {
  const { database } = await createAdminClient();
  return (await database.createDocument(
    databaseId(),
    userCollectionId(),
    ID.unique(),
    data
  )) as unknown as InternalUser;
};

export const getBankDocumentsForUser = async (userDocumentId: string) => {
  const { database } = await createAdminClient();
  const result = await database.listDocuments(
    databaseId(),
    bankCollectionId(),
    [Query.equal("userId", [userDocumentId]), Query.limit(100)]
  );

  return result.documents as unknown as InternalBank[];
};

export const getBankDocumentById = async (documentId: string) => {
  const { database } = await createAdminClient();
  try {
    return (await database.getDocument(
      databaseId(),
      bankCollectionId(),
      documentId
    )) as unknown as InternalBank;
  } catch {
    return null;
  }
};

export const requireOwnedBank = async (
  documentId: string,
  userDocumentId: string
) => {
  const bank = await getBankDocumentById(documentId);
  if (!bank || relationId(bank.userId) !== userDocumentId) {
    throw new Error("Bank account not found");
  }
  return bank;
};

export const getBankDocumentByShareId = async (sharableId: string) => {
  const { database } = await createAdminClient();
  const result = await database.listDocuments(
    databaseId(),
    bankCollectionId(),
    [Query.equal("sharableId", [sharableId]), Query.limit(1)]
  );

  return (result.documents[0] as unknown as InternalBank | undefined) ?? null;
};

export const createBankDocument = async (data: {
  userId: string;
  bankId: string;
  accountId: string;
  accessToken: string;
  fundingSourceUrl: string;
  sharableId: string;
}) => {
  const { database } = await createAdminClient();
  return database.createDocument(
    databaseId(),
    bankCollectionId(),
    ID.unique(),
    data
  );
};
