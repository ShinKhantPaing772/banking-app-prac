"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

import { Button } from "@/components/ui/button";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex size-full items-center justify-center p-6">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <h1 className="text-24 font-semibold text-gray-900">
          We couldn&apos;t load your banking data
        </h1>
        <p className="text-gray-600">
          The connection may be temporarily unavailable. Your transfer data has
          not been changed.
        </p>
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
