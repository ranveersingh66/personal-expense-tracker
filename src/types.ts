export type Kind = "income" | "expense";
export interface Row {
  id: string;
  user_id: string;
  updated_at: string;
  created_at: string;
  revision: number;
}
export interface Category extends Row {
  name: string;
  kind: Kind;
  color: string;
  icon: string;
  archived: boolean;
}
export interface Method extends Row {
  name: string;
  archived: boolean;
}
export interface Transaction extends Row {
  name: string;
  amount_paise: number;
  kind: Kind;
  category_id: string;
  payment_method_id: string;
  occurred_on: string;
  notes: string;
  recurring_id: string | null;
}
export interface Budget extends Row {
  month: string;
  category_id: string | null;
  amount_paise: number;
}
export interface Rule extends Row {
  name: string;
  amount_paise: number;
  category_id: string;
  payment_method_id: string;
  anchor_date: string;
  next_due: string;
  end_date: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  active: boolean;
}
export interface Goal extends Row {
  name: string;
  target_paise: number;
  target_date: string;
  description: string;
  icon: string;
  color: string;
}
export interface Contribution extends Row {
  goal_id: string;
  amount_paise: number;
  occurred_on: string;
  notes: string;
}
export interface Preferences {
  user_id: string;
  theme: "light" | "dark" | "system";
  display_name: string;
}
export interface Data {
  categories: Category[];
  payment_methods: Method[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring_rules: Rule[];
  savings_goals: Goal[];
  goal_contributions: Contribution[];
  preferences: Preferences[];
}
export type Table = keyof Data;
