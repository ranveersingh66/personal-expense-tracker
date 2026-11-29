import React, { useState, useEffect } from "react";
import type { Data, Transaction } from "../types";
export function Ledger({
  data,
  month,
  render,
}: {
  data: Data;
  month: string;
  render: (t: Transaction[]) => React.ReactNode;
}) {
  const [search, setSearch] = useState(""),
    [kind, setKind] = useState(""),
    [category, setCategory] = useState(""),
    [method, setMethod] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [sort, setSort] = useState("date"),
    [page, setPage] = useState(0);
  const rows = data!.transactions
    .filter(
      (t) =>
        (start || end
          ? (!start || t.occurred_on >= start) && (!end || t.occurred_on <= end)
          : t.occurred_on.startsWith(month)) &&
        (!kind || t.kind === kind) &&
        (!category || t.category_id === category) &&
        (!method || t.payment_method_id === method) &&
        (t.name + " " + t.notes).toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "amount"
        ? b.amount_paise - a.amount_paise
        : b.occurred_on.localeCompare(a.occurred_on) ||
          a.id.localeCompare(b.id),
    );
  useEffect(
    () => setPage(0),
    [search, kind, category, method, start, end, sort, month],
  );
  return (
    <article className="card">
      <div className="filters">
        <input
          aria-label="Search transactions"
          placeholder="Search transactions…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Type"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">All types</option>
          <option>income</option>
          <option>expense</option>
        </select>
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {data!.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Payment method"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          <option value="">All methods</option>
          {data!.payment_methods.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label>
          From
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="date">Newest first</option>
          <option value="amount">Largest first</option>
        </select>
      </div>
      {render(rows.slice(page * 50, page * 50 + 50))}
      <div className="section-head">
        <p>{rows.length} transactions</p>
        <div>
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <button
            disabled={(page + 1) * 50 >= rows.length}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </article>
  );
}
