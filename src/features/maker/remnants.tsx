"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Button, ButtonLink, Message, Sheet, TextField } from "@/components/ui";
import { samples } from "@/content/samples";
import { DEFAULT_SHEET, MATERIALS, materialIdSchema, type MaterialId, type Remnant } from "@/lib/contracts";
import { cx } from "@/lib/cx";
import { specForSelection } from "@/lib/engine";
import { formatDate, formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { batchOf, batchSheets, withShelf } from "./batch-work";
import { formatDecimal } from "./describe";
import { SelectField } from "./form";
import { addDays } from "./logic/agenda";
import { OFFCUT_MIN } from "./logic/remnants";
import type { PlanSheet } from "./order-work";
import { pairText } from "./parts";
import { NOTE_PLACE, Page, PageHeading, UndoNote, type Undoable } from "./pieces";
import { SheetMap } from "./sheet-map";
import { Loading, useCabinet } from "./shell";
import { useAction, useData, useNote } from "./use-data";

const text = t.maker.remnants;
/** A piece on the shelf for so long is probably forgotten. */
const OLD_DAYS = 30;
const SHEET_MATERIALS = materialIdSchema.options.filter((id) => MATERIALS[id].unit === "sheet");

type Draft = Omit<Remnant, "id" | "createdAt"> & { id?: string };
const NEW: Draft = { material: "ldsp-white", a: 0, b: 0, qty: 1, note: "" };
const draftOf = ({ createdAt: _at, ...rest }: Remnant): Draft => rest;
const areaOf = (list: Remnant[]) => list.reduce((sum, { a, b, qty }) => sum + a * b * qty, 0) / 1e6;

/** What stands on the shelf, drawn at one scale on a pale whole sheet. */
export function MakerRemnants() {
  const { workshop } = useCabinet();
  const { data, error, reload } = useData(useCallback(() => workshop.listRemnants(), [workshop]));
  const [editing, setEditing] = useState<Draft | null>(null);
  const [note, setNote] = useNote<Undoable>();
  const action = useAction();
  /** The material with the most on the shelf first, its biggest piece first. */
  const shelf = useMemo(() => {
    const all = data ?? [];
    const area = new Map(all.map(({ material }) => [material, areaOf(all.filter((r) => r.material === material))]));
    return [...all].sort((p, q) => area.get(q.material)! - area.get(p.material)! || p.material.localeCompare(q.material) || q.a * q.b - p.a * p.b);
  }, [data]);

  if (error && !data) return <Page><Message tone="error">{error}</Message></Page>;
  if (!data) return <Page><Loading /></Page>;

  const save = (draft: Draft) =>
    void action.run(async () => {
      await workshop.saveRemnant(draft);
      setEditing(null);
      await reload();
    });
  const remove = (draft: Draft) =>
    void action.run(async () => {
      if (!draft.id) return;
      await workshop.deleteRemnant(draft.id);
      setEditing(null);
      await reload();
      const { id: _id, ...again } = draft;
      setNote({
        text: text.removed(pairText(draft.a, draft.b)),
        undo: () => {
          setNote(null);
          void workshop.saveRemnant(again).then(reload);
        },
      });
    });
  /** One piece goes to work: the stack gets smaller, the last one leaves the shelf. */
  const use = (remnant: Remnant) =>
    void action.run(async () => {
      const { id: _id, ...draft } = draftOf(remnant);
      const last = remnant.qty === 1;
      await (last ? workshop.deleteRemnant(remnant.id) : workshop.saveRemnant({ ...draft, id: remnant.id, qty: remnant.qty - 1 }));
      await reload();
      setNote({
        text: text.used(pairText(remnant.a, remnant.b)),
        undo: () => {
          setNote(null);
          void workshop.saveRemnant(last ? draft : { ...draft, id: remnant.id }).then(reload);
        },
      });
    });
  const add = (
    <Button className="min-h-13 w-full text-lg sm:w-auto" onClick={() => setEditing(NEW)}>
      {text.add}
    </Button>
  );
  const form = editing ? <RemnantForm key={editing.id ?? "new"} draft={editing} busy={action.busy} error={action.error} onSave={save} onRemove={remove} onClose={() => setEditing(null)} /> : null;

  if (!data.length)
    return (
      <Page>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-14">
          <div className="grid content-start gap-6">
            <PageHeading title={text.emptyTitle} intro={text.emptyText(formatNumber(OFFCUT_MIN.long), formatNumber(OFFCUT_MIN.short))} />
            <div className="flex flex-wrap gap-3">
              {add}
              <ButtonLink tone="secondary" className="min-h-13 w-full sm:w-auto" href="/usta/kesish">
                {text.toCutting}
              </ButtonLink>
            </div>
          </div>
          <EmptyShelf />
        </div>
        {form}
        <UndoNote note={note} className={NOTE_PLACE} />
      </Page>
    );
  const count = data.reduce((sum, { qty }) => sum + qty, 0);
  return (
    <Page>
      <PageHeading title={text.title} intro={text.intro} aside={add} />
      <p className="mt-8 border-b border-graphite pb-3 lg:mt-10">
        <b className="display text-[1.75rem]">{text.area(count, formatDecimal(areaOf(data)))}</b>
        <span className="mt-1 block text-[15px] text-graphite-soft">{text.scale}</span>
      </p>
      <ul className="mt-8 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3 lg:gap-y-10 xl:grid-cols-4">
        {shelf.map((remnant) => (
          <RemnantCard key={remnant.id} remnant={remnant} busy={action.busy} onUse={() => use(remnant)} onOpen={() => setEditing(draftOf(remnant))} />
        ))}
      </ul>
      {form}
      <UndoNote note={note} className={NOTE_PLACE} />
    </Page>
  );
}

const WHOLE = DEFAULT_SHEET;

/** The piece is the subject: its own surface. The whole sheet around it is only a dashed outline to compare with. */
function RemnantPicture({ a, b, material, qty }: Pick<Remnant, "a" | "b" | "material" | "qty">) {
  const { color, look } = MATERIALS[material];
  const pattern = `remnant-${material}`;
  // Behind the first piece the others of the same size, a little aside.
  const stack = Array.from({ length: Math.min(qty, 4) }, (_, i) => i).reverse();
  return (
    <svg aria-hidden viewBox={`-12 -12 ${WHOLE.length + 24} ${WHOLE.width + 60}`} className="block w-full overflow-visible">
      {look === "wood" ? (
        <pattern id={pattern} width="620" height="2600" patternUnits="userSpaceOnUse" patternTransform="rotate(90)">
          <image href={`/textures/${material}.webp`} width="620" height="2600" preserveAspectRatio="none" />
        </pattern>
      ) : null}
      <rect width={WHOLE.length} height={WHOLE.width} fill="none" className="stroke-graphite-soft" strokeWidth="7" strokeDasharray="40 32" opacity=".55" />
      <rect x="20" y={WHOLE.width - b + 30} width={a + 20} height={b} opacity=".16" style={{ filter: "blur(22px)" }} />
      {stack.map((i) => (
        <rect key={i} x={i * 60} y={WHOLE.width - b - i * 60} width={a} height={b} fill={look === "wood" ? `url(#${pattern})` : look === "matte" && material === "ldsp-white" ? "#ffffff" : color} className="stroke-graphite" strokeWidth="16" />
      ))}
    </svg>
  );
}

function RemnantCard({ remnant, busy, onOpen, onUse }: { remnant: Remnant; busy: boolean; onOpen: () => void; onUse: () => void }) {
  const { a, b, qty, note, createdAt } = remnant;
  const since = createdAt.slice(0, 10);
  const old = since < addDays(todayIso(), -OLD_DAYS);
  return (
    <li className="grid content-between gap-y-1">
      <button type="button" aria-label={text.editLabel(pairText(a, b))} onClick={onOpen} className="grid w-full grid-cols-[8.5rem_minmax(0,1fr)] items-end gap-4 rounded-md text-left hover:bg-paper-deep/60 sm:grid-cols-1 sm:gap-2">
        <RemnantPicture {...remnant} />
        <span className="min-w-0">
          <span className="block font-semibold leading-tight">{t.engine.materials[remnant.material]}</span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <b className="display text-[1.6rem]">{pairText(a, b)}</b>
            {qty > 1 ? <b className="display text-[1.35rem]">{text.pieces(qty)}</b> : null}
          </span>
          <span className="mt-0.5 block break-words text-[15px] leading-snug text-graphite-soft">
            {[note, text.since(formatDate(since))].filter(Boolean).join(". ")}
            {old ? <b className="mt-0.5 block font-medium text-danger">{text.old}</b> : null}
          </span>
        </span>
      </button>
      <span className="flex flex-wrap gap-2 pt-1.5">
        <button type="button" disabled={busy} aria-label={`${qty > 1 ? text.useOne : text.use}: ${pairText(a, b)}`} onClick={onUse} className={ACT}>
          {qty > 1 ? text.useOne : text.use}
        </button>
        <button type="button" tabIndex={-1} aria-hidden onClick={onOpen} className={cx(ACT, "border-line font-medium")}>
          {text.edit}
        </button>
      </span>
    </li>
  );
}

const ACT = "min-h-11 rounded-md border border-graphite-soft px-3 text-[15px] font-semibold hover:border-graphite hover:bg-white disabled:opacity-50";

const EXAMPLE = "bolalar-shkafi";

/** What will stand here, on a real sheet of a sample wardrobe: what is left of it. */
function EmptyShelf() {
  const { sheet, pieces } = useMemo(() => {
    const { spec, selection } = samples.find(({ slug }) => slug === EXAMPLE) ?? samples[0]!;
    const batch = batchOf([{ id: EXAMPLE, number: "", spec: specForSelection(spec, selection), selection }]);
    const area = (sheet: PlanSheet) => Math.max(0, ...sheet.offcuts.map(({ w, h }) => w * h));
    const sheets = batchSheets(withShelf(batch, []).plans).sort((p, q) => area(q) - area(p));
    // Not a nearly empty sheet: the piece is what remains of real work.
    const sheet = sheets.find(({ placements }) => placements.length > 8) ?? sheets[0]!;
    const pieces = [...sheet.offcuts].sort((p, q) => q.w * q.h - p.w * p.h).map(({ w, h }) => pairText(Math.max(w, h), Math.min(w, h)).replaceAll(" ", "\u00A0"));
    return { sheet, pieces: pieces.join(t.maker.remnants.and) };
  }, []);
  return (
    <figure className="min-w-0 rounded-md bg-paper-deep p-4 sm:p-7">
      <span className="rounded-sm bg-paper px-2 py-0.5 text-sm">{text.exampleTag}</span>
      <figcaption className="mb-5 mt-3">
        <b className="display block text-[1.6rem] leading-tight lg:text-[2rem]">{text.exampleTitle(pieces)}</b>
        <span className="mt-2 block max-w-xl text-graphite-soft">{text.exampleText}</span>
      </figcaption>
      <SheetMap
        sheet={sheet.sheet}
        placements={sheet.placements}
        offcuts={sheet.offcuts}
        grain={MATERIALS[sheet.material].grain}
        pieceOf={() => ({ no: "", order: 1 })}
        highlight
        title={`${text.exampleTag}. ${t.engine.materials[sheet.material]}`}
      />
    </figure>
  );
}

interface RemnantFormProps {
  draft: Draft;
  busy: boolean;
  error: string | null;
  onSave: (draft: Draft) => void;
  onRemove: (draft: Draft) => void;
  onClose: () => void;
}

const LIMIT = { a: 50, qty: 1 } as const;

function RemnantForm({ draft, busy, error, onSave, onRemove, onClose }: RemnantFormProps) {
  const [material, setMaterial] = useState<MaterialId>(draft.material);
  const [size, setSize] = useState({ a: draft.a ? String(draft.a) : "", b: draft.b ? String(draft.b) : "", qty: String(draft.qty) });
  const [note, setNote] = useState(draft.note);
  const [tried, setTried] = useState(false);
  const { grain } = MATERIALS[material];
  const number = (value: string) => (/^\d+$/.test(value.replace(/\s/g, "")) ? Number(value.replace(/\s/g, "")) : NaN);
  const limits = { a: [LIMIT.a, WHOLE.length], b: [LIMIT.a, grain ? WHOLE.width : WHOLE.length], qty: [LIMIT.qty, 99] } as const;
  const errorOf = (key: keyof typeof size) => {
    const value = number(size[key]);
    const [min, max] = limits[key];
    return tried && !(value >= min && value <= max) ? t.maker.rules.badNumber(formatNumber(min), formatNumber(max)) : undefined;
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    let [a, b] = [number(size.a), number(size.b)];
    const qty = number(size.qty);
    // Without grain the long side comes first, however it was measured.
    if (!grain && b > a) [a, b] = [b, a];
    const fits = a >= LIMIT.a && b >= LIMIT.a && a <= WHOLE.length && b <= WHOLE.width && qty >= 1 && qty <= 99;
    if (fits) onSave({ ...(draft.id && { id: draft.id }), material, a, b, qty, note: note.trim() });
  };
  const field = (key: keyof typeof size, label: string, suffix?: string) => (
    <TextField label={label} inputMode="numeric" autoComplete="off" suffix={suffix} value={size[key]} error={errorOf(key)} onChange={(event) => setSize((now) => ({ ...now, [key]: event.target.value }))} />
  );
  return (
    <Sheet open onClose={onClose} title={draft.id ? text.editTitle : text.addTitle}>
      <form onSubmit={submit} noValidate className={cx("grid gap-5 px-4 pb-6 sm:px-5")}>
        <SelectField label={text.material} value={material} onChange={(event) => setMaterial(event.target.value as MaterialId)}>
          {SHEET_MATERIALS.map((id) => (
            <option key={id} value={id}>
              {t.engine.materials[id]}
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-4">
          {field("a", grain ? text.a : text.aPlain, "mm")}
          {field("b", grain ? text.b : text.bPlain, "mm")}
        </div>
        <div className="grid grid-cols-2 gap-4">{field("qty", text.qty, t.maker.rules.units.piece)}</div>
        <TextField label={text.note} hint={text.noteHint} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
        {error ? <Message tone="error">{error}</Message> : null}
        <Button type="submit" disabled={busy} className="min-h-14 w-full text-lg">
          {text.save}
        </Button>
        {draft.id ? (
          <Button tone="quiet" disabled={busy} onClick={() => onRemove(draft)}>
            {text.remove}
          </Button>
        ) : null}
      </form>
    </Sheet>
  );
}

