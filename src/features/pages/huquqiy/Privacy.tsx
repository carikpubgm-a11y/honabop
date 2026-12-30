import { SiteFooter, SiteHeader } from "@/components/site";
import { ButtonLink } from "@/components/ui";
import type { FurnitureSpec } from "@/lib/contracts";
import { dataMode } from "@/lib/data/mode";
import { buildFurniture, quote, samplePriceList } from "@/lib/engine";
import { formatMm, formatNumber, formatSom } from "@/lib/format";
import { t } from "@/lib/i18n";
import { PAGES } from "@/lib/site-map";
import { Device } from "./Device";
import { Eyes } from "./Eyes";
import { LawyerMark } from "./Lawyer";

const text = t.pages.maxfiylik;
const now = dataMode === "demo" ? text.now.demo : text.now.live;
/** The same switch as the constructor: without a key its helper never leaves the browser. */
const claude = Boolean(process.env.ANTHROPIC_API_KEY);
const SPEC: FurnitureSpec = { width: 1800, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding" };

export function PrivacyPage() {
  const { total } = quote(buildFurniture(SPEC), samplePriceList(), { tier: "economy", variant: 1 });
  return (
    <>
      <SiteHeader />
      <main id="main">
        <div className="page-x pb-20 pt-12 md:pb-28 md:pt-20">
          <h1>
            <span className="block text-title">{text.title}</span>
            <span className="mt-4 block text-[clamp(4rem,25vw,6rem)] md:text-[clamp(6rem,16vw,15rem)] leading-[0.82]">{now.big}</span>
          </h1>
          <div className="mt-10 grid gap-x-16 gap-y-10 md:mt-14 md:grid-cols-2">
            <p className="max-w-[38ch] text-xl md:text-2xl md:leading-snug">{claude ? `${now.text} ${text.now.assistant}` : now.text}</p>
            <LawyerMark className="md:justify-self-end" />
          </div>
        </div>
        <section className="bg-paper-deep py-20 md:py-28">
          <div className="page-x">
            <h2 className="max-w-[16ch] text-poster leading-[0.95]">{text.eyes.title}</h2>
            <p className="mb-10 mt-6 max-w-[50ch] text-lg md:mb-14">{text.eyes.text}</p>
            <Eyes size={`${formatNumber(SPEC.width)} × ${formatNumber(SPEC.height)} × ${formatMm(SPEC.depth)}`} price={`${formatSom(total)}, ${t.common.samplePrice}`} />
          </div>
        </section>
        <section className="bg-graphite py-20 text-paper md:py-28">
          <div className="page-x grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="text-title">{text.device.title}</h2>
              <p className="mt-5 max-w-[36ch] text-lg">{text.device.text}</p>
            </div>
            <Device />
          </div>
        </section>
        <section className="page-x py-20 md:py-28">
          <h2 className="text-title">{text.table.title}</h2>
          <p className="mt-5 max-w-[56ch] text-lg">{text.table.text}</p>
          <Table />
        </section>
        <section className="bg-oak-pale">
          <div className="page-x grid gap-x-16 gap-y-14 py-20 md:py-28 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <h2 className="max-w-[12ch] text-poster leading-[0.95]">{text.rest.title}</h2>
              <p className="mt-6 max-w-[46ch] text-xl">{text.rest.text}</p>
              {PAGES.contact.ready ? (
                <ButtonLink href={`${PAGES.contact.href}#yozish`} className="mt-8 min-h-13 px-7 text-lg">
                  {text.rest.contact}
                </ButtonLink>
              ) : null}
            </div>
            <dl className="grid content-end gap-8 lg:border-l lg:border-graphite/25 lg:pl-12">
              {text.rest.items.map(({ name, text: body }) => (
                <div key={name}>
                  <dt className="text-xl font-semibold">{name}</dt>
                  <dd className="mt-2 max-w-[46ch] text-lg">{body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

/** A table on wide screens, the same rows one under another on a phone. */
function Table() {
  const [what, ...rest] = text.table.head;
  return (
    <table className="mt-10 w-full text-left max-md:block md:mt-14 md:text-lg">
      <thead className="max-md:sr-only">
        <tr className="border-b-2 border-graphite align-bottom">
          {[what, ...rest].map((name) => (
            <th key={name} scope="col" className="pb-3 pr-8 font-semibold">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-md:block">
        {text.table.rows.map(([name, ...cells]) => (
          <tr key={name} className="border-b border-line align-top max-md:block max-md:py-6">
            <th scope="row" className="w-[26%] font-semibold max-md:block max-md:w-auto max-md:text-xl md:py-5 md:pr-8">
              {name}
            </th>
            {cells.map((cell, i) => (
              <td key={i} className="max-md:mt-3 max-md:block md:py-5 md:pr-8">
                <span className="block text-graphite-soft md:hidden">{rest[i]}</span>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
