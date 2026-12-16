import { z } from "zod";

export const transactionTypes = [
  "Receita",
  "Despesa",
  "Investimento",
  "Transferência",
] as const;

export const paymentMethods = ["Dinheiro", "PIX", "Débito", "Cartão"] as const;

export const transactionSchema = z.object({
  date: z.string().min(1, "Informe a data."),
  description: z.string().trim().min(1, "Informe uma descrição."),
  category: z.string().trim().min(1, "Informe a categoria ou use Não classificada."),
  amount: z.number().positive("O valor deve ser maior que zero."),
  type: z.enum(transactionTypes),
  paymentMethod: z.enum(paymentMethods).nullable(),
  cardId: z.string().optional(),
  paid: z.boolean().nullable(),
  notes: z.string(),
});

export type TransactionType = (typeof transactionTypes)[number];
export type PaymentMethod = (typeof paymentMethods)[number];
export type Transaction = z.infer<typeof transactionSchema> & {
  id: string;
  sourceLabel?: string;
  importedFrom?: string;
  importKey?: string;
  fixedExpenseId?: string;
};

export type AssetKind = "Reserva" | "Investimento" | "Caixa" | "Bem" | "Dívida";

export interface Asset {
  id: string;
  name: string;
  institution: string;
  kind: AssetKind;
  currentAmount: number;
  updatedAt: string;
}

export interface FinanceCard {
  id: string;
  name: string;
  limit: number;
  closingDay: number;
  dueDay: number;
}

export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  category: string;
  dueDay: number;
  active: boolean;
}

export interface Goal {
  id: string;
  name: string;
  kind: "savings" | "property" | "income";
  targetAmount: number | null;
  currentAmount: number | null;
  withdrawalRate: number | null;
  deadline: string;
}

export interface Provision {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  monthlyContribution: number;
}

export interface FinanceData {
  version: 1;
  transactions: Transaction[];
  assets: Asset[];
  cards: FinanceCard[];
  fixedExpenses: FixedExpense[];
  goals: Goal[];
  provisions: Provision[];
}

export const initialFinanceData: FinanceData = {
  version: 1,
  transactions: [],
  assets: [],
  cards: [],
  fixedExpenses: [],
  goals: [
    {
      id: "goal-paraguai",
      name: "Meta Paraguai",
      kind: "savings",
      targetAmount: 5000,
      currentAmount: null,
      withdrawalRate: null,
      deadline: "2027-12-31",
    },
    {
      id: "goal-imovel",
      name: "Meta Imóvel",
      kind: "property",
      targetAmount: null,
      currentAmount: null,
      withdrawalRate: null,
      deadline: "",
    },
    {
      id: "goal-independencia",
      name: "Independência financeira",
      kind: "income",
      targetAmount: 7000,
      currentAmount: null,
      withdrawalRate: null,
      deadline: "",
    },
  ],
  provisions: [],
};

const financeDataSchema = z.object({
  version: z.literal(1),
  transactions: z.array(
    transactionSchema.extend({
      id: z.string(),
      sourceLabel: z.string().optional(),
      importedFrom: z.string().optional(),
      importKey: z.string().optional(),
      fixedExpenseId: z.string().optional(),
    }),
  ),
  assets: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      institution: z.string(),
      kind: z.enum(["Reserva", "Investimento", "Caixa", "Bem", "Dívida"]),
      currentAmount: z.number(),
      updatedAt: z.string(),
    }),
  ),
  cards: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      limit: z.number(),
      closingDay: z.number(),
      dueDay: z.number(),
    }),
  ),
  fixedExpenses: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      amount: z.number(),
      category: z.string(),
      dueDay: z.number(),
      active: z.boolean(),
    }),
  ),
  goals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.enum(["savings", "property", "income"]),
      targetAmount: z.number().nullable(),
      currentAmount: z.number().nullable(),
      withdrawalRate: z.number().nullable(),
      deadline: z.string(),
    }),
  ),
  provisions: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      targetAmount: z.number(),
      currentAmount: z.number(),
      monthlyContribution: z.number(),
    }),
  ),
});

export function readFinanceData(value: string | null): FinanceData {
  if (value === null) return initialFinanceData;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Os dados salvos localmente estão corrompidos.");
  }

  return parseFinanceData(parsed);
}

export function parseFinanceData(value: unknown): FinanceData {
  const result = financeDataSchema.safeParse(value);
  if (!result.success) {
    throw new Error("Os dados salvos não correspondem ao formato financeiro esperado.");
  }
  return result.data;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}
