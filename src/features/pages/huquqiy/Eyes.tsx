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
  const [viewer, setViewer] = useState<Viewer>("link");
  const values = { ...text.values, size, price };
  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr]">
      <fieldset>
        <legend className="sr-only">{text.title}</legend>
        {VIEWERS.map((id) => (
          <label key={id} className="block cursor-pointer border-b border-graphite/25 py-4 first-of-type:border-t has-focus-visible:outline-3 has-focus-visible:outline-measure">
            <input type="radio" name="viewer" value={id} checked={viewer === id} onChange={() => setViewer(id)} className="sr-only" />
            <span className={cx("display block text-head", viewer === id ? "" : "text-graphite-soft underline decoration-line decoration-2 underline-offset-8")}>{text.viewers[id].name}</span>
            {viewer === id ? <span className="mt-3 block max-w-[46ch] text-lg">{text.viewers[id].text}</span> : null}
          </label>
        ))}
      </fieldset>
      <figure className="rotate-[0.6deg] rounded-sm bg-white p-6 shadow-[0_1px_2px_rgb(35_38_42/0.2),0_20px_40px_-18px_rgb(35_38_42/0.4)] md:p-10">
        <p className="display text-title">{text.paper}</p>
        <dl className="mt-6">
          {FIELDS.map((field) => {
            const open = sees(viewer, field);
            return (
              <div key={field} className="grid grid-cols-[6.5rem_1fr] items-center gap-4 border-t border-line py-3 md:grid-cols-[9rem_1fr] md:py-4">
                <dt className="text-graphite-soft">{text.fields[field]}</dt>
                <dd className="relative justify-self-start text-lg font-medium md:text-xl">
                  <span aria-hidden={!open} className={open ? "" : "select-none"}>
                    {values[field]}
                  </span>
                  <span
                    aria-hidden
                    className={cx("absolute -inset-x-2 inset-y-0 origin-left bg-graphite transition-transform duration-500 ease-out-soft", open ? "scale-x-0" : "scale-x-100")}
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
