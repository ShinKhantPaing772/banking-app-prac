import HeaderBox from "@/components/HeaderBox";
import PaymentTransferForm from "@/components/PaymentTransferForm";
import { getAccounts } from "@/lib/actions/bank.actions";
import { getLoggedInUser } from "@/lib/actions/user.actions";
import PlaidLink from "@/components/PlaidLink";
import React from "react";

const Transfer = async () => {
  const loggedIn = await getLoggedInUser();
  if (!loggedIn) return null;
  const accounts = await getAccounts();
  const accountsData = accounts.data;
  return (
    <section className="payment-transfer">
      <HeaderBox
        title="Payment Transfer"
        subtext="Please provide details related to the payment transfer"
      />
      <section className="size-full pt-5">
        {accountsData.length > 0 ? (
          <PaymentTransferForm accounts={accountsData} />
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-xl border border-gray-200 p-6">
            <p className="text-gray-600">
              Connect a bank account before sending a transfer.
            </p>
            <PlaidLink variant="primary" />
          </div>
        )}
      </section>
    </section>
  );
};

export default Transfer;
