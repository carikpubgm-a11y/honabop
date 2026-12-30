"use client";

import { Button } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-5 px-5 py-16">
      <h1 className="text-title">{t.common.errorTitle}</h1>
      <p className="text-graphite-soft">{t.common.errorText}</p>
      <Button onClick={reset}>{t.common.retry}</Button>
    </main>
  );
}
