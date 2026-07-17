import "server-only";

import { Client, Account, Databases, Users } from "node-appwrite";
import { cookies } from "next/headers";

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

export async function createSessionClient() {
  const client = new Client()
    .setEndpoint(requiredEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT"))
    .setProject(requiredEnv("NEXT_PUBLIC_APPWRITE_PROJECT"));

  const cookieStore = await cookies();
  const session = cookieStore.get("appwrite-session");
  if (!session || !session.value) {
    throw new Error("No session");
  }

  client.setSession(session.value);

  return {
    get account() {
      return new Account(client);
    },
  };
}

export async function createAdminClient() {
  const client = new Client()
    .setEndpoint(requiredEnv("NEXT_PUBLIC_APPWRITE_ENDPOINT"))
    .setProject(requiredEnv("NEXT_PUBLIC_APPWRITE_PROJECT"))
    .setKey(requiredEnv("NEXT_APPWRITE_KEY"));

  return {
    get account() {
      return new Account(client);
    },
    get database() {
      return new Databases(client);
    },
    get users() {
      return new Users(client);
    },
  };
}
