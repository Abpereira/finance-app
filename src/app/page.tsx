"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  Download,
  FileUp,
  LayoutDashboard,
  Landmark,
  LogOut,
  PiggyBank,
  Plus,
  ReceiptText,
  Target,
  Trash2,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as XLSX from "xlsx";
import {
  formatCurrency,
  initialFinanceData,
  paymentMethods,
  parseFinanceData,
  transactionSchema,
  transactionTypes,
  type Asset,
  type AssetKind,
  type FinanceCard,
  type FinanceData,
  type FixedExpense,
  type Goal,
  type PaymentMethod,
  type Provision,
  type Transaction,
  type TransactionType,
} from "@/lib/finance";
import type { User } from "@supabase/supabase-js";
import AuthForm from "@/app/auth-form";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { queueFinanceSave } from "@/lib/supabase/save-queue";

const categoryColors = ["#0f766e", "#8b5cf6", "#f59e0b", "#ec4899", "#2563eb", "#64748b"];
const subscribeToDate = () => () => {};
const localDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const getBrowserToday = () => localDateKey(new Date());
const getServerDate = () => "";
const transactionEntrySchema = transactionSchema.extend({ date: z.string() });

const navItems = [
  { label: "Visão geral", icon: LayoutDashboard },
  { label: "Movimentos", icon: ReceiptText },
  { label: "Cartões", icon: CreditCard },
  { label: "Custos fixos", icon: Landmark },
  { label: "Patrimônio", icon: WalletCards },
  { label: "Metas", icon: Target },
  { label: "Provisões", icon: Boxes },
  { label: "Relatórios", icon: BarChart3 },
] as const;

type ViewName = (typeof navItems)[number]["label"];

const viewDescriptions: Record<ViewName, string> = {
  "Visão geral": "Resumo atualizado com os dados registrados neste navegador.",
  Movimentos: "Registre e consulte receitas, despesas, investimentos e transferências.",
  Cartões: "Cadastre cartões e acompanhe compras e utilização a partir dos movimentos.",
  "Custos fixos": "Organize recorrências e gere seus lançamentos mensais sem duplicar registros.",
  Patrimônio: "Registre caixa, investimentos, bens e dívidas para acompanhar seu patrimônio.",
  Metas: "Defina valores atuais e alvos sem presumir saldos ainda não confirmados.",
  Provisões: "Planeje fundos para despesas previsíveis e acompanhe seus aportes.",
  Relatórios: "Consulte o resumo mensal calculado a partir dos lançamentos registrados.",
};

function createId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showAmountIfRecorded(value: number, hasRecord: boolean): string {
  return hasRecord ? formatCurrency(value) : "—";
}

function currentMonthKey(): string {
  return localDateKey(new Date()).slice(0, 7);
}

function monthName(month: string): string {
  const [year, value] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(year, value - 1, 1),
  );
}

function dateFromExcel(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    const date = XLSX.SSF.parse_date_code(value);
    if (!date) return null;
    return `${date.y}-${String(date.m).padStart(2, "0")}-${String(date.d).padStart(2, "0")}`;
  }
  if (typeof value === "string") {
    const isoDate = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoDate) return `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;
    const monthYear = value.match(/^([A-Za-zÀ-ÿ]{3,})\/(\d{4})$/);
    if (monthYear) {
      const months: Record<string, string> = {
        jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06",
        jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
      };
      const month = months[monthYear[1].slice(0, 3).toLocaleLowerCase("pt-BR")];
      return month ? `${monthYear[2]}-${month}-01` : null;
    }
  }
  return null;
}

function numericValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const normalized = value.trim().replace(/[R$\s]/g, "");
  if (!normalized) return null;
  const comma = normalized.lastIndexOf(",");
  const dot = normalized.lastIndexOf(".");
  const numberText =
    comma > dot
      ? normalized.replace(/\./g, "").replace(",", ".")
      : normalized.replace(/,/g, "");
  const parsed = Number(numberText);
  return Number.isFinite(parsed) ? parsed : null;
}

function readFormNumber(form: HTMLFormElement, name: string): number {
  return Number(new FormData(form).get(name));
}

function MetricCard({
  title,
  value,
  detail,
  icon: Icon,
  positive,
}: {
  title: string;
  value: string;
  detail: string;
  icon: typeof CircleDollarSign;
  positive?: boolean;
}) {
  return (
    <div className="metric-card">
      <div className="metric-heading">
        <span>{title}</span>
        <div className="metric-icon"><Icon size={18} /></div>
      </div>
      <strong>{value}</strong>
      <div className={`metric-detail ${positive ? "positive" : ""}`}>
        {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
        {detail}
      </div>
    </div>
  );
}

function Panel({
  title,
  eyebrow,
  children,
  action,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h3>{title}</h3>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export default function Home() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [activeView, setActiveView] = useState<ViewName>("Visão geral");
  const [writeError, setWriteError] = useState("");
  const [unsavedData, setUnsavedData] = useState<FinanceData | null>(null);
  const [notice, setNotice] = useState("");
  const [monthOverride, setMonthOverride] = useState("");
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [importing, setImporting] = useState(false);
  const [reportYearOverride, setReportYearOverride] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(supabase !== null);
  const [authError, setAuthError] = useState("");
  const [loadedDataKey, setLoadedDataKey] = useState("");
  const [loadErrorState, setLoadErrorState] = useState<{ key: string; message: string } | null>(null);
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [data, setData] = useState<FinanceData>(initialFinanceData);
  const browserToday = useSyncExternalStore(subscribeToDate, getBrowserToday, getServerDate);
  const loadKey = user ? `${user.id}:${loadAttempt}` : "";
  const loadError = loadErrorState?.key === loadKey ? loadErrorState.message : "";
  const dataReady = Boolean(loadKey) && loadedDataKey === loadKey;
  const dataError = writeError || authError;
  const month = monthOverride || browserToday.slice(0, 7);
  const setMonth = setMonthOverride;
  const reportYear = reportYearOverride || browserToday.slice(0, 4);
  const setReportYear = setReportYearOverride;

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession()
      .then(({ data: sessionData, error }) => {
        if (!active) return;
        if (error) setAuthError(`Não foi possível verificar a sessão: ${error.message}`);
        setUser(sessionData.session?.user ?? null);
        setAuthLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAuthError(
          `Não foi possível verificar a sessão: ${
            error instanceof Error ? error.message : "erro inesperado"
          }`,
        );
        setAuthLoading(false);
      });

    const { data: authData } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setAuthError("");
      setWriteError("");
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setLoadedDataKey("");
        setHouseholdId(null);
      }
    });

    return () => {
      active = false;
      authData.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!user || !supabase) return;

    let active = true;
    const requestKey = `${user.id}:${loadAttempt}`;
    const loadData = async () => {
      try {
        const { data: membership, error: membershipError } = await supabase
          .from("household_members")
          .select("household_id")
          .eq("user_id", user.id)
          .eq("role", "owner")
          .maybeSingle();

        if (!active) return;
        if (membershipError) throw new Error(`Não foi possível localizar a família: ${membershipError.message}`);
        if (!membership) {
          throw new Error("Sua conta ainda não tem uma família associada. Confira a migration de inicialização do Supabase.");
        }

        setHouseholdId(membership.household_id);
        const { data: storedData, error: dataError } = await supabase
          .from("household_finance_data")
          .select("data")
          .eq("household_id", membership.household_id)
          .maybeSingle();

        if (!active) return;
        if (dataError) throw new Error(`Não foi possível carregar os dados financeiros: ${dataError.message}`);
        setData(storedData ? parseFinanceData(storedData.data) : initialFinanceData);
        setHouseholdId(membership.household_id);
        setLoadedDataKey(requestKey);
      } catch (error) {
        if (!active) return;
        setLoadErrorState({
          key: requestKey,
          message: error instanceof Error ? error.message : "Os dados do Supabase estão inválidos.",
        });
      }
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [user, supabase, loadAttempt]);

  const transactionForm = useForm({
    resolver: zodResolver(transactionEntrySchema),
    defaultValues: {
      date: "",
      description: "",
      category: "Não classificada",
      amount: 0,
      type: "Despesa" as TransactionType,
      paymentMethod: "PIX" as PaymentMethod,
      cardId: "",
      paid: true,
      notes: "",
    },
  });
  const watchedPaymentMethod = useWatch({
    control: transactionForm.control,
    name: "paymentMethod",
  });
  const watchedDate = useWatch({
    control: transactionForm.control,
    name: "date",
  });

  const monthTransactions = useMemo(
    () => data.transactions.filter((item) => item.date.slice(0, 7) === month),
    [data.transactions, month],
  );
  const income = monthTransactions
    .filter((item) => item.type === "Receita")
    .reduce((sum, item) => sum + item.amount, 0);
  const expenses = monthTransactions
    .filter((item) => item.type === "Despesa")
    .reduce((sum, item) => sum + item.amount, 0);
  const investments = monthTransactions
    .filter((item) => item.type === "Investimento")
    .reduce((sum, item) => sum + item.amount, 0);
  const monthlyBalance = income - expenses - investments;
  const reserveTotal = data.assets
    .filter((asset) => asset.kind === "Reserva")
    .reduce((sum, asset) => sum + asset.currentAmount, 0);
  const investmentTotal = data.assets
    .filter((asset) => asset.kind === "Investimento")
    .reduce((sum, asset) => sum + asset.currentAmount, 0);
  const netWorth = data.assets.reduce(
    (sum, asset) => sum + (asset.kind === "Dívida" ? -asset.currentAmount : asset.currentAmount),
    0,
  );
  const recentTransactions = [...monthTransactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const categoryTotals = Object.values(
    monthTransactions
      .filter((item) => item.type === "Despesa" && item.category !== "Não classificada")
      .reduce<Record<string, { name: string; value: number }>>((totals, item) => {
        totals[item.category] ??= { name: item.category, value: 0 };
        totals[item.category].value += item.amount;
        return totals;
      }, {}),
  );
  const cardTotals = data.cards.map((card) => ({
    ...card,
    value: monthTransactions
      .filter((item) => item.cardId === card.id && item.type === "Despesa")
      .reduce((sum, item) => sum + item.amount, 0),
  }));
  const annualTransactions = data.transactions.filter((item) => item.date.startsWith(reportYear));
  const yearIncome = annualTransactions
    .filter((item) => item.type === "Receita")
    .reduce((sum, item) => sum + item.amount, 0);
  const yearExpenses = annualTransactions
    .filter((item) => item.type === "Despesa")
    .reduce((sum, item) => sum + item.amount, 0);
  const yearInvestments = annualTransactions
    .filter((item) => item.type === "Investimento")
    .reduce((sum, item) => sum + item.amount, 0);
  const reportYears = Array.from({ length: 10 }, (_, index) =>
    String(Number(reportYear) - index),
  );

  const saveSnapshot = (snapshot: FinanceData, successMessage?: string) => {
    if (!supabase || !householdId) {
      setWriteError("Não foi possível identificar a família no Supabase.");
      return false;
    }

    const save = async () => {
      try {
        const { error } = await supabase
          .from("household_finance_data")
          .upsert(
            {
              household_id: householdId,
              data: snapshot,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "household_id" },
          );
        if (error) throw error;
        setUnsavedData(null);
        setWriteError("");
        if (successMessage) setNotice(successMessage);
      } catch (error) {
        setUnsavedData(snapshot);
        setWriteError(
          `Não foi possível sincronizar com o Supabase: ${
            error instanceof Error ? error.message : "erro inesperado"
          }`,
        );
      }
    };

    queueFinanceSave(save);
    return true;
  };

  const updateData = (update: (current: FinanceData) => FinanceData, successMessage?: string) => {
    if (!dataReady || loadError || !supabase || !householdId) {
      setWriteError("Os dados financeiros ainda não estão prontos para serem alterados.");
      return false;
    }
    const updated = update(data);
    setData(updated);
    return saveSnapshot(updated, successMessage);
  };

  const submitTransaction = transactionForm.handleSubmit((values) => {
    const result = transactionSchema.safeParse({
      ...values,
      date: values.date || browserToday,
    });
    if (!result.success) {
      transactionForm.setError("date", { message: "Informe uma data válida." });
      return;
    }
    const transaction: Transaction = {
      ...result.data,
      cardId: result.data.paymentMethod === "Cartão" ? result.data.cardId : "",
      id: createId(),
    };
    const saved = updateData((current) => ({
      ...current,
      transactions: [transaction, ...current.transactions],
    }), "Lançamento salvo neste navegador.");
    if (!saved) return;
    transactionForm.reset({
      date: browserToday,
      description: "",
      category: "Não classificada",
      amount: 0,
      type: "Despesa",
      paymentMethod: "PIX",
      cardId: "",
      paid: true,
      notes: "",
    });
    setShowTransactionForm(false);
  });

  const importWorkbook = async (event: FormEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    setNotice("");
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      const sheet = workbook.Sheets["Lançamentos"];
      if (!sheet) throw new Error("Não encontrei a aba “Lançamentos” nesse arquivo.");
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
      const headerIndex = rows.findIndex(
        (row) => row[0] === "Data" && row[1] === "Tipo" && row[2] === "Categoria",
      );
      if (headerIndex < 0) throw new Error("A aba “Lançamentos” não tem as colunas esperadas.");

      const imported: Transaction[] = [];
      let ignoredRows = 0;
      rows.slice(headerIndex + 1).forEach((row, index) => {
        const [rawDate, rawType, rawLabel, rawDescription, rawAmount, rawStatus, rawOrigin] = row;
        if (!rawDate && !rawLabel && !rawAmount) return;
        const date = dateFromExcel(rawDate);
        const amount = numericValue(rawAmount);
        if (
          !date ||
          !transactionTypes.includes(rawType as TransactionType) ||
          amount === null ||
          amount === 0
        ) {
          ignoredRows += 1;
          return;
        }
        const sourceLabel = String(rawLabel ?? "").trim();
        const originalDescription = String(rawDescription ?? "").trim();
        const origin = String(rawOrigin ?? "").trim();
        imported.push({
          id: createId(),
          date,
          description: sourceLabel || originalDescription || "Movimentação importada",
          category: "Não classificada",
          amount: Math.abs(amount),
          type: rawType as TransactionType,
          paymentMethod: null,
          paid: rawStatus === "Pago" ? true : rawStatus === "Pendente" ? false : null,
          notes: [
            "Registro importado; forma de pagamento não informada no arquivo.",
            rawStatus && `Situação original: ${String(rawStatus)}`,
            originalDescription && `Descrição original: ${originalDescription}`,
            origin && `Origem: ${origin}`,
          ]
            .filter(Boolean)
            .join(" "),
          sourceLabel: sourceLabel || undefined,
          importedFrom: file.name,
          importKey: `${file.name}:${headerIndex + index + 1}`,
        });
      });

      const knownKeys = new Set(
        data.transactions.map((transaction) => transaction.importKey).filter(Boolean),
      );
      const newRows = imported.filter(
        (transaction) => !transaction.importKey || !knownKeys.has(transaction.importKey),
      );
      updateData((current) => ({
        ...current,
        transactions: [...newRows, ...current.transactions],
      }),
        `${newRows.length} registro(s) importado(s) sem classificação. ${
          ignoredRows ? `${ignoredRows} linha(s) ignorada(s) por falta de dados válidos.` : ""
        }`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Não foi possível importar o arquivo.");
    } finally {
      setImporting(false);
      input.value = "";
    }
  };

  const addAsset = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const schema = z.object({
      name: z.string().trim().min(1),
      institution: z.string().trim(),
      kind: z.enum(["Reserva", "Investimento", "Caixa", "Bem", "Dívida"]),
      currentAmount: z.coerce.number().positive(),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Preencha a descrição e informe um valor maior que zero.");
      return;
    }
    const asset: Asset = { ...result.data, id: createId(), updatedAt: new Date().toISOString() };
    const saved = updateData((current) => ({ ...current, assets: [asset, ...current.assets] }), "Item patrimonial registrado.");
    if (!saved) return;
    form.reset();
  };

  const addCard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const schema = z.object({
      name: z.string().trim().min(1),
      limit: z.coerce.number().nonnegative(),
      closingDay: z.coerce.number().int().min(1).max(31),
      dueDay: z.coerce.number().int().min(1).max(31),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Preencha o nome e os dias de fechamento e vencimento (1 a 31).");
      return;
    }
    const card: FinanceCard = { ...result.data, id: createId() };
    const saved = updateData((current) => ({ ...current, cards: [card, ...current.cards] }), "Cartão cadastrado.");
    if (!saved) return;
    form.reset();
  };

  const addFixedExpense = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const schema = z.object({
      name: z.string().trim().min(1),
      amount: z.coerce.number().positive(),
      category: z.string().trim().min(1),
      dueDay: z.coerce.number().int().min(1).max(31),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Preencha todos os dados do custo fixo e informe valores válidos.");
      return;
    }
    const fixedExpense: FixedExpense = { ...result.data, id: createId(), active: true };
    const saved = updateData((current) => ({
      ...current,
      fixedExpenses: [fixedExpense, ...current.fixedExpenses],
    }), "Custo fixo cadastrado.");
    if (!saved) return;
    form.reset();
  };

  const toggleFixedExpense = (id: string) => {
    updateData((current) => ({
      ...current,
      fixedExpenses: current.fixedExpenses.map((expense) =>
        expense.id === id ? { ...expense, active: !expense.active } : expense,
      ),
    }), "Status da recorrência atualizado.");
  };

  const deleteFixedExpense = (id: string) => {
    updateData((current) => ({
      ...current,
      fixedExpenses: current.fixedExpenses.filter((expense) => expense.id !== id),
    }), "Custo fixo removido.");
  };

  const generateFixedExpenses = () => {
    const [year, monthNumber] = month.split("-").map(Number);
    const lastDay = new Date(year, monthNumber, 0).getDate();
    const generated = data.fixedExpenses
      .filter((expense) => expense.active)
      .filter(
        (expense) =>
          !data.transactions.some(
            (transaction) =>
              transaction.fixedExpenseId === expense.id &&
              transaction.date.slice(0, 7) === month,
          ),
      )
      .map((expense): Transaction => ({
        id: createId(),
        fixedExpenseId: expense.id,
        date: `${month}-${String(Math.min(expense.dueDay, lastDay)).padStart(2, "0")}`,
        description: expense.name,
        category: expense.category,
        amount: expense.amount,
        type: "Despesa",
        paymentMethod: null,
        paid: false,
        notes: "Gerado a partir do custo fixo cadastrado.",
      }));
    if (!generated.length) {
      setNotice("Não há custos fixos ativos para gerar neste mês, ou todos já foram gerados.");
      return;
    }
    updateData(
      (current) => ({ ...current, transactions: [...generated, ...current.transactions] }),
      `${generated.length} lançamento(s) pendente(s) gerado(s) para ${monthName(month)}.`,
    );
  };

  const addProvision = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const schema = z.object({
      name: z.string().trim().min(1),
      targetAmount: z.coerce.number().positive(),
      currentAmount: z.coerce.number().nonnegative(),
      monthlyContribution: z.coerce.number().nonnegative(),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Informe o nome, o objetivo e valores válidos para a provisão.");
      return;
    }
    const provision: Provision = { ...result.data, id: createId() };
    const saved = updateData((current) => ({ ...current, provisions: [provision, ...current.provisions] }), "Provisão cadastrada.");
    if (!saved) return;
    form.reset();
  };

  const saveGoal = (event: FormEvent<HTMLFormElement>, goal: Goal) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const nullableNumber = (name: string) => {
      const value = String(values.get(name) ?? "").trim();
      return value ? Number(value) : null;
    };
    const schema = z.object({
      targetAmount: z.number().positive().nullable(),
      currentAmount: z.number().nonnegative().nullable(),
      withdrawalRate: z.number().positive().max(100).nullable(),
      deadline: z.string(),
    });
    const result = schema.safeParse({
      targetAmount: nullableNumber("targetAmount"),
      currentAmount: nullableNumber("currentAmount"),
      withdrawalRate: nullableNumber("withdrawalRate"),
      deadline: String(values.get("deadline") ?? ""),
    });
    if (!result.success) {
      setNotice("Confira os valores preenchidos na meta.");
      return;
    }
    updateData((current) => ({
      ...current,
      goals: current.goals.map((item) => item.id === goal.id ? { ...item, ...result.data } : item),
    }), "Meta atualizada.");
  };

  const recordGoalMovement = (event: FormEvent<HTMLFormElement>, goal: Goal) => {
    event.preventDefault();
    if (goal.currentAmount === null) {
      setNotice("Informe e salve primeiro o saldo atual confirmado da meta.");
      return;
    }
    const form = event.currentTarget;
    const schema = z.object({
      action: z.enum(["aporte", "resgate"]),
      amount: z.coerce.number().positive(),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Informe um valor válido para o aporte ou resgate.");
      return;
    }
    if (result.data.action === "resgate" && result.data.amount > goal.currentAmount) {
      setNotice("O resgate não pode ser maior que o saldo registrado da meta.");
      return;
    }
    const nextAmount = result.data.action === "aporte"
      ? goal.currentAmount + result.data.amount
      : goal.currentAmount - result.data.amount;
    const movement: Transaction = {
      id: createId(),
      date: browserToday,
      description: `${result.data.action === "aporte" ? "Aporte" : "Resgate"} · ${goal.name}`,
      category: "Não classificada",
      amount: result.data.amount,
      type: "Transferência",
      paymentMethod: null,
      paid: true,
      notes: "Movimentação registrada na meta; forma de pagamento não informada.",
    };
    const saved = updateData((current) => ({
      ...current,
      goals: current.goals.map((item) =>
        item.id === goal.id ? { ...item, currentAmount: nextAmount } : item,
      ),
      transactions: [movement, ...current.transactions],
    }), `${result.data.action === "aporte" ? "Aporte" : "Resgate"} registrado.`);
    if (saved) form.reset();
  };

  const addGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const schema = z.object({
      name: z.string().trim().min(1),
      kind: z.enum(["savings", "property"]),
      targetAmount: z.coerce.number().positive(),
      deadline: z.string(),
    });
    const result = schema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      setNotice("Informe o nome, o tipo e o valor alvo da meta.");
      return;
    }
    const goal: Goal = {
      ...result.data,
      id: createId(),
      currentAmount: null,
      withdrawalRate: null,
    };
    const saved = updateData((current) => ({ ...current, goals: [...current.goals, goal] }), "Meta adicionada.");
    if (!saved) return;
    form.reset();
  };

  const updateProvision = (provision: Provision, amount: number) => {
    if (!Number.isFinite(amount) || amount < 0) {
      setNotice("O saldo da provisão não pode ser negativo.");
      return;
    }
    updateData((current) => ({
      ...current,
      provisions: current.provisions.map((item) =>
        item.id === provision.id ? { ...item, currentAmount: amount } : item,
      ),
    }), "Saldo da provisão atualizado.");
  };

  const deleteTransaction = (id: string) => {
    updateData((current) => ({
      ...current,
      transactions: current.transactions.filter((item) => item.id !== id),
    }), "Lançamento removido.");
  };

  const deleteAsset = (id: string) => {
    updateData((current) => ({ ...current, assets: current.assets.filter((item) => item.id !== id) }), "Item patrimonial removido.");
  };

  const deleteCard = (id: string) => {
    updateData((current) => ({
      ...current,
      cards: current.cards.filter((item) => item.id !== id),
      transactions: current.transactions.map((item) =>
        item.cardId === id ? { ...item, cardId: "" } : item,
      ),
    }), "Cartão removido. Os lançamentos foram preservados sem associação ao cartão.");
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `patrimonio-financeiro-${currentMonthKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderTransactionForm = () => (
    <form className="entry-form transaction-form" onSubmit={submitTransaction}>
      <div className="form-grid">
        <label>Data<input type="date" value={watchedDate || browserToday} onChange={(event) => transactionForm.setValue("date", event.target.value, { shouldValidate: true })} /></label>
        <label>Descrição<input {...transactionForm.register("description")} placeholder="Ex.: Conta de energia" /></label>
        <label>Categoria<input {...transactionForm.register("category")} placeholder="Não classificada" /></label>
        <label>Valor (R$)<input type="number" min="0.01" step="0.01" {...transactionForm.register("amount", { valueAsNumber: true })} /></label>
        <label>Tipo
          <select {...transactionForm.register("type")}>
            {transactionTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <label>Forma de pagamento
          <select {...transactionForm.register("paymentMethod")}>
            {paymentMethods.map((method) => <option key={method}>{method}</option>)}
          </select>
        </label>
        {watchedPaymentMethod === "Cartão" && (
          <label>Cartão
            <select {...transactionForm.register("cardId")}>
              <option value="">Não informado</option>
              {data.cards.map((card) => <option value={card.id} key={card.id}>{card.name}</option>)}
            </select>
          </label>
        )}
        <label className="checkbox-field"><input type="checkbox" {...transactionForm.register("paid")} /> Pago</label>
        <label className="form-wide">Observações<textarea {...transactionForm.register("notes")} rows={2} /></label>
      </div>
      {Object.values(transactionForm.formState.errors).map((error, index) => (
        <p className="field-error" key={`${error.message}-${index}`}>{error.message}</p>
      ))}
      <div className="form-actions">
        <button className="primary-button" type="submit"><Check size={16} /> Salvar lançamento</button>
        <button className="secondary-button" type="button" onClick={() => setShowTransactionForm(false)}>Cancelar</button>
      </div>
    </form>
  );

  const renderTransactionList = (items: Transaction[]) => (
    items.length ? (
      <div className="table-wrap">
        <table>
          <thead><tr><th>Data</th><th>Descrição / origem</th><th>Categoria</th><th>Tipo</th><th>Pagamento</th><th>Status</th><th className="number-cell">Valor</th><th /></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{new Intl.DateTimeFormat("pt-BR").format(new Date(`${item.date}T12:00:00`))}</td>
                <td>
                  <strong>{item.description}</strong>
                  {item.importedFrom && <span className="table-subtitle">Importado de {item.importedFrom}</span>}
                  {item.notes && <span className="table-subtitle">{item.notes}</span>}
                </td>
                <td><span className={item.category === "Não classificada" ? "unclassified-tag" : ""}>{item.category}</span></td>
                <td>{item.type}</td>
                <td>{item.paymentMethod ?? "Não informado"}</td>
                <td><span className={`status-tag ${item.paid === true ? "paid" : item.paid === false ? "pending" : ""}`}>{item.paid === null ? "Não informado" : item.paid ? "Pago" : "Pendente"}</span></td>
                <td className="number-cell">{item.type === "Receita" ? "+" : item.type === "Transferência" ? "" : "−"}{formatCurrency(item.amount)}</td>
                <td><button className="icon-button danger-button" aria-label="Remover lançamento" onClick={() => deleteTransaction(item.id)}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : <EmptyState>Nenhum lançamento neste período. Adicione um registro ou importe uma planilha compatível.</EmptyState>
  );

  const renderDashboard = () => (
    <>
      <div className="section-heading">
        <div><p className="eyebrow">Painel financeiro</p><h2>Resumo patrimonial</h2></div>
        <label className="period-button"><CalendarDays size={15} /><span className="visually-hidden">Mês de referência</span><input type="month" value={month} onChange={(event) => setMonth(event.target.value || browserToday.slice(0, 7))} /></label>
      </div>
      <div className="metrics-grid">
        <MetricCard title="Patrimônio líquido" value={showAmountIfRecorded(netWorth, data.assets.length > 0)} detail={`${data.assets.length} item(ns) cadastrado(s)`} icon={CircleDollarSign} positive={netWorth >= 0} />
        <MetricCard title="Reserva registrada" value={showAmountIfRecorded(reserveTotal, data.assets.some((asset) => asset.kind === "Reserva"))} detail="Ativos marcados como reserva" icon={PiggyBank} positive />
        <MetricCard title="Investimentos" value={showAmountIfRecorded(investmentTotal, data.assets.some((asset) => asset.kind === "Investimento"))} detail="Ativos cadastrados" icon={TrendingUp} positive />
        <MetricCard title="Saldo do mês" value={showAmountIfRecorded(monthlyBalance, monthTransactions.length > 0)} detail={`${monthName(month)} · entradas menos despesas e investimentos`} icon={WalletCards} positive={monthlyBalance >= 0} />
      </div>

      <div className="dashboard-grid">
        <Panel title="Fluxo mensal" eyebrow="Receitas, despesas e investimentos">
          {monthTransactions.length ? (
            <div className="chart-height">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { tipo: "Receitas", valor: income },
                  { tipo: "Despesas", valor: expenses },
                  { tipo: "Investimentos", valor: investments },
                ]}>
                  <CartesianGrid stroke="#e8eeeb" vertical={false} />
                  <XAxis dataKey="tipo" axisLine={false} tickLine={false} tick={{ fill: "#82908b", fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#82908b", fontSize: 10 }} tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Bar dataKey="valor" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState>Sem dados em {monthName(month)}. O gráfico será preenchido pelos lançamentos.</EmptyState>}
          <div className="summary-strip">
            <span>Receitas <strong>{showAmountIfRecorded(income, monthTransactions.length > 0)}</strong></span>
            <span>Despesas <strong>{showAmountIfRecorded(expenses, monthTransactions.length > 0)}</strong></span>
            <span>Investimentos <strong>{showAmountIfRecorded(investments, monthTransactions.length > 0)}</strong></span>
          </div>
        </Panel>
        <Panel title="Metas financeiras" eyebrow="Valores atuais dependem de confirmação" action={<button className="text-button" onClick={() => setActiveView("Metas")}>Gerenciar</button>}>
          <div className="goal-list">
            {data.goals.slice(0, 3).map((goal) => {
              const isIndependence = goal.kind === "income";
              const requiredAssets = goal.targetAmount && goal.withdrawalRate
                ? (goal.targetAmount * 12) / (goal.withdrawalRate / 100)
                : null;
              const current = isIndependence
                ? data.assets.some((asset) => asset.kind === "Investimento") ? investmentTotal : null
                : goal.currentAmount ?? null;
              const target = isIndependence ? requiredAssets : goal.targetAmount;
              const progress = current !== null && target && target > 0
                ? Math.min((current / target) * 100, 100)
                : null;
              return (
                <div className="goal" key={goal.id}>
                  <div className="goal-top">
                    <div className={`goal-icon ${goal.kind}`}><Target size={16} /></div>
                    <div><strong>{goal.name}</strong><span>{isIndependence ? "Investimentos registrados" : goal.deadline ? `Prazo ${new Intl.DateTimeFormat("pt-BR").format(new Date(`${goal.deadline}T12:00:00`))}` : "Prazo não definido"}</span></div>
                    <b>{progress === null ? "—" : `${progress.toFixed(0)}%`}</b>
                  </div>
                  <div className="progress"><span style={{ width: `${progress ?? 0}%` }} /></div>
                  <div className="goal-values"><span>{current === null ? "Saldo não informado" : formatCurrency(current)}</span><span>{target === null ? "Defina o alvo" : formatCurrency(target)}</span></div>
                </div>
              );
            })}
            {!data.goals.length && <EmptyState>Cadastre suas metas para acompanhar o progresso.</EmptyState>}
          </div>
        </Panel>
      </div>

      <div className="lower-grid">
        <Panel title="Despesas por categoria" eyebrow={monthName(month)}>
          {categoryTotals.length ? (
            <div className="category-chart">
              <div className="pie-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={categoryTotals} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={3}>
                      {categoryTotals.map((item, index) => <Cell key={item.name} fill={categoryColors[index % categoryColors.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="legend">
                {categoryTotals.slice(0, 6).map((item, index) => (
                  <div className="legend-item" key={item.name}>
                    <span className="legend-dot" style={{ background: categoryColors[index % categoryColors.length] }} />
                    <span>{item.name}</span><strong>{formatCurrency(item.value)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : <EmptyState>Não há despesas categorizadas. Rótulos importados permanecem sem classificação até revisão.</EmptyState>}
        </Panel>
        <Panel title="Consumo por cartão" eyebrow={monthName(month)}>
          {cardTotals.some((item) => item.value > 0) ? (
            <div className="card-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cardTotals.filter((item) => item.value > 0)} layout="vertical" margin={{ left: 4, right: 12 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#596460", fontSize: 11 }} width={94} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Bar dataKey="value" fill="#0f766e" radius={[0, 6, 6, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState>Cadastre cartões e associe-os aos lançamentos para ver o consumo.</EmptyState>}
        </Panel>
        <Panel title="Lançamentos recentes" eyebrow={monthName(month)} action={<button className="text-button" onClick={() => setActiveView("Movimentos")}>Ver todos</button>}>
          <div className="transactions">
            {recentTransactions.length ? recentTransactions.map((item) => (
              <div className="transaction" key={item.id}>
                <div className={`transaction-icon ${item.type === "Receita" ? "income" : ""}`}><ReceiptText size={15} /></div>
                <div className="transaction-main"><strong>{item.description}</strong><span>{item.category} · {new Intl.DateTimeFormat("pt-BR").format(new Date(`${item.date}T12:00:00`))}</span></div>
                <strong className={item.type === "Receita" ? "income" : ""}>{item.type === "Receita" ? "+" : item.type === "Despesa" ? "−" : ""}{formatCurrency(item.amount)}</strong>
              </div>
            )) : <EmptyState>Sem movimentos para mostrar.</EmptyState>}
          </div>
        </Panel>
      </div>
    </>
  );

  const renderTransactions = () => (
    <>
      <SectionHeading title="Movimentos" description={viewDescriptions.Movimentos} />
      <div className="toolbar">
        <label className="period-button">Mês <input type="month" value={month} onChange={(event) => setMonth(event.target.value || browserToday.slice(0, 7))} /></label>
        <button className="secondary-button" onClick={() => setShowTransactionForm((value) => !value)}><Plus size={16} /> Novo lançamento</button>
        <label className="secondary-button file-button"><FileUp size={16} /> {importing ? "Importando..." : "Importar planilha"}<input type="file" accept=".xlsx,.xls" onChange={importWorkbook} disabled={importing} /></label>
      </div>
      {showTransactionForm && renderTransactionForm()}
      <Panel title={`Lançamentos · ${monthName(month)}`} eyebrow={`${monthTransactions.length} registro(s)`}>
        {renderTransactionList([...monthTransactions].sort((a, b) => b.date.localeCompare(a.date)))}
      </Panel>
      <p className="source-note">A importação reconhece a aba “Lançamentos” do arquivo de controle financeiro. Os rótulos são preservados sem classificação; forma de pagamento e situação desconhecidas permanecem como “não informadas”. Orçamentos participativos são planejamentos e não são importados como transações realizadas.</p>
    </>
  );

  const renderCards = () => (
    <>
      <SectionHeading title="Cartões" description={viewDescriptions.Cartões} />
      <Panel title="Cadastrar cartão" eyebrow="Limite e ciclo">
        <form className="entry-form compact-form" onSubmit={addCard}>
          <div className="form-grid">
            <label>Nome<input name="name" required placeholder="Ex.: Cartão principal" /></label>
            <label>Limite (R$)<input name="limit" type="number" min="0" step="0.01" defaultValue="0" /></label>
            <label>Fechamento<input name="closingDay" type="number" min="1" max="31" required placeholder="Dia" /></label>
            <label>Vencimento<input name="dueDay" type="number" min="1" max="31" required placeholder="Dia" /></label>
          </div>
          <button className="primary-button" type="submit"><Plus size={16} /> Cadastrar cartão</button>
        </form>
      </Panel>
      <div className="card-grid">
        {data.cards.map((card) => {
          const used = cardTotals.find((item) => item.id === card.id)?.value ?? 0;
          const percent = card.limit ? Math.min((used / card.limit) * 100, 100) : null;
          const openItems = monthTransactions.filter((item) => item.cardId === card.id && item.paid === false);
          const openAmount = openItems.reduce((sum, item) => sum + item.amount, 0);
          return (
            <Panel key={card.id} title={card.name} eyebrow={`Fechamento dia ${card.closingDay} · vencimento dia ${card.dueDay}`} action={<button className="icon-button danger-button" aria-label={`Remover ${card.name}`} onClick={() => deleteCard(card.id)}><Trash2 size={15} /></button>}>
              <div className="card-details">
                <div><span>Limite</span><strong>{formatCurrency(card.limit)}</strong></div>
                <div><span>Consumo no mês</span><strong>{formatCurrency(used)}</strong></div>
                <div><span>Valor pendente registrado</span><strong>{formatCurrency(openAmount)}</strong></div>
                <div><span>Utilização</span><strong>{percent === null ? "Limite não informado" : `${percent.toFixed(1)}%`}</strong></div>
              </div>
              {percent !== null && <div className="progress card-progress"><span style={{ width: `${percent}%` }} /></div>}
            </Panel>
          );
        })}
      </div>
      {!data.cards.length && <EmptyState>Nenhum cartão cadastrado. As despesas de cartão não serão inferidas a partir dos rótulos importados.</EmptyState>}
    </>
  );

  const renderFixedCosts = () => (
    <>
      <SectionHeading title="Custos fixos" description={viewDescriptions["Custos fixos"]} />
      <Panel title="Cadastrar recorrência" eyebrow="Os lançamentos só são gerados quando você solicita">
        <form className="entry-form compact-form" onSubmit={addFixedExpense}>
          <div className="form-grid">
            <label>Descrição<input name="name" required placeholder="Ex.: Internet" /></label>
            <label>Valor mensal (R$)<input name="amount" type="number" min="0.01" step="0.01" required /></label>
            <label>Categoria<input name="category" required placeholder="Não classificada" defaultValue="Não classificada" /></label>
            <label>Dia do vencimento<input name="dueDay" type="number" min="1" max="31" required defaultValue="1" /></label>
          </div>
          <button className="primary-button" type="submit"><Plus size={16} /> Adicionar custo fixo</button>
        </form>
      </Panel>
      <div className="toolbar">
        <label className="period-button">Mês <input type="month" value={month} onChange={(event) => setMonth(event.target.value || browserToday.slice(0, 7))} /></label>
        <button className="secondary-button" onClick={generateFixedExpenses}><CalendarDays size={16} /> Gerar lançamentos do mês</button>
      </div>
      <Panel title={`Recorrências · ${data.fixedExpenses.filter((item) => item.active).length} ativas`}>
        {data.fixedExpenses.length ? (
          <div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Categoria</th><th>Vencimento</th><th className="number-cell">Valor</th><th>Status no mês</th><th>Ação</th></tr></thead><tbody>
            {data.fixedExpenses.map((expense) => {
              const generated = data.transactions.some((item) => item.fixedExpenseId === expense.id && item.date.startsWith(month));
              return <tr key={expense.id}><td><strong>{expense.name}</strong></td><td>{expense.category}</td><td>Dia {expense.dueDay}</td><td className="number-cell">{formatCurrency(expense.amount)}</td><td><span className={`status-tag ${generated ? "paid" : "pending"}`}>{generated ? "Gerado" : "Não gerado"}</span></td><td><div className="row-actions"><button className="text-button" onClick={() => toggleFixedExpense(expense.id)}>{expense.active ? "Pausar" : "Ativar"}</button><button className="icon-button danger-button" aria-label={`Remover ${expense.name}`} onClick={() => deleteFixedExpense(expense.id)}><Trash2 size={14} /></button></div></td></tr>;
            })}
          </tbody></table></div>
        ) : <EmptyState>Nenhum custo fixo cadastrado ainda.</EmptyState>}
      </Panel>
      <p className="source-note">A geração é manual e idempotente por recorrência e mês. Custos fixos não são debitados automaticamente.</p>
    </>
  );

  const renderAssets = () => (
    <>
      <SectionHeading title="Patrimônio" description={viewDescriptions.Patrimônio} />
      <div className="metrics-grid compact-metrics">
        <MetricCard title="Patrimônio líquido" value={showAmountIfRecorded(netWorth, data.assets.length > 0)} detail="Ativos menos dívidas cadastradas" icon={CircleDollarSign} positive={netWorth >= 0} />
        <MetricCard title="Reserva" value={showAmountIfRecorded(reserveTotal, data.assets.some((asset) => asset.kind === "Reserva"))} detail="Classificação informada no cadastro" icon={PiggyBank} positive />
        <MetricCard title="Investimentos" value={showAmountIfRecorded(investmentTotal, data.assets.some((asset) => asset.kind === "Investimento"))} detail="Valores atuais informados" icon={BriefcaseBusiness} positive />
        <MetricCard title="Itens" value={String(data.assets.length)} detail="Registros patrimoniais" icon={WalletCards} positive />
      </div>
      <Panel title="Adicionar item patrimonial" eyebrow="Informe valores atuais confirmados">
        <form className="entry-form compact-form" onSubmit={addAsset}>
          <div className="form-grid">
            <label>Descrição<input name="name" required placeholder="Ex.: Conta corrente" /></label>
            <label>Instituição<input name="institution" placeholder="Opcional" /></label>
            <label>Tipo<select name="kind" defaultValue="Caixa">{(["Reserva", "Investimento", "Caixa", "Bem", "Dívida"] as AssetKind[]).map((kind) => <option key={kind}>{kind}</option>)}</select></label>
            <label>Valor atual (R$)<input name="currentAmount" type="number" min="0.01" step="0.01" required /></label>
          </div>
          <button className="primary-button" type="submit"><Plus size={16} /> Registrar item</button>
        </form>
      </Panel>
      <Panel title="Itens registrados" eyebrow="Atualizados neste navegador">
        {data.assets.length ? (
          <div className="table-wrap"><table><thead><tr><th>Descrição</th><th>Instituição</th><th>Tipo</th><th className="number-cell">Valor atual</th><th /></tr></thead><tbody>
            {data.assets.map((asset) => <tr key={asset.id}><td><strong>{asset.name}</strong></td><td>{asset.institution || "—"}</td><td>{asset.kind}</td><td className="number-cell">{asset.kind === "Dívida" ? "−" : ""}{formatCurrency(asset.currentAmount)}</td><td><button className="icon-button danger-button" aria-label={`Remover ${asset.name}`} onClick={() => deleteAsset(asset.id)}><Trash2 size={15} /></button></td></tr>)}
          </tbody></table></div>
        ) : <EmptyState>Sem patrimônio cadastrado. Nenhum saldo foi pré-preenchido com dados de demonstração ou planilhas antigas.</EmptyState>}
      </Panel>
    </>
  );

  const renderGoals = () => (
    <>
      <SectionHeading title="Metas" description={viewDescriptions.Metas} />
      <div className="notice-box"><Target size={18} /><p>Alvos de R$ 5.000 para o Paraguai e renda mensal de R$ 7.000 para independência financeira vêm das instruções do projeto. Saldos atuais começam vazios até serem informados.</p></div>
      <div className="goal-grid">
        {data.goals.map((goal) => {
          const isIndependence = goal.kind === "income";
          const requiredAssets = isIndependence && goal.targetAmount && goal.withdrawalRate
            ? (goal.targetAmount * 12) / (goal.withdrawalRate / 100)
            : null;
          const current = isIndependence
            ? data.assets.some((asset) => asset.kind === "Investimento") ? investmentTotal : null
            : goal.currentAmount;
          const target = isIndependence ? requiredAssets : goal.targetAmount;
          const progress = current !== null && target && target > 0
            ? Math.min((current / target) * 100, 100)
            : null;
          return (
            <Panel key={goal.id} title={goal.name} eyebrow={goal.kind === "income" ? "Renda recorrente e patrimônio alvo" : goal.deadline ? `Prazo ${new Intl.DateTimeFormat("pt-BR").format(new Date(`${goal.deadline}T12:00:00`))}` : "Prazo não definido"}>
              <form className="entry-form goal-form" onSubmit={(event) => saveGoal(event, goal)}>
                <div className="form-grid">
                  <label>{goal.kind === "income" ? "Renda mensal desejada (R$)" : "Valor alvo (R$)"}<input key={`${goal.id}-target-${goal.targetAmount}`} name="targetAmount" type="number" min="0" step="0.01" defaultValue={goal.targetAmount ?? ""} placeholder="Não definido" /></label>
                  {!isIndependence && <label>Saldo atual confirmado (R$)<input key={`${goal.id}-current-${goal.currentAmount}`} name="currentAmount" type="number" min="0" step="0.01" defaultValue={goal.currentAmount ?? ""} placeholder="Informe o saldo atual" /></label>}
                  {isIndependence && <label>Taxa de retirada anual (%)<input key={`${goal.id}-rate-${goal.withdrawalRate}`} name="withdrawalRate" type="number" min="0.01" max="100" step="0.01" defaultValue={goal.withdrawalRate ?? ""} placeholder="Defina sua premissa" /></label>}
                  <label>Prazo<input key={`${goal.id}-deadline-${goal.deadline}`} name="deadline" type="date" defaultValue={goal.deadline} /></label>
                </div>
                {isIndependence && <p className="source-note">Patrimônio alvo = renda mensal × 12 ÷ taxa de retirada anual. O cálculo só aparece depois de informar a taxa; investimentos cadastrados são comparados ao alvo.</p>}
                <div className="goal-progress-line"><div className="progress"><span style={{ width: `${progress ?? 0}%` }} /></div><strong>{progress === null ? "Progresso indisponível" : `${progress.toFixed(1)}%`}</strong></div>
                <p className="goal-caption">{current === null ? "Saldo atual não informado" : formatCurrency(current)} <span>{target === null ? "Alvo não definido" : formatCurrency(target)}</span></p>
                <button className="secondary-button" type="submit"><Check size={15} /> Salvar valores</button>
              </form>
              {goal.kind === "savings" && (
                <form className="goal-movement-form" onSubmit={(event) => recordGoalMovement(event, goal)}>
                  <label>Ação<select name="action" defaultValue="aporte"><option value="aporte">Aporte</option><option value="resgate">Resgate</option></select></label>
                  <label>Valor (R$)<input name="amount" type="number" min="0.01" step="0.01" required disabled={goal.currentAmount === null} /></label>
                  <button className="secondary-button" type="submit" disabled={goal.currentAmount === null}>Registrar</button>
                </form>
              )}
            </Panel>
          );
        })}
      </div>
      <Panel title="Adicionar outra meta">
        <form className="entry-form compact-form" onSubmit={addGoal}>
          <div className="form-grid">
            <label>Nome<input name="name" required /></label>
            <label>Tipo<select name="kind" defaultValue="savings"><option value="savings">Acumular saldo</option><option value="property">Entrada para imóvel</option></select></label>
            <label>Valor alvo (R$)<input name="targetAmount" type="number" min="0.01" step="0.01" required /></label>
            <label>Prazo<input name="deadline" type="date" /></label>
          </div>
          <button className="primary-button" type="submit"><Plus size={16} /> Adicionar meta</button>
        </form>
      </Panel>
    </>
  );

  const renderProvisions = () => (
    <>
      <SectionHeading title="Provisões" description={viewDescriptions.Provisões} />
      <Panel title="Criar provisão" eyebrow="Veículos, casa, saúde ou outros objetivos informados por você">
        <form className="entry-form compact-form" onSubmit={addProvision}>
          <div className="form-grid">
            <label>Nome<input name="name" required placeholder="Ex.: IPVA" /></label>
            <label>Valor objetivo (R$)<input name="targetAmount" type="number" min="0.01" step="0.01" required /></label>
            <label>Saldo atual (R$)<input name="currentAmount" type="number" min="0" step="0.01" defaultValue="0" required /></label>
            <label>Aporte mensal (R$)<input name="monthlyContribution" type="number" min="0" step="0.01" defaultValue="0" required /></label>
          </div>
          <button className="primary-button" type="submit"><Plus size={16} /> Adicionar provisão</button>
        </form>
      </Panel>
      {data.provisions.length ? (
        <div className="provision-grid">
          {data.provisions.map((provision) => {
            const progress = provision.targetAmount
              ? Math.min((provision.currentAmount / provision.targetAmount) * 100, 100)
              : 0;
            return (
              <Panel key={provision.id} title={provision.name} eyebrow={`Aporte mensal ${formatCurrency(provision.monthlyContribution)}`}>
                <div className="provision-body">
                  <div className="goal-caption"><span>Saldo atual</span><strong>{formatCurrency(provision.currentAmount)}</strong></div>
                  <div className="progress"><span style={{ width: `${progress}%` }} /></div>
                  <div className="goal-caption"><span>{progress.toFixed(0)}% do objetivo</span><span>Alvo {formatCurrency(provision.targetAmount)}</span></div>
                  <form className="balance-form" onSubmit={(event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    updateProvision(provision, readFormNumber(form, "currentAmount"));
                  }}>
                    <label>Atualizar saldo<input name="currentAmount" type="number" min="0" step="0.01" defaultValue={provision.currentAmount} /></label>
                    <button className="secondary-button" type="submit">Atualizar</button>
                  </form>
                </div>
              </Panel>
            );
          })}
        </div>
      ) : <EmptyState>Nenhuma provisão cadastrada. Os valores do arquivo de referência não são tratados como saldos atuais.</EmptyState>}
    </>
  );

  const renderReports = () => (
    <>
      <SectionHeading title="Relatórios" description={viewDescriptions.Relatórios} />
      <div className="toolbar">
        <label className="period-button">Ano <select value={reportYear} onChange={(event) => setReportYear(event.target.value)}>{reportYears.map((year) => <option key={year}>{year}</option>)}</select></label>
      </div>
      <div className="metrics-grid">
        <MetricCard title="Receitas" value={showAmountIfRecorded(yearIncome, annualTransactions.length > 0)} detail={reportYear} icon={ArrowUpRight as typeof CircleDollarSign} positive />
        <MetricCard title="Despesas" value={showAmountIfRecorded(yearExpenses, annualTransactions.length > 0)} detail={reportYear} icon={ArrowDownRight as typeof CircleDollarSign} />
        <MetricCard title="Investimentos" value={showAmountIfRecorded(yearInvestments, annualTransactions.length > 0)} detail={reportYear} icon={TrendingUp} positive />
        <MetricCard title="Saldo" value={showAmountIfRecorded(yearIncome - yearExpenses - yearInvestments, annualTransactions.length > 0)} detail="Receitas − despesas − investimentos" icon={WalletCards} positive={yearIncome - yearExpenses - yearInvestments >= 0} />
      </div>
      <Panel title={`Resumo por mês · ${reportYear}`} eyebrow="Calculado apenas com os lançamentos salvos">
        {annualTransactions.length ? (
          <div className="chart-height report-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={Array.from({ length: 12 }, (_, index) => {
                const monthKey = `${reportYear}-${String(index + 1).padStart(2, "0")}`;
                const matching = annualTransactions.filter((item) => item.date.startsWith(monthKey));
                return {
                  month: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(Number(reportYear), index, 1)),
                  receitas: matching.filter((item) => item.type === "Receita").reduce((sum, item) => sum + item.amount, 0),
                  despesas: matching.filter((item) => item.type === "Despesa").reduce((sum, item) => sum + item.amount, 0),
                };
              })}>
                <CartesianGrid stroke="#e8eeeb" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#82908b", fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#82908b", fontSize: 10 }} />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Bar dataKey="receitas" name="Receitas" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyState>Sem lançamentos de {reportYear}. Importe dados ou registre movimentações para formar o relatório.</EmptyState>}
      </Panel>
    </>
  );

  const renderView = () => {
    switch (activeView) {
      case "Visão geral": return renderDashboard();
      case "Movimentos": return renderTransactions();
      case "Cartões": return renderCards();
      case "Custos fixos": return renderFixedCosts();
      case "Patrimônio": return renderAssets();
      case "Metas": return renderGoals();
      case "Provisões": return renderProvisions();
      case "Relatórios": return renderReports();
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setAuthError(`Não foi possível sair da conta: ${error.message}`);
  };

  const retrySave = () => {
    if (unsavedData) saveSnapshot(unsavedData, "Dados sincronizados com o Supabase.");
  };

  if (authLoading) {
    return <main className="loading-state">Conectando à sua conta…</main>;
  }

  if (!user) {
    return <AuthForm authError={authError} />;
  }

  if (loadError) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand-mark auth-brand-mark"><TrendingUp size={19} /></div>
          <h1>Não foi possível carregar seus dados</h1>
          <p className="auth-error" role="alert">{loadError}</p>
          <div className="auth-actions">
            <button className="primary-button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
              Tentar novamente
            </button>
            <button className="secondary-button" onClick={signOut}>Sair</button>
          </div>
        </section>
      </main>
    );
  }

  if (!dataReady || !browserToday) {
    return <main className="loading-state">Carregando dados financeiros do Supabase…</main>;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><TrendingUp size={18} /></div><span>Patrimônio</span></div>
        <nav className="nav-list" aria-label="Navegação principal">
          {navItems.map((item) => (
            <button
              aria-current={activeView === item.label ? "page" : undefined}
              aria-label={item.label}
              className={`nav-item ${activeView === item.label ? "active" : ""}`}
              key={item.label}
              onClick={() => { setActiveView(item.label); setShowTransactionForm(false); }}
              title={item.label}
            >
              <item.icon size={18} /><span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">{(user.email?.[0] ?? "U").toLocaleUpperCase("pt-BR")}</div>
          <div><strong>{user.email ?? "Conta familiar"}</strong><span>Dados protegidos por RLS</span></div>
          <ChevronDown size={15} />
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div><p className="eyebrow">{activeView}</p><h1>{activeView === "Visão geral" ? "Central financeira" : activeView}</h1></div>
          <div className="top-actions">
            <span className="storage-badge"><span /> Supabase</span>
            <button className="primary-button" onClick={() => { setActiveView("Movimentos"); setShowTransactionForm(true); }}><Plus size={17} /> Novo lançamento</button>
            <button className="secondary-button sign-out-button" onClick={signOut} aria-label="Sair da conta" title="Sair da conta"><LogOut size={15} /><span>Sair</span></button>
          </div>
        </header>

        <section className="content">
          {dataError && <div className="alert-box" role="alert"><span>{dataError}</span>{unsavedData && <button className="secondary-button" onClick={retrySave}>Tentar sincronizar novamente</button>}</div>}
          {notice && <div className="notice-message" role="status"><span>{notice}</span><button aria-label="Fechar mensagem" onClick={() => setNotice("")}>×</button></div>}
          {renderView()}
          <footer className="app-footer">
            <span>Dados armazenados no Supabase e isolados por políticas RLS.</span>
            <button className="text-button" onClick={exportData}><Download size={14} /> Exportar cópia</button>
          </footer>
        </section>
      </main>
    </div>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return <div className="section-heading page-heading"><div><p className="eyebrow">Área financeira</p><h2>{title}</h2><p>{description}</p></div></div>;
}
