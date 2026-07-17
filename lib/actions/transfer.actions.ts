"use server";

import { revalidatePath } from "next/cache";

import { createDwollaTransfer } from "./dwolla.actions";
import {
  createTransaction,
  getTransactionByRequestId,
  updateTransaction,
} from "./transaction.actions";
import {
  getBankDocumentByShareId,
  getUserDocumentById,
  relationId,
  requireCurrentUser,
  requireOwnedBank,
} from "../server/repositories";
import {
  isDwollaFundingSourceUrl,
  sendTransferSchema,
} from "../validation/transfer";

export const sendTransfer = async (input: SendTransferInput) => {
  const parsed = sendTransferSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Invalid transfer details.",
    };
  }

  const data = parsed.data;
  try {
    const user = await requireCurrentUser();
    const senderBank = await requireOwnedBank(data.senderBankId, user.$id);
    const receiverBank = await getBankDocumentByShareId(data.sharableId);

    if (!receiverBank) {
      return { success: false as const, error: "Recipient account not found." };
    }
    if (receiverBank.$id === senderBank.$id) {
      return { success: false as const, error: "Choose a different recipient." };
    }

    const receiverId = relationId(receiverBank.userId);
    const receiver = await getUserDocumentById(receiverId);
    if (!receiver || receiver.email.toLowerCase() !== data.recipientEmail) {
      return {
        success: false as const,
        error: "Recipient email and share ID do not match.",
      };
    }

    if (
      !isDwollaFundingSourceUrl(senderBank.fundingSourceUrl) ||
      !isDwollaFundingSourceUrl(receiverBank.fundingSourceUrl)
    ) {
      throw new Error("Invalid funding source configuration");
    }

    const amount = Number(data.amount).toFixed(2);
    const transferName = data.note || "Transfer";
    let transaction = await getTransactionByRequestId(data.requestId);

    if (!transaction) {
      try {
        transaction = await createTransaction({
          requestId: data.requestId,
          name: transferName,
          amount,
          senderId: user.$id,
          senderBankId: senderBank.$id,
          receiverId,
          receiverBankId: receiverBank.$id,
          email: receiver.email,
          status: "Processing",
        });
      } catch {
        // A concurrent request may have created the unique idempotency record.
        transaction = await getTransactionByRequestId(data.requestId);
        if (!transaction) throw new Error("Unable to record transfer");
      }
    }

    const requestMatches =
      relationId(transaction.senderId) === user.$id &&
      transaction.senderBankId === senderBank.$id &&
      relationId(transaction.receiverId) === receiverId &&
      transaction.receiverBankId === receiverBank.$id &&
      String(transaction.email).toLowerCase() === receiver.email.toLowerCase() &&
      Number(transaction.amount).toFixed(2) === amount &&
      transaction.name === transferName;

    if (!requestMatches) {
      return { success: false as const, error: "Invalid transfer request." };
    }
    if (transaction.status === "Submitted" || transaction.status === "Success") {
      return { success: true as const };
    }

    let transferUrl: string | null = null;
    try {
      transferUrl = await createDwollaTransfer({
        sourceFundingSourceUrl: senderBank.fundingSourceUrl,
        destinationFundingSourceUrl: receiverBank.fundingSourceUrl,
        amount,
        idempotencyKey: data.requestId,
      });
      if (!transferUrl) throw new Error("Dwolla returned no transfer URL");

      await updateTransaction(transaction.$id, {
        status: "Submitted",
        transferUrl,
      });
    } catch {
      if (!transferUrl) {
        await updateTransaction(transaction.$id, { status: "Failed" });
      }
      throw new Error("Transfer could not be completed");
    }

    revalidatePath("/");
    revalidatePath("/transaction-history");
    return { success: true as const };
  } catch {
    return {
      success: false as const,
      error: "Transfer could not be completed. Please try again safely.",
    };
  }
};
