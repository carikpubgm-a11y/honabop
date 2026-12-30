"use client";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { findQuestions, QUESTIONS, type GroupId, type Question, type VisualId } from "./data";

const text = t.pages.savollar;
const GROUPS = Object.keys(text.groups) as GroupId[];

/** The question field is the page: typing narrows the list under it. Without JavaScript the whole list is there. */
export function Finder({ visuals }: { visuals: Record<VisualId, ReactNode> }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const found = findQuestions(query);
  const filtered = found !== QUESTIONS;
  return (
    <>
      <div className="page-x pb-16 pt-10 md:pb-24 md:pt-16">
        <h1>
          <label htmlFor={id} className="block text-title">
            {text.title}
          </label>
        </h1>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={text.placeholder}
          maxLength={60}
          autoComplete="off"
          className="display mt-4 w-full appearance-none border-b-4 border-graphite bg-transparent pb-3 text-[clamp(3rem,11vw,11rem)] leading-none placeholder:text-graphite/20 focus-visible:border-measure focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <div className="mt-6 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-2 text-lg">
          {filtered ? (
            <>
              <p role="status">{found.length > 0 ? text.found(found.length) : text.none}</p>
              <button type="button" onClick={() => setQuery("")} className="min-h-11 font-semibold underline underline-offset-4">
                {text.clear}
              </button>
            </>
          ) : (
            <nav aria-label={text.title} className="flex flex-wrap gap-x-8">
              {GROUPS.map((group) => (
                <a key={group} href={`#${group}`} className="inline-flex min-h-11 items-center font-semibold underline decoration-line decoration-2 underline-offset-8 hover:decoration-graphite">
                  {text.groups[group]}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>
      {GROUPS.map((group, i) => {
        const questions = found.filter((question) => question.group === group);
        if (questions.length === 0) return null;
        return (
          <section key={group} id={group} className={cx("scroll-mt-4", i % 2 === 0 ? "bg-paper-deep" : "bg-paper")}>
            <div className="page-x grid gap-x-16 gap-y-8 py-14 lg:grid-cols-[1fr_2.4fr] md:py-20">
              <h2 className="text-title lg:sticky lg:top-8 lg:self-start">{text.groups[group]}</h2>
              <div className="border-t border-graphite">
                {questions.map((question, index) => (
                  <Answer key={`${question.id}-${filtered}`} question={question} open={filtered || index === 0} visuals={visuals} />
                ))}
              </div>
            </div>
          </section>
        );
      })}
      <section className="bg-graphite text-paper">
        <div className="page-x flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 md:py-28">
          <p className="display max-w-[16ch] text-poster">{text.last}</p>
          <ButtonLink href={PAGES.contact.href} tone="light" className="min-h-13 px-7 text-lg">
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
        <h3 className="text-[length:inherit]">{q}</h3>
        <svg aria-hidden viewBox="0 0 24 24" className="mt-1 size-6 shrink-0 stroke-graphite" strokeWidth="2" fill="none">
          <path d="M3 12h18" />
          <path d="M12 3v18" className="group-open:hidden" />
        </svg>
      </summary>
      <div className="pb-9">
        <p className="max-w-[62ch] text-lg">{a}</p>
        {visual ? <div className="mt-8">{visuals[visual]}</div> : null}
        {page?.ready ? (
          <Link href={page.href} className="mt-5 inline-flex min-h-11 items-center text-lg font-semibold underline decoration-2 underline-offset-4">
            {link!.text}
          </Link>
        ) : null}
      </div>
    </details>
  );
}
