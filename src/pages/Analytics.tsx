import { useState } from "react";
import type { Data } from "../types";
import { totals, shiftMonth, daysIn, today, money } from "../domain";
import { Donut, Bars, Trend, Empty } from "../components/ui";
import { Insights } from "./Insights";
const colors = [
  "#16866a",
  "#6688cc",
  "#a286bc",
  "#d1a651",
  "#df826e",
  "#74a8a1",
];
export function Analytics({ data, month }: { data: Data; month: string }) {
  const [range, setRange] = useState("month"),
    [start, setStart] = useState(month + "-01"),
    [end, setEnd] = useState(today());
  const from =
      range === "custom"
        ? start
        : range === "month"
          ? month + "-01"
          : shiftMonth(month, 1 - Number(range)) + "-01",
    to = range === "custom" ? end : month + "-" + daysIn(month),
    rows = data!.transactions.filter(
      (t) => t.occurred_on >= from && t.occurred_on <= to,
    ),
    stats = totals(rows),
    expenses = rows.filter((t) => t.kind === "expense");
  const breakdown = data!.categories
    .filter((c) => c.kind === "expense")
    .map((c, i) => ({
      name: c.name,
      value:
        expenses
          .filter((t) => t.category_id === c.id)
          .reduce((s, t) => s + t.amount_paise, 0) / 100,
      color: colors[i % colors.length],
    }))
    .filter((c) => c.value)
    .sort((a, b) => b.value - a.value);
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const m = shiftMonth(month, i - 11),
      s = totals(rows.filter((t) => t.occurred_on.startsWith(m)));
    return {
      month: m,
      income: s.income / 100,
      expense: s.expense / 100,
      savings: s.savings / 100,
    };
  });
  return (
    <>
      <div className="filters">
        <select
          aria-label="Analytics period"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="month">Selected month</option>
          <option value="3">Last 3 months</option>
          <option value="6">Last 6 months</option>
          <option value="12">Last 12 months</option>
          <option value="custom">Custom dates</option>
        </select>
        {range === "custom" && (
          <>
            <input
              aria-label="Start date"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
            <input
              aria-label="End date"
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </>
        )}
      </div>
      <div className="grid three">
        <article className="card">
          <h3>Highest spending category</h3>
          <h2>{breakdown[0]?.name || "—"}</h2>
        </article>
        <article className="card">
          <h3>Highest expense</h3>
          <h2>{money(Math.max(0, ...expenses.map((t) => t.amount_paise)))}</h2>
        </article>
        <article className="card">
          <h3>Savings rate</h3>
          <h2>{stats.rate === null ? "—" : stats.rate.toFixed(1) + "%"}</h2>
        </article>
      </div>
      <div className="grid two">
        <article className="card">
          <h3>Category breakdown</h3>
          {breakdown.length ? (
            <Donut rows={breakdown} />
          ) : (
            <Empty text="No spending in this period." />
          )}
        </article>
        <article className="card">
          <h3>Payment methods</h3>
          {data!.payment_methods.map((m) => {
            const entries = expenses.filter(
              (t) => t.payment_method_id === m.id,
            );
            return (
              <p className="dictionary" key={m.id}>
                <span>
                  {m.name} · {entries.length} payments
                </span>
                <strong>
                  {money(entries.reduce((s, t) => s + t.amount_paise, 0))}
                </strong>
              </p>
            );
          })}
        </article>
      </div>
      <article className="card">
        <h3>Income versus expenses</h3>
        <Bars rows={monthly} />
        <details>
          <summary>Chart data and savings trend</summary>
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Expenses</th>
                <th>Savings</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((r) => (
                <tr key={r.month}>
                  <td>{r.month}</td>
                  <td>{money(r.income * 100)}</td>
                  <td>{money(r.expense * 100)}</td>
                  <td>{money(r.savings * 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </article>
      <Insights data={data} rows={rows} month={month} />
      <article className="card">
        <h3>Daily spending</h3>
        <Trend
          rows={Array.from(new Set(rows.map((t) => t.occurred_on)))
            .sort()
            .map((day) => ({
              day,
              expense:
                expenses
                  .filter((t) => t.occurred_on === day)
                  .reduce((s, t) => s + t.amount_paise, 0) / 100,
            }))}
        />
      </article>
    </>
  );
}
