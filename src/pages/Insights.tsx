import type { Data, Transaction } from "../types";
import { money, totals, daysIn, shiftMonth, today } from "../domain";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
export function Insights({
  data,
  rows,
  month,
}: {
  data: Data;
  rows: Transaction[];
  month: string;
}) {
  const expenses = rows.filter((t) => t.kind === "expense");
  const methods = data.payment_methods
    .map((m) => ({
      ...m,
      count: expenses.filter((t) => t.payment_method_id === m.id).length,
    }))
    .sort((a, b) => b.count - a.count);
  const months = [
    ...new Set(rows.map((t) => t.occurred_on.slice(0, 7))),
  ].sort();
  const trend = months.map((m) => ({
    month: m,
    savings:
      totals(rows.filter((t) => t.occurred_on.startsWith(m))).savings / 100,
  }));
  const calendar = Array.from({ length: daysIn(month) }, (_, i) => {
    const date = month + "-" + String(i + 1).padStart(2, "0");
    return {
      date,
      value: expenses
        .filter((t) => t.occurred_on === date)
        .reduce((s, t) => s + t.amount_paise, 0),
    };
  });
  const max = Math.max(1, ...calendar.map((d) => d.value));
  const prior = shiftMonth(month, -1);
  const elapsed =
    month === today().slice(0, 7) ? Number(today().slice(8)) : daysIn(month);
  const average =
    month > today().slice(0, 7)
      ? null
      : Math.round(
          totals(rows.filter((t) => t.occurred_on.startsWith(month))).expense /
            elapsed,
        );
  return (
    <>
      <div className="grid two">
        <article className="card">
          <h3>Most frequent payment method</h3>
          <h2>{methods[0]?.count ? methods[0].name : "—"}</h2>
          <p>{methods[0]?.count || 0} expense payments in this period</p>
        </article>
        <article className="card">
          <h3>Average daily spending in {month}</h3>
          <h2>{average === null ? "—" : money(average)}</h2>
        </article>
      </div>
      <article className="card">
        <h3>Monthly savings trend</h3>
        <div className="chart">
          <ResponsiveContainer>
            <LineChart data={trend}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(v) => money(Number(v) * 100)} />
              <Line dataKey="savings" stroke="#6789c8" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </article>
      <article className="card">
        <h3>
          Category comparison · {month} and {prior}
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>{month}</th>
                <th>{prior}</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {data.categories
                .filter((c) => c.kind === "expense")
                .map((c) => {
                  const sum = (m: string) =>
                    data.transactions
                      .filter(
                        (t) =>
                          t.kind === "expense" &&
                          t.category_id === c.id &&
                          t.occurred_on.startsWith(m),
                      )
                      .reduce((s, t) => s + t.amount_paise, 0);
                  return (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{money(sum(month))}</td>
                      <td>{money(sum(prior))}</td>
                      <td>{money(sum(month) - sum(prior))}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </article>
      <article className="card">
        <h3>Daily spending heatmap · {month}</h3>
        <div className="heatmap">
          {calendar.map((d) => (
            <div
              key={d.date}
              title={d.date + " · " + money(d.value)}
              style={{
                background: d.value
                  ? "rgba(22,134,106," + (0.15 + (d.value / max) * 0.7) + ")"
                  : "var(--line)",
              }}
            >
              <strong>{Number(d.date.slice(8))}</strong>
              <small>{money(d.value)}</small>
            </div>
          ))}
        </div>
      </article>
    </>
  );
}
