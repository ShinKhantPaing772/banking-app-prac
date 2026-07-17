import "server-only";

import { Configuration, PlaidApi, PlaidEnvironments } from "plaid";

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const getPlaidEnvironment = () => {
  const environment = process.env.PLAID_ENV || "sandbox";
  if (!(environment in PlaidEnvironments)) {
    throw new Error("PLAID_ENV must be sandbox, development, or production");
  }
  return PlaidEnvironments[environment as keyof typeof PlaidEnvironments];
};

const configuration = new Configuration({
  basePath: getPlaidEnvironment(),
  baseOptions: {
    headers: {
      "PLAID-CLIENT-ID": requiredEnv("PLAID_CLIENT_ID"),
      "PLAID-SECRET": requiredEnv("PLAID_SECRET"),
    },
  },
});

export const plaidClient = new PlaidApi(configuration);
