"use client";

import { useCallback, useMemo, useState } from "react";
import { Button, ButtonLink, Message } from "@/components/ui";
import { VARIANTS, type MaterialId, type Order } from "@/lib/contracts";
import { buildFurniture, materialCutList, planCutting } from "@/lib/engine";
import { formatDate, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { downloadCsv } from "./csv";
import { CuttingPlan } from "./cutting-plan";
import { selectionName, sizeText } from "./describe";
import { numbersByPart, partRows, partsCsv } from "./parts";
import { PartsLegend, PartsTable } from "./parts-table";
import { MaterialName, Section } from "./pieces";
import { Loading, useCabinet } from "./shell";
import { useAction, useData } from "./use-data";

const text = t.maker.batch;

/** Why an accepted order cannot be cut yet. An older order may not pass today's rules. */
const blockedBy = (order: Order) =>
  !order.siteMeasured ? text.locked : buildFurniture(order.spec).ok ? null : text.cannotBuild;

/** Same materials everywhere, so the sheets can be shared completely. */
function groupByMaterials(orders: Order[]): Order[][] {
  const groups = new Map<string, Order[]>();
  for (const order of orders) {
    const { body, front, door } = VARIANTS[order.selection.tier][order.selection.variant];
    const key = `${body}/${front}/${door}`;
    groups.set(key, [...(groups.get(key) ?? []), order]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
}

export function MakerBatchCutting() {
  const { repo } = useCabinet();
  const { data: orders, error, reload } = useData(useCallback(() => repo.listOrders(), [repo]));
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const action = useAction();

  if (error && !orders) return <Message tone="error">{error}</Message>;
  if (!orders) return <Loading />;
  const accepted = orders.filter((order) => order.status === "accepted");
  if (!accepted.length)
    return (
      <div className="grid max-w-2xl justify-items-start gap-4 py-4">
        <h1 className="text-3xl sm:text-4xl">{text.emptyTitle}</h1>
        <p className="text-lg">{text.emptyText}</p>
        <ButtonLink href="/usta">{text.toOrders}</ButtonLink>
      </div>
    );

  const groups = groupByMaterials(accepted);
  const usable = (list: Order[]) => list.filter((order) => blockedBy(order) === null);
  // Until the maker chooses, the biggest group is chosen for them.
  const selected = picked ?? new Set(usable(groups[0]!).map((order) => order.id));
  const chosen = usable(accepted).filter((order) => selected.has(order.id));
  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    setPicked(next);
  };
  const markCut = () =>
    void action.run(async () => {
      try {
        for (const order of chosen) await repo.setOrderStatus(order.id, "cut");
      } finally {
        await reload();
        setPicked(null);
      }
    });

  return (
    <div className="grid gap-10 print:block">
      <div className="print:hidden">
        <h1 className="text-3xl sm:text-4xl">{text.title}</h1>
        <p className="mt-3 max-w-2xl text-lg">{text.intro}</p>
      </div>
      <Section title={text.choose} aside={<span className="tabular-nums">{text.chosen(chosen.length)}</span>} className="print:hidden">
        <div className="grid gap-8">
          {groups.map((group) => {
            const ids = usable(group).map((order) => order.id);
            const allOn = ids.length > 0 && ids.every((id) => selected.has(id));
            return (
              <fieldset key={group[0]!.id} className="min-w-0">
                <legend className="font-semibold">{selectionName(group[0]!.selection)}</legend>
                {ids.length > 1 ? (
                  <Button tone="quiet" className="-ml-5" onClick={() => toggle(ids, !allOn)}>
                    {allOn ? text.clearGroup : text.selectGroup}
                  </Button>
                ) : null}
                <div className="mt-1 border-b border-line">
                  {group.map((order) => {
                    const blocked = blockedBy(order);
                    return (
                      <label
                        key={order.id}
                        className="flex min-h-14 cursor-pointer items-center gap-4 border-t border-line py-3 has-disabled:cursor-not-allowed"
                      >
                        <input
                          type="checkbox"
                          className="size-6 shrink-0 accent-graphite"
                          checked={!blocked && selected.has(order.id)}
                          disabled={blocked !== null}
                          onChange={(event) => toggle([order.id], event.target.checked)}
                        />
                        <span className="grid min-w-0 grow gap-x-6 sm:grid-cols-[6rem_1fr_1fr]">
                          <span className="text-lg font-semibold tabular-nums">{order.number}</span>
                          <span className="tabular-nums">{sizeText(order.spec)}</span>
                          <span className="min-w-0 break-words text-graphite-soft">
                            {order.customer.name}, {t.maker.orders.wantedDate(formatDate(order.customer.preferredDate))}
                            {blocked ? <span className="block font-medium text-danger">{blocked}</span> : null}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
      </Section>
      {action.error ? <Message tone="error">{action.error}</Message> : null}
      {chosen.length > 1 ? <BatchResult orders={chosen} busy={action.busy} onMarkCut={markCut} /> : <p>{text.chooseMore}</p>}
    </div>
  );
}

const countSheets = (plans: ReturnType<typeof planCutting>) =>
  new Map<MaterialId, number>(plans.map(({ material, nest }) => [material, nest.sheets.length]));

function BatchResult({ orders, busy, onMarkCut }: { orders: Order[]; busy: boolean; onMarkCut: () => void }) {
  const { lists, plans, table, labels } = useMemo(() => {
    const lists = orders.map((order) => {
      const build = buildFurniture(order.spec);
      return { order, build, rows: partRows(build, order.selection) };
    });
    const items = lists.map(({ order, build }) => ({
      orderRef: order.number,
      cutList: materialCutList(build, order.selection).cutList,
      selection: order.selection,
      spec: order.spec,
    }));
    const plans = planCutting(items);
    const alone = items.map((item) => countSheets(planCutting([item])));
    const table = plans.map(({ material, nest }) => ({
      material,
      together: nest.sheets.length,
      separately: alone.reduce((sum, counts) => sum + (counts.get(material) ?? 0), 0),
    }));
    // The engine prefixes piece ids with the position of the order: "2/side-1".
    const labels = new Map<string, string>(
      lists.flatMap(({ order, rows }, i) =>
        [...numbersByPart(rows)].map(([id, no]) => [`${i + 1}/${id}`, `${order.number.replace(/\D/g, "")}/${no}`] as const),
      ),
    );
    return { lists, plans, table, labels };
  }, [orders]);

  const together = table.reduce((sum, row) => sum + row.together, 0);
  const separately = table.reduce((sum, row) => sum + row.separately, 0);
  const saved = separately - together;
  const csv = partsCsv(lists.map(({ order, rows }) => ({ number: order.number, rows })));

  return (
    <>
      <Section title={text.resultTitle} className="print:hidden">
        <p className="mb-5 text-xl font-semibold">
          {saved > 0 ? text.savedHeading(saved) : saved === 0 ? text.savedNone : text.worse}
        </p>
        <table className="w-full max-w-2xl tabular-nums">
          <thead>
            <tr className="border-b-2 border-graphite text-sm">
              <th scope="col" className="py-2 pr-2 text-left">{text.material}</th>
              <th scope="col" className="px-2 py-2 text-right">{text.separately}</th>
              <th scope="col" className="px-2 py-2 text-right">{text.together}</th>
              <th scope="col" className="py-2 pl-2 text-right">{text.saved}</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.material} className="border-b border-line">
                <th scope="row" className="py-3 pr-2 text-left font-normal">
                  <MaterialName material={row.material} />
                </th>
                <td className="px-2 text-right text-lg">{row.separately}</td>
                <td className="px-2 text-right text-lg">{row.together}</td>
                <td className="pl-2 text-right text-lg font-semibold">{row.separately - row.together}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-lg font-semibold">
              <th scope="row" className="py-3 pr-2 text-left">{text.totalRow}</th>
              <td className="px-2 text-right">{separately}</td>
              <td className="px-2 text-right">{together}</td>
              <td className="pl-2 text-right">{saved}</td>
            </tr>
          </tfoot>
        </table>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button disabled={busy} onClick={onMarkCut}>{text.markCut}</Button>
          <Button tone="secondary" onClick={() => window.print()}>{t.maker.parts.print}</Button>
          <Button
            tone="secondary"
            onClick={() => downloadCsv(t.maker.parts.csvFile(`${text.file}-${todayIso()}`), csv)}
          >
            {t.maker.parts.csv}
          </Button>
        </div>
      </Section>
      <Section title={t.maker.plan.title}>
        <p className="mb-3 max-w-3xl font-medium">{text.labels}</p>
        <CuttingPlan plans={plans} name={text.title} labelOf={(piece) => labels.get(piece.id) ?? ""} />
      </Section>
      <Section title={t.maker.parts.title} className="print:break-before-page">
        <PartsLegend />
        <div className="grid gap-10 print:block">
          {lists.map(({ order, rows }) => (
            <div key={order.id} className="print:mb-8">
              <h3 className="mb-2 text-lg tabular-nums print:break-after-avoid">
                {order.number}. {sizeText(order.spec)}
              </h3>
              <PartsTable rows={rows} />
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
