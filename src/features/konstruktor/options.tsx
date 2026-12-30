"use client";

import type { ReactNode } from "react";
import { Segmented } from "@/components/ui";
import { baseSchema, chestSpecSchema, deskSpecSchema, kitchenLowerSchema, kitchenUpperSchema, sectionKindSchema, tvSpecSchema, type FurnitureSpec, type KitchenSpec } from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { SmallButton, Stepper } from "./controls";
import type { OptionKey, Outcome, Target } from "./logic/edit";
import {
  COLUMN_RANGE, addColumn, choose, columnsOf, hasColumns, removeColumn, removeModule, setColumn, setLower, setTvUpper, setUpper, setUpperRow, splitModule,
  type ColumnSpec,
} from "./logic/kinds";
import { readMm } from "./logic/number";
import { hasEquipment } from "./logic/words";
import { tagOf } from "./Overlay";
import type { DesignState } from "./useDesign";

const text = t.konstruktor.options;
const SCREENS = [0, 43, 55, 65, 75];

interface OptionsPanelProps {
  design: DesignState;
  /** The chosen column or cabinet. */
  bay: number;
  onPick: (bay: number) => void;
}

/** The inside of every kind that is chosen from a few possibilities. */
export function OptionsPanel({ design, bay, onPick }: OptionsPanelProps) {
  const { spec } = design;
  return (
    <div className="grid gap-5 lg:gap-6">
      {hasColumns(spec) ? <Columns design={design} spec={spec} bay={bay} onPick={onPick} /> : null}
      {spec.kind === "kitchen" ? <Cabinets design={design} spec={spec} bay={bay} onPick={onPick} /> : null}
      <Whole design={design} />
      <p className="text-sm text-graphite-soft">
        {spec.kind === "kitchen" ? text.dragHint : hasColumns(spec) ? text.hint : null} {hasEquipment(spec) ? text.equipment : null}
      </p>
    </div>
  );
}

interface HeadProps {
  title: string;
  add: string;
  onAdd: (() => void) | null;
  onRemove: (() => void) | null;
}
const Head = ({ title, add, onAdd, onRemove }: HeadProps) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
    <h2 className="text-head">{title}</h2>
    <span className="flex gap-1.5 text-sm font-semibold">
      <SmallButton disabled={!onAdd} onClick={() => onAdd?.()}>
        {add}
      </SmallButton>
      <SmallButton disabled={!onRemove} onClick={() => onRemove?.()}>
        {text.remove}
      </SmallButton>
    </span>
  </div>
);

const Picker = ({ label, count, bay, onPick }: { label: string; count: number; bay: number; onPick: (bay: number) => void }) =>
  count > 1 ? (
    <Segmented
      label={label}
      hideLabel
      options={Array.from({ length: count }, (_, i) => ({ value: i, label: i + 1 }))}
      value={bay}
      onChange={onPick}
      className="[&>div]:grid [&>div]:grid-flow-col [&>div]:auto-cols-fr [&_label]:px-1"
    />
  ) : null;

const cellsOf = (spec: ColumnSpec) =>
  spec.kind === "walk-in" ? sectionKindSchema.options : spec.kind === "chest" ? chestSpecSchema.shape.columns.element.options : tvSpecSchema.shape.columns.element.options;

function Columns({ design, spec, bay, onPick }: OptionsPanelProps & { spec: ColumnSpec }) {
  const columns = columnsOf(spec);
  const [min, max] = COLUMN_RANGE[spec.kind];
  const same = (change: (spec: ColumnSpec) => Outcome) => design.edit((old) => (hasColumns(old) ? change(old) : { spec: old, reason: null }));
  return (
    <>
      <Head
        title={text.column(bay + 1)}
        add={text.add}
        onAdd={columns.length < max ? () => same((old) => addColumn(old, bay)) : null}
        onRemove={
          columns.length > min
            ? () => {
                same((old) => removeColumn(old, bay));
                onPick(Math.max(0, bay - 1));
              }
            : null
        }
      />
      <Picker label={text.pickColumn} count={columns.length} bay={bay} onPick={onPick} />
      <Segmented
        label={text.what(text.column(bay + 1))}
        options={cellsOf(spec).map((value) => ({ value: value as string, label: text.cells[value] }))}
        value={columns[bay]!}
        onChange={(value) => same((old) => setColumn(old, bay, value))}
        className="[&>div]:grid [&>div]:grid-cols-3"
      />
    </>
  );
}

function Cabinets({ design, spec, bay, onPick }: OptionsPanelProps & { spec: KitchenSpec }) {
  const same = (change: (spec: KitchenSpec) => Outcome) => design.edit((old) => (old.kind === "kitchen" ? change(old) : { spec: old, reason: null }));
  const over = spec.upper.length === spec.lower.length ? spec.upper[bay] : undefined;
  const target: Target = { type: "module", row: "lower", module: bay };
  return (
    <>
      <Head
        title={text.module(bay + 1)}
        add={text.split}
        onAdd={spec.lower.length < 10 ? () => same((old) => splitModule(old, bay)) : null}
        onRemove={
          spec.lower.length > 1
            ? () => {
                same((old) => removeModule(old, bay));
                onPick(Math.max(0, bay - 1));
              }
            : null
        }
      />
      <Picker label={text.pickModule} count={spec.lower.length} bay={bay} onPick={onPick} />
      <Segmented
        label={text.what(text.module(bay + 1))}
        options={kitchenLowerSchema.shape.type.options.map((value) => ({ value, label: text.lowers[value] }))}
        value={spec.lower[bay]!.type}
        onChange={(type) => same((old) => setLower(old, bay, type))}
        className="[&>div]:grid [&>div]:grid-cols-3 [&_label]:px-1.5"
      />
      {spec.lower.length > 1 ? <Amount design={design} label={text.moduleWidth} target={target} value={spec.lower[bay]!.width} /> : null}
      {over ? (
        <Segmented
          label={text.upper(bay + 1)}
          options={kitchenUpperSchema.shape.type.options.map((value) => ({ value, label: text.uppers[value] }))}
          value={over.type}
          onChange={(type) => same((old) => setUpper(old, bay, type))}
          className="[&>div]:grid [&>div]:grid-cols-3 [&_label]:px-1.5"
        />
      ) : null}
    </>
  );
}

/** What concerns the whole piece. */
function Whole({ design }: { design: DesignState }) {
  const { spec, edit } = design;
  const bases = (values: readonly ("plinth" | "legs" | "wall")[], base: "plinth" | "legs" | "wall") => (
    <Segmented
      label={text.base}
      options={values.map((value) => ({ value, label: text.bases[value] }))}
      value={base}
      onChange={(value) => edit((old) => choose(old, { base: value } as Partial<FurnitureSpec>))}
    />
  );
  const amount = (key: OptionKey, label: string, step?: number) => {
    const value = (spec as Partial<Record<OptionKey, unknown>>)[key];
    return typeof value === "number" ? <Amount design={design} label={label} target={{ type: "option", key }} value={value} step={step} /> : null;
  };
  switch (spec.kind) {
    case "chest":
      return (
        <Group>
          {spec.columns.includes("drawers") ? amount("rows", text.drawerRows, 1) : null}
          {bases(["plinth", "legs"], spec.base)}
        </Group>
      );
    case "bookcase":
      return (
        <Group first>
          {amount("columns", text.columns, 1)}
          {amount("rows", text.rows, 1)}
          {amount("closedRows", text.closedRows, 1)}
          {bases(["plinth", "legs"], spec.base)}
        </Group>
      );
    case "tv":
      return (
        <Group>
          <Segmented
            label={text.tvUpper}
            options={tvSpecSchema.shape.upper.options.map((value) => ({ value, label: text.tvUppers[value] }))}
            value={spec.upper}
            onChange={(upper) => edit((old) => (old.kind === "tv" ? setTvUpper(old, upper) : { spec: old, reason: null }))}
          />
          <Segmented
            label={text.screen}
            options={[...new Set([...SCREENS, spec.screen])].sort((a, b) => a - b).map((value) => ({ value, label: text.screens(value) }))}
            value={spec.screen}
            onChange={(screen) => edit((old) => choose(old, { screen } as Partial<FurnitureSpec>))}
          />
          {spec.upper === "none" ? null : amount("lowHeight", text.lowHeight)}
          {bases(baseSchema.options, spec.base)}
        </Group>
      );
    case "desk": {
      const sides = (["left", "right"] as const).map((side) => (
        <Segmented
          key={side}
          label={text[side]}
          options={deskSpecSchema.shape.left.options.map((value) => ({ value, label: text.cells[value] }))}
          value={spec[side]}
          onChange={(value) => edit((old) => choose(old, { [side]: value } as Partial<FurnitureSpec>))}
        />
      ));
      return (
        <Group first>
          {sides}
          <Segmented
            label={text.hutch}
            options={[
              { value: "no", label: text.hutches.no },
              { value: "yes", label: text.hutches.yes },
            ]}
            value={spec.hutch ? "yes" : "no"}
            onChange={(value) => edit((old) => choose(old, { hutch: value === "yes" } as Partial<FurnitureSpec>))}
          />
        </Group>
      );
    }
    case "kitchen":
      return (
        <Group>
          <Segmented
            label={text.upperRow}
            options={[
              { value: "yes", label: text.hutches.yes },
              { value: "no", label: text.hutches.no },
            ]}
            value={spec.upper.length > 0 ? "yes" : "no"}
            onChange={(value) => edit((old) => (old.kind === "kitchen" ? setUpperRow(old, value === "yes") : { spec: old, reason: null }))}
          />
          {amount("counterHeight", text.counterHeight)}
          {spec.upper.length > 0 ? amount("upperDepth", text.upperDepth) : null}
        </Group>
      );
    default:
      return null;
  }
}

const Group = ({ first, children }: { first?: boolean; children: ReactNode }) => (
  <div className={first ? "grid gap-5" : "grid gap-5 border-t border-line pt-5"}>{children}</div>
);

function Amount({ design, label, target, value, step }: { design: DesignState; label: string; target: Target; value: number; step?: number }) {
  const { move, settle } = design;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <Stepper
        label={step ? label : `${label}, mm`}
        step={step}
        value={value}
        read={readMm}
        onChange={(next) => move(target, next)}
        onStep={(next) => move(target, next, tagOf(target))}
        onSettle={settle}
      />
    </div>
  );
}
