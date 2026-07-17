# Horizon Banking — Practice Project

Horizon is a full-stack banking practice project for learning how to connect US bank accounts, display balances and transaction activity, and submit account-to-account transfers through Dwolla.

> [!IMPORTANT]
> This project is for education and portfolio demonstration only. It is not a real bank or a production financial service. Use only sandbox credentials and fictional identity, banking, and payment information.

It uses Appwrite for authentication and application records, Plaid for live bank data, Dwolla for ACH funding sources and transfers, and Sentry for optional error monitoring. The default configuration is intended for Plaid and Dwolla sandbox use.

## Features

- Email/password signup and session-based authentication
- Dwolla customer provisioning during signup
- Bank linking with Plaid Link
- Live account balances, institution details, and masked account numbers
- Plaid transaction history with cursor pagination
- Combined balances and activity across linked banks
- Bank-specific transaction filtering and pagination
- Random share IDs for identifying recipient accounts
- Server-validated, idempotent Dwolla transfer submission
- Responsive desktop and mobile navigation
- Empty, loading, validation, and error states
- Optional Sentry server, edge, client, replay, and navigation monitoring

## How it works

1. Signup creates an Appwrite auth account, a Dwolla customer, and an application user document. Date of birth and SSN are sent directly to Dwolla and are not stored in Appwrite.
2. Plaid Link requests the Auth and Transactions products for a US institution.
3. The server exchanges the Plaid public token, creates a Dwolla processor token and funding source, and stores the private bank connection in Appwrite.
4. Authenticated pages retrieve balances and account details from Plaid. Transaction Sync follows every cursor page and is merged with transfers recorded by Horizon.
5. A transfer verifies the signed-in user, source-bank ownership, recipient email and share ID, amount, and canonical Dwolla funding-source URLs on the server.
6. Horizon creates a transaction record before calling Dwolla and uses a client-generated UUID as both the database idempotency key and Dwolla `Idempotency-Key`. Safe retries must match the original transfer details.
7. A transfer is shown as `Submitted` when Dwolla accepts it. This does not mean the ACH transfer has settled.

Plaid access tokens, Dwolla identifiers, and Appwrite administration credentials remain in server-only modules. Client components receive only public user and account view models.

## Application pages

| Route | Purpose |
| --- | --- |
| `/sign-up` | Register and provision a Dwolla customer |
| `/sign-in` | Sign in to an existing account |
| `/` | View total balance, banks, recent transactions, and categories |
| `/my-banks` | View linked bank cards and copy recipient share IDs |
| `/transaction-history` | Browse a selected bank's paginated activity |
| `/payment-transfer` | Submit a transfer to another Horizon-linked account |

The root layout redirects unauthenticated users to `/sign-in`.

## Tech stack

- Next.js 15 App Router and Server Actions
- React 19 and TypeScript
- Tailwind CSS and Radix UI
- Appwrite authentication and databases
- Plaid Link, Auth, Accounts, Institutions, and Transactions Sync
- Dwolla customers, funding sources, and transfers
- Chart.js, React Hook Form, and Zod
- Sentry for optional observability
- Vitest for validation and security regression tests

## Getting started

### Prerequisites

- Node.js 20.19+, 22.13+, or 24+
- npm
- An Appwrite project
- Plaid credentials with the Dwolla integration enabled
- A Dwolla account in the matching environment

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```env
# Appwrite
NEXT_PUBLIC_APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
NEXT_PUBLIC_APPWRITE_PROJECT=
NEXT_APPWRITE_KEY=
APPWRITE_DATABASE_ID=
APPWRITE_USER_COLLECTION_ID=
APPWRITE_BANK_COLLECTION_ID=
APPWRITE_TRANSACTION_COLLECTION_ID=

# Plaid: sandbox, development, or production
PLAID_CLIENT_ID=
PLAID_SECRET=
PLAID_ENV=sandbox

# Dwolla: sandbox or production
DWOLLA_KEY=
DWOLLA_SECRET=
DWOLLA_ENV=sandbox

# Sentry (optional)
NEXT_PUBLIC_SENTRY_DSN=
SENTRY_ORG=
SENTRY_PROJECT=
SENTRY_AUTH_TOKEN=
```

The Appwrite API key needs user-management and database read/write scopes. Sentry is disabled when `NEXT_PUBLIC_SENTRY_DSN` is empty; source maps are uploaded only when both `CI` and `SENTRY_AUTH_TOKEN` are set.

Never commit a populated `.env` or `.env.local` file.

### 3. Configure Appwrite

Create the following collections and attributes. Names must match exactly.

#### Users

| Attribute | Suggested type | Notes |
| --- | --- | --- |
| `userId` | string | Appwrite auth user ID; unique and indexed |
| `firstName`, `lastName` | string | Public profile names |
| `email` | email or string | Normalize to lowercase; unique recommended |
| `address`, `city`, `state`, `postalCode` | string | Dwolla onboarding profile |
| `dwollaCustomerId` | string | Private server-side value |
| `dwollaCustomerUrl` | URL or string | Private server-side value |

Do not create `dob` or `ssn` attributes. Horizon does not persist those values.

#### Banks

| Attribute | Suggested type | Notes |
| --- | --- | --- |
| `userId` | relationship or string | References a Users document; indexed |
| `bankId` | string | Plaid Item ID |
| `accountId` | string | Plaid Account ID |
| `accessToken` | string | Private Plaid access token |
| `fundingSourceUrl` | URL or string | Dwolla funding-source URL |
| `sharableId` | string | Random UUID; unique index required |

#### Transactions

| Attribute | Suggested type | Notes |
| --- | --- | --- |
| `requestId` | string | UUID idempotency key; unique index required |
| `name` | string | Transfer note or `Transfer` |
| `amount` | string | Decimal USD value |
| `senderId`, `receiverId` | relationship or string | Users document IDs |
| `senderBankId`, `receiverBankId` | string | Banks document IDs; index each field |
| `email` | email or string | Recipient email used for verification |
| `channel` | string | Created as `online` |
| `category` | string | Created as `Transfer` |
| `status` | enum or string | `Processing`, `Submitted`, `Success`, or `Failed` |
| `transferUrl` | URL or string | Optional Dwolla transfer URL |

Recommended indexes are:

- Users: unique `userId`
- Banks: key `userId`, unique `sharableId`
- Transactions: unique `requestId`, key `senderBankId`, key `receiverBankId`

The application performs authorization in authenticated server code and accesses these collections with the Appwrite API key. Do not grant direct client write access to private bank or transaction fields.

### 4. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). In Plaid Sandbox, use a supported test institution and its documented test credentials.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint with zero warnings allowed |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm test` | Run the Vitest regression suite |

## Existing-installation migration

Before deploying this version against an older Appwrite schema:

1. Back up the database.
2. Remove stored `dob` and `ssn` values and make those attributes non-required or delete them.
3. Add `requestId`, `status`, and `transferUrl` to Transactions. For existing documents, add/backfill optional attributes before enforcing required fields or unique indexes.
4. Add the indexes listed above. Transfer retries are only concurrency-safe when `requestId` is unique.
5. Replace legacy bank share IDs with random UUIDs if they were derived from Plaid account IDs.
6. If a populated `.env` was ever committed, rotate every exposed Appwrite, Plaid, and Dwolla credential and purge the secret-bearing file from Git history.

Schema changes and credential rotation affect external services and are intentionally not performed by the application code.

## Current scope and limitations

- Plaid supports `sandbox`, `development`, and `production`, but linking is currently limited to US institutions.
- Each Plaid Item currently uses the first account returned by Plaid.
- Transaction Sync follows all cursor pages but does not persist its cursor, so history is rebuilt from Plaid on each request.
- A newly linked Item can temporarily show no Plaid transactions while the Transactions product initializes.
- Transfers require both users to have Horizon bank records with valid Dwolla funding sources.
- `Submitted` means Dwolla created the transfer. Settlement updates require Dwolla webhooks or status polling, which are not implemented.
- Production deployment still requires compliance review, fraud controls, rate limiting, identity policy, operational monitoring, and a webhook reconciliation flow.

## Project structure

```text
app/                  Next.js routes, layouts, and error handling
components/           Dashboard, banking, form, and UI components
constants/            Navigation and transaction display configuration
lib/actions/          Authenticated application server actions
lib/server/           Server-only Appwrite repositories and clients
lib/validation/       Shared Zod schemas and regression tests
public/icons/         Application artwork and icons
types/                Shared TypeScript declarations
```
