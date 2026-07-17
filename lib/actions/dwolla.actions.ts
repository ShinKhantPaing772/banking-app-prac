import "server-only";

import { Client } from "dwolla-v2";

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const getEnvironment = (): "production" | "sandbox" => {
  if (process.env.DWOLLA_ENV === "production") return "production";
  if (process.env.DWOLLA_ENV === "sandbox") return "sandbox";
  throw new Error("DWOLLA_ENV must be either sandbox or production");
};

const dwollaClient = new Client({
  environment: getEnvironment(),
  key: requiredEnv("DWOLLA_KEY"),
  secret: requiredEnv("DWOLLA_SECRET"),
});

export const createFundingSource = async (
  options: CreateFundingSourceOptions
) => {
  const response = await dwollaClient.post(
    `customers/${options.customerId}/funding-sources`,
    {
      name: options.fundingSourceName,
      plaidToken: options.plaidToken,
      _links: options._links,
    }
  );
  return response.headers.get("location");
};

export const createOnDemandAuthorization = async () => {
  const response = await dwollaClient.post("on-demand-authorizations");
  return response.body._links;
};

export const createDwollaCustomer = async (
  newCustomer: NewDwollaCustomerParams
) => {
  const response = await dwollaClient.post("customers", newCustomer);
  return response.headers.get("location");
};

export const createDwollaTransfer = async ({
  sourceFundingSourceUrl,
  destinationFundingSourceUrl,
  amount,
  idempotencyKey,
}: TransferParams) => {
  const response = await dwollaClient.post(
    "transfers",
    {
      _links: {
        source: { href: sourceFundingSourceUrl },
        destination: { href: destinationFundingSourceUrl },
      },
      amount: { currency: "USD", value: amount },
    },
    { "Idempotency-Key": idempotencyKey }
  );
  return response.headers.get("location");
};

export const addFundingSource = async ({
  dwollaCustomerId,
  processorToken,
  bankName,
}: AddFundingSourceParams) => {
  const authorizationLinks = await createOnDemandAuthorization();
  return createFundingSource({
    customerId: dwollaCustomerId,
    fundingSourceName: bankName,
    plaidToken: processorToken,
    _links: authorizationLinks,
  });
};
