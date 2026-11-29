import React, { useEffect, useRef } from "react";
import { Wallet, X } from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { money } from "../domain";
export function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Wallet size={28} />
      <p>{text}</p>
    </div>
  );
}
export function Meter({ value, limit }: { value: number; limit: number }) {
  return (
    <div
      className={
        "meter " +
        (value > limit ? "over" : value >= limit * 0.8 ? "warning" : "")
      }
      role="meter"
      aria-label="Progress"
      aria-valuenow={Math.round((value / limit) * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        style={{
          width: Math.min(100, Math.max(0, (value / limit) * 100)) + "%",
        }}
      />
    </div>
  );
}
export function Donut({
  rows,
}: {
  rows: { name: string; value: number; color: string }[];
}) {
  return (
    <>
      <div className="chart">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="name"
              innerRadius={65}
              outerRadius={95}
              paddingAngle={3}
            >
              {rows.map((r) => (
                <Cell key={r.name} fill={r.color} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => money(Number(v) * 100)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="legend">
        {rows.map((r) => (
          <span key={r.name}>
            <i style={{ background: r.color }} />
            {r.name} <strong>{money(r.value * 100)}</strong>
          </span>
        ))}
      </div>
    </>
  );
}
export function Trend({ rows }: { rows: { day: string; expense: number }[] }) {
  return (
    <div className="chart">
      <ResponsiveContainer>
        <LineChart data={rows}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis width={55} />
          <Tooltip formatter={(v) => money(Number(v) * 100)} />
          <Line
            type="monotone"
            dataKey="expense"
            stroke="#16866a"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Bars({
  rows,
}: {
  rows: { month: string; income: number; expense: number; savings: number }[];
}) {
  return (
    <div className="chart">
      <ResponsiveContainer>
        <BarChart data={rows}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="month" />
          <YAxis width={55} />
          <Tooltip formatter={(v) => money(Number(v) * 100)} />
          <Legend />
          <Bar dataKey="income" fill="#16866a" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expense" fill="#d77d74" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => opener?.focus();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="section-head">
        <h2>{title}</h2>
        <button aria-label="Close dialog" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
