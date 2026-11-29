import { useState, useRef } from "react";
import type { Data, Table, Row } from "../types";
import { today, paise } from "../domain";
import { message } from "../utils";
import { Modal } from "./ui";
type Fields = Record<string, string>;
type Editor = { table: Table; row?: Row; values: Fields };
export function EditorDialog({
  editor,
  data,
  month,
  busy,
  serverError,
  close,
  save,
}: {
  editor: Editor;
  data: Data;
  month: string;
  busy: boolean;
  serverError: string;
  close: () => void;
  save: (v: object) => Promise<void>;
}) {
  const createId = useRef(crypto.randomUUID());
  const [values, setValues] = useState<Fields>({
      kind: "expense",
      direction: Number(editor.values.amount_paise) < 0 ? "withdraw" : "add",
      occurred_on: today(),
      month,
      anchor_date: today(),
      next_due: today(),
      frequency: "monthly",
      color: "#116c50",
      icon: "●",
      ...editor.values,
    }),
    [error, setError] = useState("");
  const table = editor.table;
  const get = (name: string) => values[name] || "";
  const set = (name: string, value: string) =>
    setValues((v) => ({ ...v, [name]: value }));
  const field = (
    name: string,
    label: string,
    type = "text",
    required = true,
  ) => (
    <label key={name}>
      {label}
      <input
        name={name}
        type={type}
        required={required}
        maxLength={type === "text" ? 2000 : undefined}
        value={get(name)}
        onChange={(e) => set(name, e.target.value)}
      />
    </label>
  );
  const select = (
    name: string,
    label: string,
    options: { id: string; name: string }[],
    optional = false,
  ) => (
    <label>
      {label}
      <select
        required={!optional}
        value={get(name)}
        onChange={(e) => set(name, e.target.value)}
      >
        <option value="">{optional ? "Overall budget" : "Choose…"}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
  const amount = table === "savings_goals" ? "target_paise" : "amount_paise";
  return (
    <Modal
      title={(editor.row ? "Edit " : "Add ") + table.replaceAll("_", " ")}
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const v: Record<string, unknown> = editor.row
              ? {}
              : { id: createId.current };
            const names =
              table === "transactions"
                ? [
                    "name",
                    "kind",
                    "category_id",
                    "payment_method_id",
                    "occurred_on",
                    "notes",
                  ]
                : table === "budgets"
                  ? ["month", "category_id"]
                  : table === "recurring_rules"
                    ? [
                        "name",
                        "category_id",
                        "payment_method_id",
                        "anchor_date",
                        "next_due",
                        "end_date",
                        "frequency",
                      ]
                    : table === "savings_goals"
                      ? ["name", "target_date", "description", "icon", "color"]
                      : table === "goal_contributions"
                        ? ["goal_id", "occurred_on", "notes"]
                        : table === "categories"
                          ? ["name", "kind", "color", "icon"]
                          : ["name"];
            for (const n of names) v[n] = get(n);
            if (
              [
                "transactions",
                "budgets",
                "recurring_rules",
                "savings_goals",
                "goal_contributions",
              ].includes(table)
            ) {
              const raw =
                get("amount") ||
                (values[amount]
                  ? String(Math.abs(Number(values[amount])) / 100)
                  : "");
              v[amount] =
                paise(raw) *
                (table === "goal_contributions" &&
                get("direction") === "withdraw"
                  ? -1
                  : 1);
            }
            if (table === "budgets") v.category_id = get("category_id") || null;
            if (table === "recurring_rules")
              v.end_date = get("end_date") || null;
            await save(v);
          } catch (e) {
            setError(message(e));
          }
        }}
      >
        {[
          "transactions",
          "recurring_rules",
          "savings_goals",
          "categories",
          "payment_methods",
        ].includes(table) && field("name", "Name")}
        {["transactions", "categories"].includes(table) &&
          select("kind", "Type", [
            { id: "expense", name: "Expense" },
            { id: "income", name: "Income" },
          ])}
        {[
          "transactions",
          "budgets",
          "recurring_rules",
          "savings_goals",
          "goal_contributions",
        ].includes(table) && (
          <label>
            Amount in INR
            <input
              required
              inputMode="decimal"
              value={
                get("amount") ||
                (values[amount]
                  ? String(Math.abs(Number(values[amount])) / 100)
                  : "")
              }
              onChange={(e) => {
                setValues((v) => ({
                  ...v,
                  amount: e.target.value,
                  [amount]: "",
                }));
              }}
              placeholder="0.00"
            />
          </label>
        )}
        {["transactions", "budgets", "recurring_rules"].includes(table) &&
          select(
            "category_id",
            "Category",
            data!.categories.filter(
              (c) =>
                (!c.archived || c.id === get("category_id")) &&
                c.kind === (table === "transactions" ? get("kind") : "expense"),
            ),
            table === "budgets",
          )}
        {["transactions", "recurring_rules"].includes(table) &&
          select(
            "payment_method_id",
            "Payment method",
            data!.payment_methods.filter(
              (m) => !m.archived || m.id === get("payment_method_id"),
            ),
          )}
        {["transactions", "goal_contributions"].includes(table) &&
          field("occurred_on", "Date", "date")}
        {["transactions", "goal_contributions"].includes(table) &&
          field("notes", "Notes", "text", false)}
        {table === "budgets" && field("month", "Month", "month")}
        {table === "recurring_rules" && (
          <>
            {select(
              "frequency",
              "Frequency",
              ["weekly", "monthly", "yearly"].map((id) => ({ id, name: id })),
            )}
            {field("anchor_date", "Start date", "date")}
            {field("next_due", "Next payment", "date")}
            {field("end_date", "End date", "date", false)}
          </>
        )}
        {table === "savings_goals" && (
          <>
            {field("target_date", "Target date", "date")}
            {field("description", "Description", "text", false)}
          </>
        )}
        {["categories", "savings_goals"].includes(table) && (
          <>
            {field("icon", "Icon or emoji")}
            {field("color", "Color", "color")}
          </>
        )}
        {table === "goal_contributions" && (
          <>
            {select("goal_id", "Goal", data!.savings_goals)}
            {select("direction", "Allocation", [
              { id: "add", name: "Add savings" },
              { id: "withdraw", name: "Withdraw savings" },
            ])}
          </>
        )}
        {(error || serverError) && (
          <p className="negative" role="alert">
            {error || serverError}
          </p>
        )}
        <div className="dialog-footer">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="primary">
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
