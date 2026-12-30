import { ButtonLink } from "@/components/ui";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto grid min-h-svh max-w-xl content-center justify-items-start gap-5 px-5 py-16">
      <h1 className="text-title">{t.common.notFoundTitle}</h1>
      <p className="text-graphite-soft">{t.common.notFoundText}</p>
      <ButtonLink href="/">{t.common.toHome}</ButtonLink>
    </main>
  );
}
