"use client";

import { useMemo, useState, type FormEvent } from "react";
import { TrendingUp } from "lucide-react";
import { z } from "zod";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const credentialsSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export default function AuthForm({ authError = "" }: { authError?: string }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const credentials = credentialsSchema.safeParse({ email, password });
    if (!credentials.success) {
      setError(credentials.error.issues[0]?.message ?? "Confira suas credenciais.");
      return;
    }

    if (!supabase) {
      setError("Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "sign-in") {
        const { error: authError } = await supabase.auth.signInWithPassword(credentials.data);
        if (authError) setError(authError.message);
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          ...credentials.data,
          options: { emailRedirectTo: window.location.origin },
        });
        if (authError) {
          setError(authError.message);
        } else if (!data.session) {
          setMessage("Cadastro iniciado. Confirme seu e-mail para entrar.");
        }
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Não foi possível autenticar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand-mark auth-brand-mark"><TrendingUp size={19} /></div>
        <p className="eyebrow">Gestão financeira familiar</p>
        <h1>{mode === "sign-in" ? "Acesse sua conta" : "Crie sua conta"}</h1>
        <p className="auth-description">
          Seus dados financeiros ficam privados e protegidos pelo Supabase.
        </p>
        <form className="auth-form" onSubmit={submit}>
          <label>
            E-mail
            <input
              autoComplete="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Senha
            <input
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>
          {(error || authError) && <p className="auth-error" role="alert">{error || authError}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Aguarde..." : mode === "sign-in" ? "Entrar" : "Criar conta"}
          </button>
        </form>
        <button
          className="text-button auth-switch"
          type="button"
          onClick={() => {
            setMode((current) => current === "sign-in" ? "sign-up" : "sign-in");
            setError("");
            setMessage("");
          }}
        >
          {mode === "sign-in" ? "Ainda não tem uma conta? Cadastre-se" : "Já tem uma conta? Entrar"}
        </button>
        <p className="auth-config-note">
          {supabase ? "Autenticação protegida por RLS." : "A integração Supabase ainda não está configurada neste ambiente."}
        </p>
      </section>
    </main>
  );
}
