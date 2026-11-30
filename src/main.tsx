import { Empty, Meter, Donut, Trend, Bars, Modal } from "./components/ui";
import { Auth } from "./components/Auth";
import { EditorDialog } from "./components/EditorDialog";
import { Ledger } from "./pages/Ledger";
import { Calendar } from "./pages/Calendar";
import { Analytics } from "./pages/Analytics";
import { message, validDate, safeCSV, download } from "./utils";
import React, { useEffect, useState, useCallback, useRef } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  ChartNoAxesCombined,
  Repeat,
  Target,
  CalendarDays,
  Settings,
  Plus,
  ChevronLeft,
  ChevronRight,
  LogOut,
  PanelLeftClose,
  Trash2,
  Copy,
  Pencil,
  Download,
  Menu,
} from "lucide-react";

import type { Session } from "@supabase/supabase-js";
import Papa from "papaparse";
import { db, configured, load, write, remove, rpc, clearCache } from "./api";
import {
  today,
  paise,
  money,
  shiftMonth,
  daysIn,
  totals,
  dateLabel,
} from "./domain";
import type { Data, Table, Transaction, Row } from "./types";
import "./style.css";

const routes = [
  ["Overview", "/", LayoutDashboard],
  ["Transactions", "/transactions", ArrowLeftRight],
  ["Budgets", "/budgets", Wallet],
  ["Analytics", "/analytics", ChartNoAxesCombined],
  ["Recurring Expenses", "/recurring", Repeat],
  ["Savings Goals", "/goals", Target],
  ["Calendar", "/calendar", CalendarDays],
  ["Settings", "/settings", Settings],
] as const;
const colors = [
  "#16866a",
  "#6688cc",
  "#a286bc",
  "#d1a651",
  "#df826e",
  "#74a8a1",
];
type Fields = Record<string, string>;
type Editor = { table: Table; row?: Row; values: Fields };
function WorkspaceLoading({
  issue,
  onRetry,
  onSignOut,
}: {
  issue?: string;
  onRetry?: () => void;
  onSignOut?: () => void;
}) {
  return (
    <main className="workspace-loading">
      <section className="workspace-loading-card" aria-labelledby="workspace-loading-title">
        <div className="workspace-loading-icon" aria-hidden="true">
          <Wallet size={25} />
        </div>
        <h1 id="workspace-loading-title">Ranveer's Personal tracker</h1>
        {issue ? (
          <>
            <p role="alert">{issue}</p>
            <div className="workspace-loading-actions">
              {onRetry && <button onClick={onRetry}>Retry</button>}
              {onSignOut && <button onClick={onSignOut}>Log out</button>}
            </div>
          </>
        ) : (
          <div className="workspace-loading-status" role="status">
            <span className="workspace-loading-spinner" aria-hidden="true" />
            Opening your ledger&hellip;
          </div>
        )}
      </section>
    </main>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(null),
    [ready, setReady] = useState(false),
    [loaded, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(navigator.onLine),
    [month, setMonth] = useState(today().slice(0, 7)),
    [editor, setEditor] = useState<Editor | null>(null),
    [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false),
    [preview, setPreview] = useState<{
      payload: unknown;
      csv: boolean;
      count: number;
    } | null>(null);
  const data = loaded;
  const location = useLocation();
  const userRef = useRef<string | undefined>(undefined);
  const ownerId = session?.user.id;
  const refresh = useCallback(async () => {
    const owner = userRef.current;
    if (!owner || !navigator.onLine) return;
    try {
      const next = await load(owner);
      if (owner === userRef.current) {
        setData(next);
        setError("");
      }
    } catch (e) {
      if (owner === userRef.current) setError(message(e));
    }
  }, []);
  useEffect(() => {
    if (!configured) {
      setReady(true);
      return;
    }
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, s) => {
      const nextOwner = s?.user.id;
      if (nextOwner !== userRef.current) {
        userRef.current = nextOwner;
        setData(null);
        setError("");
        clearCache();
      }
      setSession(s);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (ownerId) void refresh();
  }, [ownerId, refresh]);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      if (!document.hidden) void refresh();
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("focus", update);
    const id = setInterval(update, 60000);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("focus", update);
    };
  }, [refresh]);
  useEffect(() => {
    const theme = data?.preferences[0]?.theme || "system";
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "system" && media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [data]);
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  async function act(fn: () => Promise<unknown>, success = "Saved") {
    setBusy(true);
    try {
      if (!navigator.onLine) throw Error("Connect to the internet to save.");
      await fn();
      setNotice(success);
      await refresh();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function open(
    table: Table,
    row?: Row,
    duplicate = false,
    extra: Fields = {},
  ) {
    const values: Fields = {};
    if (row)
      Object.entries(row).forEach(
        ([k, v]) => (values[k] = v == null ? "" : String(v)),
      );
    setEditor({
      table,
      row: duplicate ? undefined : row,
      values: { ...values, ...extra },
    });
  }
  if (!ready) return <WorkspaceLoading />;
  if (!session || location.pathname === "/recover")
    return <Auth error={error} setError={setError} />;
  if (!data)
    return (
      <WorkspaceLoading
        issue={online ? error : "Reconnect to load your ledger."}
        onRetry={online ? refresh : undefined}
        onSignOut={() => db.auth.signOut()}
      />
    );
  if (!data.preferences.length)
    return (
      <div className="auth">
        <h1>Owner setup required</h1>
        <p>
          This account has no authorized owner profile. Follow the Supabase
          setup in README.md.
        </p>
        <button onClick={() => db.auth.signOut()}>Log out</button>
      </div>
    );
  const selected = data!.transactions.filter((t) =>
      t.occurred_on.startsWith(month),
    ),
    stats = totals(selected),
    balance = totals(data.transactions).savings,
    expenseCategories = data!.categories.filter((c) => c.kind === "expense"),
    budget = data.budgets.find((b) => b.month === month && !b.category_id),
    remaining = budget ? budget.amount_paise - stats.expense : null;
  const elapsed =
    month === today().slice(0, 7)
      ? Number(today().slice(8))
      : month < today().slice(0, 7)
        ? daysIn(month)
        : 0;
  const allowance =
    remaining === null || month < today().slice(0, 7)
      ? null
      : Math.floor(
          Math.max(0, remaining) /
            (daysIn(month) -
              (month === today().slice(0, 7)
                ? Number(today().slice(8)) - 1
                : 0)),
        );
  const cats = expenseCategories
    .map((c, i) => ({
      name: c.name,
      value:
        selected
          .filter((t) => t.kind === "expense" && t.category_id === c.id)
          .reduce((s, t) => s + t.amount_paise, 0) / 100,
      color: c.color === "#116c50" ? colors[i % colors.length] : c.color,
    }))
    .filter((c) => c.value);
  const daily = Array.from({ length: daysIn(month) }, (_, i) => ({
    day: String(i + 1),
    expense:
      selected
        .filter(
          (t) =>
            Number(t.occurred_on.slice(8)) === i + 1 && t.kind === "expense",
        )
        .reduce((s, t) => s + t.amount_paise, 0) / 100,
  }));
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const m = shiftMonth(month, i - 11),
      s = totals(data!.transactions.filter((t) => t.occurred_on.startsWith(m)));
    return {
      month: m.slice(2),
      income: s.income / 100,
      expense: s.expense / 100,
      savings: s.savings / 100,
    };
  });
  const previousMonth = shiftMonth(month, -1),
    prior = totals(
      data!.transactions.filter(
        (t) =>
          t.occurred_on.startsWith(previousMonth) &&
          (month !== today().slice(0, 7) ||
            Number(t.occurred_on.slice(8)) <=
              Math.min(elapsed, daysIn(previousMonth))),
      ),
    );
  const title =
    routes.find((r) => r[1] === location.pathname)?.[0] || "Overview";
  const categoryName = (id: string | null) =>
    data!.categories.find((c) => c.id === id)?.name || "Overall budget";
  async function deleteRow(table: Table, row: Row) {
    if (confirm("Delete this record permanently?"))
      await act(() => remove(table, row.id, row.revision), "Deleted");
  }
  function transactions(rows: Transaction[]) {
    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Transaction</th>
              <th>Date</th>
              <th>Category</th>
              <th>Method</th>
              <th className="right">Amount</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong>{t.name}</strong>
                  {t.notes && <small>{t.notes}</small>}
                </td>
                <td>{dateLabel(t.occurred_on)}</td>
                <td>{categoryName(t.category_id)}</td>
                <td>
                  {
                    data!.payment_methods.find(
                      (m) => m.id === t.payment_method_id,
                    )?.name
                  }
                </td>
                <td
                  className={
                    "right " + (t.kind === "income" ? "positive" : "negative")
                  }
                >
                  {t.kind === "income" ? "+" : "−"}
                  {money(t.amount_paise)}
                </td>
                <td>
                  <div className="actions">
                    <button
                      aria-label={"Edit " + t.name}
                      onClick={() => open("transactions", t)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      aria-label={"Duplicate " + t.name}
                      onClick={() =>
                        open("transactions", t, true, {
                          occurred_on: today(),
                          recurring_id: "",
                        })
                      }
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      aria-label={"Delete " + t.name}
                      onClick={() => deleteRow("transactions", t)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <Empty text="No transactions in this view. Add one to start your record." />
        )}
      </div>
    );
  }
  function goals() {
    return data!.savings_goals.map((g) => {
      const saved = data!.goal_contributions
          .filter((c) => c.goal_id === g.id)
          .reduce((s, c) => s + c.amount_paise, 0),
        months = Math.max(
          1,
          (Number(g.target_date.slice(0, 4)) - Number(today().slice(0, 4))) *
            12 +
            Number(g.target_date.slice(5, 7)) -
            Number(today().slice(5, 7)),
        );
      return (
        <article className="card" key={g.id}>
          <div className="section-head">
            <h3 style={{ color: g.color }}>
              {g.icon} {g.name}
            </h3>
            <button
              onClick={() => open("savings_goals", g)}
              aria-label="Edit goal"
            >
              <Pencil size={16} />
            </button>
          </div>
          <p>{g.description}</p>
          <h2>
            {money(saved)} <small>of {money(g.target_paise)}</small>
          </h2>
          <Meter value={saved} limit={g.target_paise} />
          <p>
            {saved >= g.target_paise
              ? "Goal complete"
              : money(Math.max(0, g.target_paise - saved)) + " remaining"}{" "}
            · {dateLabel(g.target_date)}
          </p>
          <p>
            {money(Math.ceil(Math.max(0, g.target_paise - saved) / months))}
            /month to target
          </p>
          <button
            onClick={() =>
              open("goal_contributions", undefined, false, { goal_id: g.id })
            }
          >
            Add / withdraw allocation
          </button>
          <button
            onClick={() => deleteRow("savings_goals", g)}
            aria-label="Delete goal"
          >
            <Trash2 size={16} />
          </button>
          <details>
            <summary>Contribution history</summary>
            {data!.goal_contributions
              .filter((c) => c.goal_id === g.id)
              .map((c) => (
                <p key={c.id}>
                  {dateLabel(c.occurred_on)} · {money(c.amount_paise)}{" "}
                  <button onClick={() => open("goal_contributions", c)}>
                    Edit
                  </button>
                </p>
              ))}
          </details>
        </article>
      );
    });
  }
  function recurring() {
    return data!.recurring_rules.map((r) => (
      <article className="card" key={r.id}>
        <div className="section-head">
          <h3>{r.name}</h3>
          <span className="pill">{r.active ? "Active" : "Paused"}</span>
        </div>
        <h2>
          {money(r.amount_paise)} <small>/ {r.frequency}</small>
        </h2>
        <p>Next payment · {dateLabel(r.next_due)}</p>
        {r.end_date && <p>Ends {dateLabel(r.end_date)}</p>}
        <div className="actions">
          <button
            disabled={busy || !r.active || r.next_due > today()}
            onClick={() =>
              act(
                () =>
                  rpc("complete_payment", {
                    rule: r.id,
                    expected_date: r.next_due,
                  }),
                "Payment recorded",
              )
            }
          >
            Mark paid
          </button>
          <button
            onClick={() =>
              act(() =>
                write(
                  "recurring_rules",
                  { active: !r.active },
                  r.id,
                  r.revision,
                ),
              )
            }
          >
            {r.active ? "Pause" : "Resume"}
          </button>
          <button onClick={() => open("recurring_rules", r)}>Edit</button>
        </div>
      </article>
    ));
  }
  async function exportBackup() {
    await act(
      async () =>
        download(
          JSON.stringify(await rpc("backup"), null, 2),
          "ledger-backup-" + today() + ".json",
          "application/json",
        ),
      "Backup downloaded",
    );
  }
  async function importFile(file: File) {
    try {
      if (file.size > 5 * 1024 * 1024) throw Error("File must be under 5 MiB.");
      const text = await file.text();
      if (file.name.endsWith(".csv")) {
        const parsed = Papa.parse<Record<string, string>>(text, {
          header: true,
          skipEmptyLines: true,
        });
        if (parsed.errors.length) throw Error(parsed.errors[0].message);
        const rows: (Record<string, string | number> & {
          id: string;
          name: string;
          amount_paise: number;
          occurred_on: string;
        })[] = parsed.data.map((r, i) => {
          if (
            !r.name ||
            !["income", "expense"].includes(r.kind) ||
            !validDate(r.occurred_on) ||
            r.occurred_on > today() ||
            !data!.categories.some(
              (c) => c.id === r.category_id && c.kind === r.kind,
            ) ||
            !data!.payment_methods.some((m) => m.id === r.payment_method_id)
          )
            throw Error(
              "Invalid CSV row " +
                (i + 2) +
                ". Use the exported CSV as a template.",
            );
          return {
            ...r,
            occurred_on: r.occurred_on,
            id: r.id || crypto.randomUUID(),
            amount_paise: paise(r.amount),
            name: r.name.replace(/^'/, ""),
            notes: (r.notes || "").replace(/^'/, ""),
          };
        });
        const seen = new Set<string>();
        const filtered = rows.filter((r) => {
          if (seen.has(r.id)) throw Error("Duplicate ID in file");
          seen.add(r.id);
          const existing = data!.transactions.find((t) => t.id === r.id);
          if (
            existing &&
            (existing.name !== r.name ||
              existing.amount_paise !== r.amount_paise ||
              existing.occurred_on !== r.occurred_on)
          )
            throw Error("An existing ID has conflicting values.");
          return !existing;
        });
        setPreview({ payload: filtered, csv: true, count: filtered.length });
      } else {
        const p = JSON.parse(text);
        if (
          p.schemaVersion !== 1 ||
          p.currency !== "INR" ||
          !Array.isArray(p.transactions) ||
          !Array.isArray(p.categories)
        )
          throw Error("Unsupported backup format");
        setPreview({ payload: p, csv: false, count: p.transactions.length });
      }
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <div className={"app " + (collapsed ? "collapsed" : "")}>
      <aside className={mobile ? "open" : ""}>
        <div className="brand">
          <div className="brand-icon">
            <Wallet size={22} />
          </div>
          <span>
            Ranveer's Personal tracker<small>Your everyday finances</small>
          </span>
        </div>
        <button
          className="collapse"
          aria-label="Collapse sidebar"
          onClick={() => setCollapsed(!collapsed)}
        >
          <PanelLeftClose size={18} />
        </button>
        <nav>
          {routes.map(([label, path, Icon]) => (
            <NavLink end key={path} to={path} onClick={() => setMobile(false)}>
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <small>PRIVATE WORKSPACE</small>
          <p>{session.user.email}</p>
          <button onClick={() => db.auth.signOut()}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="header-label">
            <button
              className="mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobile(!mobile)}
            >
              <Menu />
            </button>
            <span>
              My workspace <span className="muted">/ {title}</span>
            </span>
          </div>
          <span className="pill">{online ? "Cloud connected" : "Offline"}</span>
        </header>
        {!online && (
          <div className="banner">
            You’re offline. Displayed information may be outdated. Reconnect
            to save and synchronize.
          </div>
        )}
        <div className="page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">YOUR PERSONAL FINANCES</p>
              <h1>{title}</h1>
              <p className="muted">
                {title === "Overview"
                  ? "A clear picture of your money, every day."
                  : "Manage your " + title.toLowerCase() + "."}
              </p>
            </div>
            <div className="actions">
              <div className="month-control">
                <button
                  aria-label="Previous month"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                >
                  <ChevronLeft size={17} />
                </button>
                <input
                  aria-label="Selected month"
                  type="month"
                  value={month}
                  onChange={(e) => e.target.value && setMonth(e.target.value)}
                />
                <button
                  aria-label="Next month"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
              <button className="primary" onClick={() => open("transactions")}>
                <Plus size={17} /> Add transaction
              </button>
            </div>
          </div>
          {error && (
            <div className="banner error" role="alert">
              {error}
              <button onClick={() => setError("")}>Dismiss</button>
              <button onClick={refresh}>Refresh</button>
            </div>
          )}
          {location.pathname === "/" && (
            <>
              <div className="metrics">
                {[
                  ["Monthly income", stats.income, "positive", month],
                  ["Monthly expenses", stats.expense, "negative", month],
                  [
                    "Total money left",
                    balance,
                    balance < 0 ? "negative" : "positive",
                    "All time",
                  ],
                  ["Monthly budget", budget?.amount_paise, "", month],
                  [
                    "Monthly surplus",
                    stats.savings,
                    "",
                    "Income less expenses",
                  ],
                ].map(([label, value, cls, period]) => (
                  <article className="card metric" key={label}>
                    <span>{label}</span>
                    <h2 className={String(cls)}>
                      {value == null ? "Not set" : money(Number(value))}
                    </h2>
                    <small>{period}</small>
                  </article>
                ))}
              </div>
              <div className="grid two">
                <article className="card">
                  <div className="section-head">
                    <h3>Spending by category</h3>
                    <span className="pill">This month</span>
                  </div>
                  {cats.length ? (
                    <Donut rows={cats} />
                  ) : (
                    <Empty text="Your spending breakdown will appear here." />
                  )}
                </article>
                <article className="card">
                  <h3>Daily spending</h3>
                  <Trend rows={daily} />
                </article>
              </div>
              <div className="grid three">
                <article className="card">
                  <h3>Budget health</h3>
                  {budget ? (
                    <>
                      <h2>
                        {money(remaining!)} <small>remaining</small>
                      </h2>
                      <Meter
                        value={stats.expense}
                        limit={budget.amount_paise}
                      />
                      <p>
                        {((stats.expense / budget.amount_paise) * 100).toFixed(
                          1,
                        )}
                        % utilized
                      </p>
                    </>
                  ) : (
                    <p>Set a monthly budget to track your allowance.</p>
                  )}
                  <p>
                    Daily allowance ·{" "}
                    {allowance === null ? "—" : money(allowance)}
                  </p>
                </article>
                <article className="card">
                  <h3>Monthly savings</h3>
                  <h2>{money(stats.savings)}</h2>
                  <p>
                    Savings rate ·{" "}
                    {stats.rate === null
                      ? "— (no income)"
                      : stats.rate.toFixed(1) + "%"}
                  </p>
                  <p>
                    Daily average ·{" "}
                    {elapsed
                      ? money(Math.round(stats.expense / elapsed))
                      : "—"}
                  </p>
                </article>
                <article className="card">
                  <h3>Previous month comparison</h3>
                  <h2>{money(stats.expense - prior.expense)}</h2>
                  <p>
                    {prior.expense
                      ? (
                          ((stats.expense - prior.expense) / prior.expense) *
                          100
                        ).toFixed(1) + "% change"
                      : "No prior spending baseline"}
                  </p>
                  <small>
                    {previousMonth}{" "}
                    {month === today().slice(0, 7)
                      ? "through equivalent elapsed day"
                      : "full month"}
                  </small>
                </article>
              </div>
              <article className="card">
                <div className="section-head">
                  <h3>Recent transactions</h3>
                  <NavLink to="/transactions">View all</NavLink>
                </div>
                {transactions(
                  [...selected]
                    .sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))
                    .slice(0, 5),
                )}
              </article>
              <article className="card">
                <h3>Income versus expenses</h3>
                <Bars rows={monthly} />
              </article>
              <h2>Upcoming payments</h2>
              <div className="grid three">{recurring()}</div>
              <h2>Your savings goals</h2>
              <div className="grid three">{goals()}</div>
            </>
          )}
          {location.pathname === "/transactions" && (
            <Ledger data={data} month={month} render={transactions} />
          )}
          {location.pathname === "/budgets" && (
            <>
              <div className="section-head">
                <p>
                  Budgets guide spending and never affect your expense totals.
                </p>
                <div className="actions">
                  <button onClick={() => open("budgets")}>Set budget</button>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Copy missing budgets from last month? Existing budgets stay as entered.",
                        )
                      )
                        void act(() =>
                          rpc("copy_budgets", { target_month: month }),
                        );
                    }}
                  >
                    Copy previous month
                  </button>
                </div>
              </div>
              <div className="grid three">
                {data.budgets
                  .filter((b) => b.month === month)
                  .map((b) => {
                    const spent = selected
                      .filter(
                        (t) =>
                          t.kind === "expense" &&
                          (!b.category_id || t.category_id === b.category_id),
                      )
                      .reduce((s, t) => s + t.amount_paise, 0);
                    return (
                      <article className="card" key={b.id}>
                        <h3>{categoryName(b.category_id)}</h3>
                        <h2>
                          {money(spent)}{" "}
                          <small>/ {money(b.amount_paise)}</small>
                        </h2>
                        <Meter value={spent} limit={b.amount_paise} />
                        <p>
                          {spent > b.amount_paise
                            ? "Exceeded by " + money(spent - b.amount_paise)
                            : money(b.amount_paise - spent) + " remaining"}
                        </p>
                        <button onClick={() => open("budgets", b)}>Edit</button>
                        <button onClick={() => deleteRow("budgets", b)}>
                          Delete
                        </button>
                      </article>
                    );
                  })}
              </div>
              {!data.budgets.some((b) => b.month === month) && (
                <Empty text="Set an overall or category budget for this month." />
              )}
            </>
          )}
          {location.pathname === "/analytics" && (
            <Analytics data={data} month={month} />
          )}
          {location.pathname === "/recurring" && (
            <>
              <div className="section-head">
                <p>
                  Confirm due payments to create expenses. Payments are
                  processed while you use the app.
                </p>
                <button onClick={() => open("recurring_rules")}>
                  New recurring expense
                </button>
              </div>
              <div className="grid three">{recurring()}</div>
              {!data!.recurring_rules.length && (
                <Empty text="Add your rent, bills or subscriptions here." />
              )}
            </>
          )}
          {location.pathname === "/goals" && (
            <>
              <div className="section-head">
                <p>
                  Allocations earmark savings and leave income and expenses
                  unchanged.
                </p>
                <button onClick={() => open("savings_goals")}>
                  New savings goal
                </button>
              </div>
              <div className="grid three">{goals()}</div>
              {!data!.savings_goals.length && (
                <Empty text="Give your savings a purpose. Create your first goal." />
              )}
            </>
          )}
          {location.pathname === "/calendar" && (
            <Calendar
              data={data}
              month={month}
              add={(date) =>
                open("transactions", undefined, false, { occurred_on: date })
              }
              render={transactions}
            />
          )}
          {location.pathname === "/settings" && (
            <>
              <div className="grid two">
                <article className="card">
                  <h3>Account & appearance</h3>
                  <p>{session.user.email}</p>
                  <label>
                    Display name
                    <input
                      defaultValue={data.preferences[0].display_name}
                      onBlur={(e) =>
                        act(async () => {
                          const { error } = await db
                            .from("preferences")
                            .update({ display_name: e.target.value })
                            .eq("user_id", session.user.id);
                          if (error) throw error;
                        })
                      }
                    />
                  </label>
                  <label>
                    Theme
                    <select
                      value={data.preferences[0].theme}
                      onChange={(e) =>
                        act(async () => {
                          const { error } = await db
                            .from("preferences")
                            .update({ theme: e.target.value })
                            .eq("user_id", session.user.id);
                          if (error) throw error;
                        })
                      }
                    >
                      <option>system</option>
                      <option>light</option>
                      <option>dark</option>
                    </select>
                  </label>
                  <p>Indian Rupee · en-IN · Asia/Kolkata</p>
                  <button
                    onClick={() =>
                      act(async () => {
                        const { error } = await db.auth.resetPasswordForEmail(
                          session.user.email!,
                          { redirectTo: window.location.origin + "/recover" },
                        );
                        if (error) throw error;
                      }, "Recovery email requested")
                    }
                  >
                    Send password recovery email
                  </button>
                  <p className="muted">
                    If email delivery fails, use the project-owner recovery
                    procedure in README.md.
                  </p>
                  <button onClick={() => db.auth.signOut()}>Log out</button>
                </article>
                <article className="card">
                  <h3>Backups & data</h3>
                  <p>
                    Downloads contain personal financial information. Store them
                    privately.
                  </p>
                  <div className="actions">
                    <button onClick={exportBackup}>
                      <Download size={16} /> JSON backup
                    </button>
                    <button
                      onClick={() => {
                        const rows = data!.transactions.map((t) => ({
                          id: t.id,
                          name: safeCSV(t.name),
                          amount: (t.amount_paise / 100).toFixed(2),
                          kind: t.kind,
                          category_id: t.category_id,
                          payment_method_id: t.payment_method_id,
                          occurred_on: t.occurred_on,
                          notes: safeCSV(t.notes),
                        }));
                        download(
                          Papa.unparse(
                            rows.length
                              ? rows
                              : [
                                  {
                                    id: "",
                                    name: "",
                                    amount: "",
                                    kind: "",
                                    category_id: "",
                                    payment_method_id: "",
                                    occurred_on: "",
                                    notes: "",
                                  },
                                ],
                          ),
                          "transactions.csv",
                          "text/csv",
                        );
                      }}
                    >
                      CSV export
                    </button>
                  </div>
                  <label>
                    Preview CSV import or JSON restore
                    <input
                      type="file"
                      accept=".csv,.json"
                      onChange={(e) => {
                        if (e.target.files?.[0])
                          void importFile(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <hr />
                  <h3>Reset financial data</h3>
                  <p>
                    Deletes transactions, budgets, goals and allocations.
                    Recurring rules and their payment receipts are also deleted.
                  </p>
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Download a backup before resetting. Continue?",
                        ) &&
                        prompt(
                          "Type RESET to permanently clear financial data",
                        ) === "RESET"
                      )
                        void act(
                          () => rpc("reset_finances"),
                          "Financial data reset",
                        );
                    }}
                  >
                    Reset data
                  </button>
                </article>
              </div>
              <div className="grid two">
                {(["categories", "payment_methods"] as const).map((table) => (
                  <article className="card" key={table}>
                    <div className="section-head">
                      <h3>
                        {table === "categories"
                          ? "Categories"
                          : "Payment methods"}
                      </h3>
                      <button onClick={() => open(table)}>
                        <Plus size={16} /> Add
                      </button>
                    </div>
                    {data[table].map((c) => (
                      <div className="dictionary" key={c.id}>
                        <span>
                          {"icon" in c ? c.icon + " " : ""}
                          {c.name} {"kind" in c && <small>{c.kind}</small>}{" "}
                          {c.archived && <small>Archived</small>}
                        </span>
                        <div>
                          <button
                            onClick={() => open(table, c)}
                            aria-label={"Edit " + c.name}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() =>
                              act(() =>
                                write(
                                  table,
                                  { archived: !c.archived },
                                  c.id,
                                  c.revision,
                                ),
                              )
                            }
                          >
                            {c.archived ? "Restore" : "Archive"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
        <footer>Ranveer's Personal tracker · INR · Asia/Kolkata</footer>
      </main>
      <nav className="bottom-nav">
        {routes.slice(0, 3).map(([label, path, Icon]) => (
          <NavLink end key={path} to={path}>
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
        <button onClick={() => setMobile(!mobile)}>
          <Menu size={20} />
          More
        </button>
      </nav>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {editor && (
        <EditorDialog
          editor={editor}
          data={data}
          month={month}
          busy={busy}
          serverError={error}
          close={() => setEditor(null)}
          save={async (values) => {
            if (
              await act(() =>
                write(
                  editor.table,
                  values,
                  editor.row?.id,
                  editor.row?.revision,
                ),
              )
            )
              setEditor(null);
          }}
        />
      )}
      {preview && (
        <Modal title="Import preview" close={() => setPreview(null)}>
          <p>
            {preview.count} transactions ·{" "}
            {preview.csv
              ? "CSV import will add new IDs and skip duplicates."
              : "Full backup restoration requires an empty workspace. Dictionary records will be replaced."}
          </p>
          <pre>{JSON.stringify(preview.payload, null, 2).slice(0, 4000)}</pre>
          <button
            disabled={busy}
            className="primary"
            onClick={async () => {
              if (
                await act(
                  () =>
                    rpc(
                      preview.csv ? "import_transactions" : "restore_backup",
                      preview.csv
                        ? { rows: preview.payload }
                        : { payload: preview.payload },
                    ),
                  "Import complete",
                )
              )
                setPreview(null);
            }}
          >
            Confirm import
          </button>
        </Modal>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
