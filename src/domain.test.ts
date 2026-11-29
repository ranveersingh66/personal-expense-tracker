import { describe, it, expect } from "vitest";
import { paise, totals, shiftMonth, daysIn, nextDue } from "./domain";
import type { Transaction } from "./types";
describe("financial amounts", () => {
  it("parses decimal strings exactly", () => {
    expect(paise("0.29")).toBe(29);
    expect(paise("100000.01")).toBe(10000001);
  });
  it("rejects invalid amounts", () => {
    for (const s of ["0", "-1", "1.111", "Infinity", "1e3", ""])
      expect(() => paise(s)).toThrow();
  });
  it("keeps savings separate and handles zero income", () => {
    expect(totals([])).toEqual({
      income: 0,
      expense: 0,
      savings: 0,
      rate: null,
    });
    const rows = [
      { kind: "income", amount_paise: 5000000 },
      { kind: "expense", amount_paise: 1200000 },
    ] as Transaction[];
    expect(totals(rows)).toEqual({
      income: 5000000,
      expense: 1200000,
      savings: 3800000,
      rate: 76,
    });
    expect(
      totals([{ kind: "expense", amount_paise: 100 }] as Transaction[]).savings,
    ).toBe(-100);
  });
});
describe("calendar boundaries", () => {
  it("crosses years and leap months", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(daysIn("2024-02")).toBe(29);
    expect(daysIn("2025-02")).toBe(28);
  });
  it("clamps recurring dates without anchor drift", () => {
    expect(nextDue("2024-01-31", "monthly", "2024-01-31")).toBe("2024-02-29");
    expect(nextDue("2024-01-31", "monthly", "2024-02-29")).toBe("2024-03-31");
    expect(nextDue("2024-02-29", "yearly", "2024-02-29")).toBe("2025-02-28");
  });
});
