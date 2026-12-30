"use client";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { findQuestions, OPEN, QUESTIONS, type GroupId, type Question, type VisualId } from "./data";

const text = t.pages.savollar;
const GROUPS = Object.keys(text.groups) as GroupId[];

/** The question field is the page: typing narrows the list under it. Without JavaScript the whole list is there. */
export function Finder({ visuals, boards }: { visuals: Record<VisualId, ReactNode>; boards: ReactNode }) {
  const results = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const id = useId();
  const found = findQuestions(query);
  const filtered = found !== QUESTIONS;
  // The list narrows while typing. The button puts the phone keyboard away and shows what was found.
  const show = (event: FormEvent) => {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    results.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <>
      <div className="page-x pb-10 pt-8 md:pb-14 md:pt-12">
        <h1>
          <label htmlFor={id} className="block text-title">
            {text.title}
          </label>
        </h1>
        <form role="search" onSubmit={show} className="mt-4 flex items-end gap-4 border-b-4 border-graphite pb-3 focus-within:border-measure md:gap-8 md:pb-4">
          <input
            id={id}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text.placeholder}
            maxLength={60}
            autoComplete="off"
            enterKeyHint="search"
            className="display w-full min-w-0 appearance-none border-l-4 border-measure bg-transparent pl-3 text-[clamp(3rem,10vw,9.5rem)] leading-none placeholder:text-graphite/45 focus-visible:border-transparent focus-visible:outline-none md:pl-5 [&::-webkit-search-cancel-button]:hidden"
          />
          <Button type="submit" className="mb-1 min-h-13 shrink-0 px-5 text-lg md:mb-3 md:px-9">
            {text.find}
          </Button>
        </form>
        <div className="mt-6 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-2 text-lg">
          {filtered ? (
            <>
              <p role="status">{found.length > 0 ? text.found(found.length) : text.none}</p>
              <button type="button" onClick={() => setQuery("")} className="min-h-11 font-semibold underline underline-offset-4">
                {text.clear}
              </button>
            </>
          ) : (
            <nav aria-label={text.title} className="grid grid-cols-2 gap-x-8 sm:flex sm:flex-wrap">
              {GROUPS.map((group) => (
                <a key={group} href={`#${group}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-8 hover:decoration-graphite">
                  {text.groups[group]}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>
      <div ref={results} className="scroll-mt-4">
        {GROUPS.map((group) => {
          const questions = found.filter((question) => question.group === group);
          if (questions.length === 0) return null;
          const answers = questions.map((question) => <Answer key={`${question.id}-${filtered}`} question={question} open={filtered || OPEN.has(question.id)} visuals={visuals} />);
          const title = <h2 className="text-title">{text.groups[group]}</h2>;
          // Found answers stand in one quiet list. The whole page gives each group its own shape.
          if (filtered)
            return (
              <section key={group} className="page-x max-w-5xl py-8 md:ml-0 md:max-w-5xl">
                {title}
                <div className="mt-5 border-t border-graphite">{answers}</div>
              </section>
            );
          if (group === "size")
            return (
              <section key={group} id={group} className="page-x scroll-mt-4 py-14 md:py-24">
                {title}
                <div className="mt-6 border-t border-graphite md:mt-10">{answers[0]}</div>
                <div className="grid gap-x-16 md:grid-cols-3">{answers.slice(1)}</div>
              </section>
            );
          if (group === "material")
            return (
              <section key={group} id={group} className="scroll-mt-4 bg-[#c9a793]">
                {boards}
                <div className="bg-paper-deep">
                  <div className="page-x grid gap-x-16 gap-y-6 py-14 md:grid-cols-[1fr_2.4fr] md:py-20">
                    {title}
                    <div className="border-t border-graphite">{answers}</div>
                  </div>
                </div>
              </section>
            );
          return (
            <section key={group} id={group} className={cx("scroll-mt-4", group === "price" ? "bg-paper-deep" : "bg-paper")}>
              <div className={cx("page-x grid gap-x-16 gap-y-8 py-14 md:py-20", group === "price" ? "lg:grid-cols-[1fr_2.4fr]" : "lg:grid-cols-[1.6fr_1fr]")}>
                <div className={group === "price" ? undefined : "lg:order-2"}>{title}</div>
                <div className="border-t border-graphite">{answers}</div>
              </div>
            </section>
          );
        })}
      </div>
      <section className="bg-graphite text-paper">
        <div className="page-x flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 md:py-28">
          <p className="display max-w-[16ch] text-poster leading-[0.95]">{text.last}</p>
          <ButtonLink href={`${PAGES.contact.href}#yozish`} tone="light" className="min-h-13 px-7 text-lg">
            {text.ask}
          </ButtonLink>
        </div>
      </section>
    </>
  );
}

function Answer({ question: { id, q, a, visual, link }, open, visuals }: { question: Question; open: boolean; visuals: Record<VisualId, ReactNode> }) {
  const page = link ? PAGES[link.page] : null;
  return (
    <details id={id} open={open} className="group border-b border-graphite/25 scroll-mt-4">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-xl font-semibold md:py-6 md:text-2xl [&::-webkit-details-marker]:hidden">
        <h3 className="text-[length:inherit] leading-snug">{q}</h3>
        <svg aria-hidden viewBox="0 0 24 24" className="mt-1 size-6 shrink-0 stroke-graphite" strokeWidth="2" fill="none">
          <path d="M3 12h18" />
          <path d="M12 3v18" className="group-open:hidden" />
        </svg>
      </summary>
      <div className={cx("pb-9", visual === "sheet" && "gap-x-16 lg:grid lg:grid-cols-[1fr_2.1fr]")}>
        <p className="max-w-[62ch] text-lg">{a}</p>
        {visual ? <div className={visual === "sheet" ? "max-lg:mt-8" : "mt-8"}>{visuals[visual]}</div> : null}
        {page?.ready ? (
          <Link href={page.href} className="mt-5 inline-flex min-h-11 items-center text-lg font-semibold underline decoration-2 underline-offset-4">
            {link!.text}
          </Link>
        ) : null}
      </div>
    </details>
  );
}
