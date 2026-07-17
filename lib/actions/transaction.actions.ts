import "server-only";

import { ID, Query } from "node-appwrite";

import { createAdminClient } from "../server/appwrite";

const {
  APPWRITE_DATABASE_ID: DATABASE_ID,
  APPWRITE_TRANSACTION_COLLECTION_ID: TRANSACTION_COLLECTION_ID,
} = process.env;

const config = () => {
  if (!DATABASE_ID || !TRANSACTION_COLLECTION_ID) {
    throw new Error("Appwrite transaction collection is not configured");
  }
  return { databaseId: DATABASE_ID, collectionId: TRANSACTION_COLLECTION_ID };
};

export const createTransaction = async (
  transaction: CreateTransactionProps
) => {
  const { database } = await createAdminClient();
  const { databaseId, collectionId } = config();
  return database.createDocument(databaseId, collectionId, ID.unique(), {
    channel: "online",
    category: "Transfer",
    ...transaction,
  });
};

export const updateTransaction = async (
  documentId: string,
  data: { status: TransferStatus; transferUrl?: string }
) => {
  const { database } = await createAdminClient();
  const { databaseId, collectionId } = config();
  return database.updateDocument(databaseId, collectionId, documentId, data);
};

export const getTransactionByRequestId = async (requestId: string) => {
  const { database } = await createAdminClient();
  const { databaseId, collectionId } = config();
  const result = await database.listDocuments(databaseId, collectionId, [
    Query.equal("requestId", [requestId]),
    Query.limit(1),
  ]);
  return result.documents[0] ?? null;
};

export const getTransactionsByBankId = async ({
  bankId,
}: getTransactionsByBankIdProps) => {
  const { database } = await createAdminClient();
  const { databaseId, collectionId } = config();
  const [senderTransactions, receiverTransactions] = await Promise.all([
    database.listDocuments(databaseId, collectionId, [
      Query.equal("senderBankId", [bankId]),
      Query.limit(100),
    ]),
    database.listDocuments(databaseId, collectionId, [
      Query.equal("receiverBankId", [bankId]),
      Query.limit(100),
    ]),
  ]);

  return {
    total: senderTransactions.total + receiverTransactions.total,
    documents: [
      ...senderTransactions.documents,
      ...receiverTransactions.documents,
    ],
  };
};
