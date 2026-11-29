import React, { useState } from "react";
import type { Data, Transaction } from "../types";
import { daysIn, totals, money, dateLabel, today } from "../domain";
export function Calendar({
  data,
  month,
  add,
  render,
}: {
  data: Data;
  month: string;
  add: (s: string) => void;
  render: (t: Transaction[]) => React.ReactNode;
}) {
  const [day, setDay] = useState("");
  const offset = (new Date(month + "-01T00:00:00Z").getUTCDay() + 6) % 7;
  return (
    <article className="card">
      <div className="calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <strong key={d}>{d}</strong>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={"blank" + i} />
        ))}
        {Array.from({ length: daysIn(month) }, (_, i) => {
          const date = month + "-" + String(i + 1).padStart(2, "0"),
            s = totals(
              data!.transactions.filter((t) => t.occurred_on === date),
            ),
            upcoming = data!.recurring_rules.filter(
              (r) => r.active && r.next_due === date,
            );
          return (
            <button
              className={day === date ? "selected" : ""}
              key={date}
              onClick={() => setDay(date)}
            >
              <strong>{i + 1}</strong>
              {s.expense > 0 && (
                <small className="negative">{money(s.expense)}</small>
              )}
              {s.income > 0 && (
                <small className="positive">+{money(s.income)}</small>
              )}
              {upcoming.map((r) => (
                <small key={r.id}>{r.name}</small>
              ))}
            </button>
          );
        })}
      </div>
      {day.startsWith(month) && (
        <>
          <div className="section-head">
            <h3>{dateLabel(day)}</h3>
            <button disabled={day > today()} onClick={() => add(day)}>
              Add transaction
            </button>
          </div>
          {render(data!.transactions.filter((t) => t.occurred_on === day))}
        </>
      )}
    </article>
  );
}
