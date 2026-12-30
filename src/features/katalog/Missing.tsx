import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink } from "@/components/ui";

export function Missing({ title, text, action, href }: { title: string; text: string; action: string; href: string }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page-x grid min-h-[70svh] content-center justify-items-start gap-5 py-16">
        <h1 className="text-poster">{title}</h1>
        <p className="max-w-[46ch] text-lg">{text}</p>
        <ButtonLink href={href}>{action}</ButtonLink>
      </main>
      <SiteFooter />
    </>
  );
}
