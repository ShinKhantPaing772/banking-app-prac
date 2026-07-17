import BankCard from "@/components/BankCard";
import HeaderBox from "@/components/HeaderBox";
import { getAccounts } from "@/lib/actions/bank.actions";
import { getLoggedInUser } from "@/lib/actions/user.actions";
import React from "react";

const MyBanks = async () => {
  const loggedIn = await getLoggedInUser();

  if (!loggedIn) return null;
  const accounts = await getAccounts();
  return (
    <section className="flex">
      <div className="my-banks">
        <HeaderBox
          title="My Bank Accounts"
          subtext="Manage your bank activities"
        />
        <div className="space-y-4">
          <h2 className="header-2">Your Cards</h2>
        </div>
        <div className="flex flex-wrap gap-6">
          {accounts.data.length > 0 ? (
            accounts.data.map((a: Account) => (
              <BankCard
                key={a.id}
                account={a}
                userName={loggedIn.firstName}
              />
            ))
          ) : (
            <p className="rounded-xl border border-gray-200 p-6 text-gray-600">
              No connected bank accounts yet.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default MyBanks;
