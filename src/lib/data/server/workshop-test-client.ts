import type { SupabaseClient } from "@supabase/supabase-js";
import type { createTestDb, Row, Who } from "./test-db";

/* Tests only: the part of supabase-js the workshop uses, run as SQL on PGlite with the caller's role. */

type Run = Awaited<ReturnType<typeof createTestDb>>["run"];
const q = (name: string) => `"${name.replaceAll('"', "")}"`;

/** PostgREST answers in JSON: a `date` column is "2027-01-10", PGlite makes a Date of it. */
const asJson = (row: Row): Row => (row.date instanceof Date ? { ...row, date: row.date.toISOString().slice(0, 10) } : row);

export function testClient(run: Run, who: Who): SupabaseClient {
  const from = (table: string) => {
    const params: unknown[] = [];
    const where: string[] = [];
    let sql = "select *";
    let returning = false;
    let expect: "many" | "one" | "maybe" = "many";
    // node-postgres style: objects for jsonb go in as JSON text.
    const param = (value: unknown) => `$${params.push(value !== null && typeof value === "object" ? JSON.stringify(value) : value)}`;
    const insert = (row: Row) =>
      `insert into public.${q(table)} (${Object.keys(row).map(q).join(", ")}) values (${Object.values(row).map(param).join(", ")})`;
    const filter = (operator: string) => (column: string, value: unknown) => {
      where.push(`${q(column)} ${operator} ${param(value)}`);
      return query;
    };
    const execute = async () => {
      const text = [
        sql === "select *" ? `select * from public.${q(table)}` : sql,
        where.length ? `where ${where.join(" and ")}` : "",
        sql !== "select *" && returning ? "returning *" : "",
      ].join(" ");
      try {
        const rows = (await run(who, text, params)).map(asJson);
        if (expect === "many") return { data: rows, error: null };
        if (expect === "one" && rows.length !== 1) return { data: null, error: { code: "PGRST116" } };
        return { data: rows[0] ?? null, error: null };
      } catch (error) {
        return { data: null, error: error as { code?: string } };
      }
    };
    const query = {
      select: () => ((returning = true), query),
      insert: (row: Row) => ((sql = insert(row)), query),
      upsert: (row: Row, { onConflict }: { onConflict: string }) => {
        const sets = Object.keys(row).map((column) => `${q(column)} = excluded.${q(column)}`);
        sql = `${insert(row)} on conflict (${q(onConflict)}) do update set ${sets.join(", ")}`;
        return query;
      },
      update: (row: Row) => {
        sql = `update public.${q(table)} set ${Object.entries(row).map(([column, value]) => `${q(column)} = ${param(value)}`).join(", ")}`;
        return query;
      },
      delete: () => ((sql = `delete from public.${q(table)}`), query),
      match: (by: Row) => {
        for (const [column, value] of Object.entries(by)) filter("=")(column, value);
        return query;
      },
      eq: filter("="),
      gte: filter(">="),
      lte: filter("<="),
      single: () => ((expect = "one"), execute()),
      maybeSingle: () => ((expect = "maybe"), execute()),
      then: (done: (value: unknown) => unknown, failed?: (reason: unknown) => unknown) => execute().then(done, failed),
    };
    return query;
  };

  const rpc = async (name: string, args: Row = {}) => {
    const list = Object.keys(args).map((arg, i) => `${q(arg)} => $${i + 1}`);
    const rows = await run(who, `select * from public.${q(name)}(${list.join(", ")})`, Object.values(args));
    // A plain value comes back in a column named after the function.
    const plain = rows.length === 1 && Object.keys(rows[0]!).join() === name;
    return { data: plain ? rows[0]![name] : rows, error: null };
  };
  return { from, rpc } as unknown as SupabaseClient;
}
