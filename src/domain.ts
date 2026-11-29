import type { Transaction } from "./types";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function paise(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw Error("Enter a positive amount with up to two decimal places.");
  const [whole, part = ""] = value.trim().split(".");
  const n = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  if (!Number.isSafeInteger(n) || n <= 0 || n > 99999999999)
    throw Error("Amount is outside the supported range.");
  return n;
}
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n / 100);
export const dateLabel = (s: string) => s.split("-").reverse().join("/");
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}
export function daysIn(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export function totals(rows: Transaction[]) {
  const income = rows
    .filter((r) => r.kind === "income")
    .reduce((a, r) => a + r.amount_paise, 0);
  const expense = rows
    .filter((r) => r.kind === "expense")
    .reduce((a, r) => a + r.amount_paise, 0);
  return {
    income,
    expense,
    savings: income - expense,
    rate: income ? (100 * (income - expense)) / income : null,
  };
}
export function nextDue(anchor: string, frequency: string, current: string) {
  const a = new Date(anchor + "T00:00:00Z");
  const c = new Date(current + "T00:00:00Z");
  if (frequency === "weekly") {
    c.setUTCDate(c.getUTCDate() + 7);
    return c.toISOString().slice(0, 10);
  }
  const month = c.getUTCMonth() + (frequency === "yearly" ? 12 : 1);
  const end = new Date(Date.UTC(c.getUTCFullYear(), month + 1, 0));
  return new Date(
    Date.UTC(
      c.getUTCFullYear(),
      month,
      Math.min(a.getUTCDate(), end.getUTCDate()),
    ),
  )
    .toISOString()
    .slice(0, 10);
}
