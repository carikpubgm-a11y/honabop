"use client";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

const text = t.pages.maxfiylik.eyes;
type Viewer = keyof typeof text.viewers;
type FieldName = keyof typeof text.fields;
const VIEWERS = Object.keys(text.viewers) as Viewer[];
const FIELDS = Object.keys(text.fields) as FieldName[];
/** The same rules as the server: the public link has no pictures, a stranger has no link. */
const sees = (viewer: Viewer, field: FieldName) => viewer === "maker" || viewer === "owner" || (viewer === "link" && field !== "photo");

/** One order, looked at by four different people. What a person cannot see is blacked out. */
export function Eyes({ size, price }: { size: string; price: string }) {
  const [viewer, setViewer] = useState<Viewer>("stranger");
  const values = { ...text.values, size, price };
  return (
    <div className="grid items-start gap-x-16 gap-y-6 lg:grid-cols-[1fr_1.15fr]">
      <div>
        <fieldset className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-graphite bg-graphite">
          <legend className="sr-only">{text.title}</legend>
          {VIEWERS.map((id) => (
            <label
              key={id}
              className={cx(
                "display flex min-h-14 cursor-pointer items-center px-4 py-3 text-[clamp(1.4rem,2.6vw,2.25rem)] md:min-h-28 md:items-end md:p-6",
                "has-focus-visible:outline-3 has-focus-visible:-outline-offset-4 has-focus-visible:outline-measure",
                viewer === id ? "bg-graphite text-paper" : "bg-paper-deep hover:bg-paper",
              )}
            >
              <input type="radio" name="viewer" value={id} checked={viewer === id} onChange={() => setViewer(id)} className="sr-only" />
              {text.viewers[id].name}
            </label>
          ))}
        </fieldset>
        <p aria-live="polite" className="mt-5 max-w-[46ch] text-lg md:mt-8 md:min-h-28 md:text-xl">
          {text.viewers[viewer].text}
        </p>
      </div>
      <figure className="rotate-[0.6deg] rounded-sm bg-white p-5 shadow-[0_1px_2px_rgb(35_38_42/0.2),0_20px_40px_-18px_rgb(35_38_42/0.4)] md:p-10">
        <p className="display text-head md:text-title">{text.paper}</p>
        <dl className="mt-4 md:mt-6">
          {FIELDS.map((field) => {
            const open = sees(viewer, field);
            return (
              <div key={field} className="grid grid-cols-[5.75rem_1fr] items-center gap-4 border-t border-line py-2.5 md:grid-cols-[9rem_1fr] md:py-4">
                <dt className="text-graphite-soft">{text.fields[field]}</dt>
                <dd className="relative min-w-0 max-w-full justify-self-start text-lg font-medium md:text-xl">
                  <span aria-hidden={!open} className={cx(field === "phone" && "whitespace-nowrap", !open && "block select-none overflow-hidden whitespace-nowrap")}>
                    {values[field]}
                  </span>
                  <span
                    aria-hidden
                    className={cx("absolute -left-2 right-0 inset-y-0 origin-left bg-graphite transition-transform duration-500 ease-out-soft", open ? "scale-x-0" : "scale-x-100")}
                  />
                  {open ? null : <span className="sr-only">{text.hidden}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
        <figcaption className="mt-4 border-t border-line pt-4 text-graphite-soft">{text.sample}</figcaption>
      </figure>
    </div>
  );
}
