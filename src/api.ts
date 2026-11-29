import { createClient } from "@supabase/supabase-js";
import type { Data, Table } from "./types";
const env = import.meta.env as Record<string, string>;
export const configured = Boolean(
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
export const db = createClient(
  env.VITE_SUPABASE_URL || "https://unconfigured.supabase.co",
  env.VITE_SUPABASE_PUBLISHABLE_KEY || "unconfigured",
);
export const tables: Table[] = [
  "categories",
  "payment_methods",
  "transactions",
  "budgets",
  "recurring_rules",
  "savings_goals",
  "goal_contributions",
  "preferences",
];
let cached: { owner: string; version: string; data: Data } | undefined;
export function clearCache() {
  cached = undefined;
}
export async function load(owner: string): Promise<Data> {
  const { data: version, error: versionError } =
    await db.rpc("workspace_version");
  if (versionError) throw versionError;
  if (cached?.owner === owner && cached.version === version) return cached.data;
  const { data, error } = await db.rpc("workspace");
  if (error) throw error;
  cached = { owner, version, data: data as Data };
  return cached.data;
}
export async function write(
  table: Table,
  values: object,
  id?: string,
  revision?: number,
) {
  const q = id
    ? db.from(table).update(values).eq("id", id).eq("revision", revision)
    : db.from(table).insert(values);
  const { data, error } = await q.select();
  if (error) throw error;
  if (!data.length)
    throw Error(
      "This record changed on another device. Refresh and try again.",
    );
}
export async function remove(table: Table, id: string, revision: number) {
  const { data, error } = await db
    .from(table)
    .delete()
    .eq("id", id)
    .eq("revision", revision)
    .select();
  if (error) throw error;
  if (!data.length) throw Error("Record changed. Refresh before deleting.");
}
export async function rpc(name: string, args: object = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data;
}
