"use server";

import { CountryCode } from "plaid";
import { z } from "zod";

import { plaidClient } from "../plaid";
import {
  getBankDocumentsForUser,
  requireCurrentUser,
  requireOwnedBank,
  type InternalBank,
} from "../server/repositories";
import { parseStringify } from "../utils";
import { getTransactionsByBankId } from "./transaction.actions";

const bankIdSchema = z.string().min(1).max(64);

const getInstitution = async (institutionId: string) => {
  const response = await plaidClient.institutionsGetById({
    institution_id: institutionId,
    country_codes: [CountryCode.Us],
  });
  return response.data.institution;
};

const getPlaidAccount = async (bank: InternalBank) => {
  const response = await plaidClient.accountsGet({
    access_token: bank.accessToken,
  });
  const account = response.data.accounts.find(
    (candidate) => candidate.account_id === bank.accountId
  );

  if (!account) throw new Error("Linked Plaid account no longer exists");
  const institutionId = response.data.item.institution_id;
  if (!institutionId) throw new Error("Plaid institution is unavailable");
  const institution = await getInstitution(institutionId);

  return {
    id: account.account_id,
    availableBalance: account.balances.available ?? account.balances.current ?? 0,
    currentBalance: account.balances.current ?? 0,
    institutionId: institution.institution_id,
    name: account.name,
    officialName: account.official_name ?? account.name,
    mask: account.mask ?? "",
    type: String(account.type),
    subtype: String(account.subtype ?? "account"),
    appwriteItemId: bank.$id,
    sharableId: bank.sharableId,
  } satisfies Account;
};

export const getAccounts = async () => {
  const user = await requireCurrentUser();
  const banks = await getBankDocumentsForUser(user.$id);

  const settled = await Promise.allSettled(banks.map(getPlaidAccount));
  const accounts = settled.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : []
  );
  const totalCurrentBalance = accounts.reduce(
    (total, account) => total + account.currentBalance,
    0
  );

  return parseStringify({
    data: accounts,
    totalBanks: accounts.length,
    totalCurrentBalance,
    unavailableBanks: settled.length - accounts.length,
  });
};

export const getAccount = async ({ appwriteItemId }: getAccountProps) => {
  const parsedId = bankIdSchema.parse(appwriteItemId);
  const user = await requireCurrentUser();
  const bank = await requireOwnedBank(parsedId, user.$id);
  const account = await getPlaidAccount(bank);
  const transferData = await getTransactionsByBankId({ bankId: bank.$id });

  const transferTransactions: Transaction[] = transferData.documents.map(
    (transferData) => ({
      id: transferData.$id,
      $id: transferData.$id,
      name: transferData.name || "Transfer",
      amount: Math.abs(Number(transferData.amount) || 0),
      date: transferData.$createdAt,
      paymentChannel: transferData.channel || "online",
      category: transferData.category || "Transfer",
      type: transferData.senderBankId === bank.$id ? "debit" : "credit",
      pending:
        transferData.status === "Processing" ||
        transferData.status === "Submitted",
      status: transferData.status || "Success",
    })
  );

  const plaidTransactions = await getTransactions({
    accessToken: bank.accessToken,
    accountId: bank.accountId,
  });
  const transactions = [...plaidTransactions, ...transferTransactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return parseStringify({ data: account, transactions });
};

const getTransactions = async ({
  accessToken,
  accountId,
}: getTransactionsProps) => {
  let cursor: string | undefined;
  let hasMore = true;
  const transactions = new Map<string, Transaction>();

  try {
    while (hasMore) {
      const response = await plaidClient.transactionsSync({
        access_token: accessToken,
        ...(cursor ? { cursor } : {}),
        count: 500,
      });
      const data = response.data;

      for (const transaction of [...data.added, ...data.modified]) {
        if (transaction.account_id !== accountId) continue;
        transactions.set(transaction.transaction_id, {
          id: transaction.transaction_id,
          name: transaction.merchant_name || transaction.name,
          paymentChannel: transaction.payment_channel,
          type: transaction.amount > 0 ? "debit" : "credit",
          accountId: transaction.account_id,
          amount: Math.abs(transaction.amount),
          pending: transaction.pending,
          status: transaction.pending ? "Processing" : "Success",
          category: transaction.category?.[0] || "Other",
          date: transaction.date,
          image: transaction.logo_url || "",
        });
      }

      for (const removed of data.removed) {
        transactions.delete(removed.transaction_id);
      }

      cursor = data.next_cursor;
      hasMore = data.has_more;
    }
  } catch (error) {
    const errorCode = (
      error as { response?: { data?: { error_code?: string } } }
    ).response?.data?.error_code;
    if (errorCode === "PRODUCT_NOT_READY") return [];
    throw error;
  }

  return Array.from(transactions.values());
};
