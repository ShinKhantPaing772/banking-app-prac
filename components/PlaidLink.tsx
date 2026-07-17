"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Button } from "./ui/button";
import {
  PlaidLinkOnSuccess,
  PlaidLinkOptions,
  usePlaidLink,
} from "react-plaid-link";
import { useRouter } from "next/navigation";
import {
  createLinkToken,
  exchangePublicToken,
} from "@/lib/actions/user.actions";
import Image from "next/image";

const PlaidLink = ({ variant }: PlaidLinkProps) => {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    const getLinkToken = async () => {
      const result = await createLinkToken();
      if (!result.success) {
        setError(result.error);
        return;
      }
      setToken(result.linkToken);
    };
    getLinkToken();
  }, []);

  const onSuccess = useCallback<PlaidLinkOnSuccess>(
    async (public_token: string) => {
      setIsConnecting(true);
      setError("");
      const result = await exchangePublicToken(public_token);
      setIsConnecting(false);

      if (!result.success) {
        setError(result.error);
        return;
      }

      router.push("/");
      router.refresh();
    },
    [router]
  );

  const config: PlaidLinkOptions = {
    token,
    onSuccess,
  };

  const { open, ready } = usePlaidLink(config);

  return (
    <div className="flex flex-col gap-2">
      {variant === "primary" ? (
        <Button
          onClick={() => open()}
          disabled={!ready || isConnecting}
          className="plaidlink-primary"
        >
          {isConnecting ? "Connecting..." : "Connect Bank"}
        </Button>
      ) : variant === "ghost" ? (
        <Button
          variant="ghost"
          className="plaidlink-ghost"
          onClick={() => open()}
          disabled={!ready || isConnecting}
        >
          <Image
            src="/icons/connect-bank.svg"
            alt="Connect Bank"
            width={24}
            height={24}
          />
          <p className="hidden text-[16px] font-semibold text-black-2 xl:block">
            Connect Bank
          </p>
        </Button>
      ) : (
        <Button
          className="plaidlink-default"
          onClick={() => open()}
          disabled={!ready || isConnecting}
        >
          <Image
            src="/icons/connect-bank.svg"
            alt="Connect Bank"
            width={24}
            height={24}
          />
          <p className="text-[16px] font-semibold text-black-2">Connect Bank</p>
        </Button>
      )}
      {error && (
        <p role="alert" className="text-12 max-w-56 text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default PlaidLink;
