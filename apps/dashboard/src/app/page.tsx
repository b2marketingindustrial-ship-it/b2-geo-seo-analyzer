"use client";

import { useEffect, useMemo, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

interface AuthState {
  accessToken: string;
  user: {
    email: string;
    name: string | null;
    organizationId: string;
    role: string;
  };
}

interface ScoreSummary {
  score: number;
  coverage: number;
  confidence: number;
}

interface Finding {
  ruleKey: string;
  status: string;
  category: string;
  scoreType?: string;
  severity: string;
  title: string;
  priority: string;
  estimatedScoreGain: number;
  explanation?: string;
  remediation?: string;
  evidences?: Array<{ type: string; source: string; excerpt: string }>;
}

interface ActionItem {
  id: string;
  title: string;
  description: string | null;
  discipline: string;
  priority: string;
  impact: number;
  effort: number;
  urgency: number;
  estimatedScoreGain: number;
  status: string;
}

interface AnalysisResult {
  id: string;
  url: string | null;
  status: string;
  progress: number;
  scores: {
    seo: ScoreSummary | null;
    geo: ScoreSummary | null;
  };
  findings: Finding[];
  actionItems: ActionItem[];
}

interface AnalysisSummary {
  id: string;
  url: string | null;
  status: string;
  progress: number;
  source: string;
  createdAt: string;
  scores: {
    seo: ScoreSummary | null;
    geo: ScoreSummary | null;
  };
}

function scoreClass(score: number) {
  if (score >= 80) return "score-good";
  if (score >= 50) return "score-mid";
  return "score-low";
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    queued: "Na fila",
    running: "Em análise",
    completed: "Concluída",
    failed: "Falhou",
  };
  return labels[status] ?? status;
}

function statusClass(status: string) {
  if (status === "completed") return "status-pill status-completed";
  if (status === "failed") return "status-pill status-failed";
  return "status-pill";
}

function findingClass(status: string) {
  if (status === "PASS") return "finding-card finding-pass";
  if (status === "FAIL") return "finding-card finding-fail";
  if (status === "WARN") return "finding-card finding-warn";
  return "finding-card";
}

function priorityRank(priority: string) {
  return Number(priority.replace("P", "")) || 9;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function readApi<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.message ?? body?.error ?? `HTTP ${response.status}`;
    throw new Error(Array.isArray(message) ? message.join(", ") : message);
  }
  return body as T;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [email, setEmail] = useState("demo@b2geoseo.local");
  const [password, setPassword] = useState("b2geo-demo-2026");
  const [name, setName] = useState("Usuário Demo");
  const [organizationName, setOrganizationName] = useState("Organização Demo");
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [url, setUrl] = useState("https://example.com");
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisSummary[]>([]);

  useEffect(() => {
    const raw = window.localStorage.getItem("b2-dashboard-auth");
    if (!raw) return;

    try {
      setAuth(JSON.parse(raw) as AuthState);
    } catch {
      window.localStorage.removeItem("b2-dashboard-auth");
    }
  }, []);

  useEffect(() => {
    if (auth) {
      void refreshHistory(auth.accessToken);
    }
  }, [auth]);

  const prioritizedFindings = useMemo(() => {
    return [...(result?.findings ?? [])]
      .filter((finding) => finding.status !== "PASS" && finding.status !== "NOT_APPLICABLE")
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))
      .slice(0, 8);
  }, [result]);

  async function handleAuth() {
    setLoading("auth");
    setError("");
    try {
      const payload =
        authMode === "register"
          ? { email, password, name, organizationName }
          : { email, password };

      const data = await fetch(`${API_URL}/v1/auth/${authMode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          const message = body?.message ?? body?.error ?? `HTTP ${response.status}`;
          throw new Error(Array.isArray(message) ? message.join(", ") : message);
        }
        return body as AuthState;
      });

      setAuth(data);
      window.localStorage.setItem("b2-dashboard-auth", JSON.stringify(data));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha na autenticação";
      if (authMode === "register" && message.toLowerCase().includes("cadastrado")) {
        setAuthMode("login");
        setError("Conta existente. Entre com a senha cadastrada.");
      } else {
        setError(message);
      }
    } finally {
      setLoading("");
    }
  }

  function handleLogout() {
    setAuth(null);
    setResult(null);
    setHistory([]);
    setError("");
    window.localStorage.removeItem("b2-dashboard-auth");
  }

  async function refreshHistory(token: string) {
    const data = await readApi<AnalysisSummary[]>("/v1/analysis-runs?limit=10", token);
    setHistory(data);
  }

  async function loadAnalysis(id: string, token: string) {
    const detail = await readApi<Omit<AnalysisResult, "findings" | "actionItems">>(`/v1/analysis-runs/${id}`, token);
    if (detail.status !== "completed") {
      setResult({ ...detail, findings: [], actionItems: [] });
      return detail;
    }

    const [findings, actionItems] = await Promise.all([
      readApi<Finding[]>(`/v1/analysis-runs/${id}/findings`, token),
      readApi<ActionItem[]>(`/v1/analysis-runs/${id}/action-items`, token),
    ]);
    setResult({ ...detail, findings, actionItems });
    return detail;
  }

  async function waitForAnalysis(id: string, token: string) {
    const deadline = Date.now() + 120_000;
    let detail = await loadAnalysis(id, token);
    while (Date.now() < deadline && detail.status !== "completed" && detail.status !== "failed") {
      await sleep(2_000);
      detail = await loadAnalysis(id, token);
      await refreshHistory(token);
    }

    if (detail.status === "failed") {
      throw new Error("A análise falhou. Verifique a URL e tente novamente.");
    }

    if (detail.status !== "completed") {
      throw new Error("A análise não terminou dentro do tempo limite.");
    }

    return detail;
  }

  async function handleAnalyze() {
    if (!auth || !url.trim()) return;
    setLoading("analyze");
    setError("");

    try {
      const created = await readApi<{ id: string }>("/v1/analysis-runs", auth.accessToken, {
        method: "POST",
        body: JSON.stringify({ type: "page", url: url.trim(), source: "dashboard" }),
      });

      await waitForAnalysis(created.id, auth.accessToken);
      await refreshHistory(auth.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao analisar a URL");
    } finally {
      setLoading("");
    }
  }

  async function handleSelectAnalysis(id: string) {
    if (!auth) return;
    setLoading(`select:${id}`);
    setError("");
    try {
      await loadAnalysis(id, auth.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar análise");
    } finally {
      setLoading("");
    }
  }

  async function handleReanalyze(id: string) {
    if (!auth) return;
    setLoading(`reanalyze:${id}`);
    setError("");
    try {
      const created = await readApi<{ id: string }>(`/v1/analysis-runs/${id}/reanalyze`, auth.accessToken, {
        method: "POST",
      });
      await waitForAnalysis(created.id, auth.accessToken);
      await refreshHistory(auth.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reanalisar");
    } finally {
      setLoading("");
    }
  }

  const busy = loading !== "";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <h1 className="brand-title">B2 GEO/SEO Analyzer</h1>
            <span className="brand-subtitle">Auditoria operacional de SEO e visibilidade em IA</span>
          </div>
          {auth && (
            <div className="user-chip">
              <div className="user-meta">
                <strong>{auth.user.email}</strong>
                <small>{auth.user.role}</small>
              </div>
              <button type="button" onClick={handleLogout} className="button button-secondary">
                Sair
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="page">
        {!auth ? (
          <AuthPanel
            authMode={authMode}
            busy={busy}
            email={email}
            name={name}
            organizationName={organizationName}
            password={password}
            setAuthMode={setAuthMode}
            setEmail={setEmail}
            setName={setName}
            setOrganizationName={setOrganizationName}
            setPassword={setPassword}
            onSubmit={handleAuth}
          />
        ) : (
          <section className="panel">
            <div className="panel-header">
              <div>
                <span className="kicker">Nova análise</span>
                <h2 className="h2">Avalie uma URL</h2>
                <p className="copy">A análise roda em fila, atualiza o progresso automaticamente e gera findings e plano de ação.</p>
              </div>
              {loading === "analyze" && <span className="loading-note">Processando...</span>}
            </div>
            <div className="url-form">
              <input
                aria-label="URL para análise"
                className="input"
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && void handleAnalyze()}
                placeholder="https://exemplo.com"
              />
              <button type="button" onClick={handleAnalyze} disabled={busy || !url.trim()} className="button button-primary">
                {loading === "analyze" ? "Analisando" : "Analisar"}
              </button>
            </div>
          </section>
        )}

        {error && <div className="alert">{error}</div>}

        {auth && (
          <HistoryPanel
            busy={busy}
            history={history}
            loading={loading}
            onRefresh={() => refreshHistory(auth.accessToken)}
            onReanalyze={handleReanalyze}
            onSelect={handleSelectAnalysis}
          />
        )}

        {result && <ResultPanel prioritizedFindings={prioritizedFindings} result={result} />}
      </main>
    </div>
  );
}

function AuthPanel({
  authMode,
  busy,
  email,
  name,
  organizationName,
  password,
  setAuthMode,
  setEmail,
  setName,
  setOrganizationName,
  setPassword,
  onSubmit,
}: {
  authMode: "login" | "register";
  busy: boolean;
  email: string;
  name: string;
  organizationName: string;
  password: string;
  setAuthMode: (mode: "login" | "register") => void;
  setEmail: (value: string) => void;
  setName: (value: string) => void;
  setOrganizationName: (value: string) => void;
  setPassword: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <section className="auth-grid">
      <div className="intro-panel">
        <span className="kicker">MVP funcional</span>
        <h2 className="h2">Diagnóstico de presença orgânica e generativa</h2>
        <p className="copy">
          Use este painel para criar análises, acompanhar processamento assíncrono e priorizar ações com maior ganho esperado.
        </p>
        <ul className="intro-list">
          <li>SEO Score e GEO Readiness consolidados por execução.</li>
          <li>Findings priorizados por impacto e severidade.</li>
          <li>Plano de ação pronto para revisão operacional.</li>
        </ul>
      </div>

      <div className="panel stack">
        <div className="section-header">
          <div>
            <span className="kicker">Acesso</span>
            <h2 className="h2">{authMode === "register" ? "Criar conta" : "Entrar"}</h2>
          </div>
          <div className="segmented">
            <button
              type="button"
              onClick={() => setAuthMode("register")}
              className={`button ${authMode === "register" ? "button-primary" : "button-ghost"}`}
            >
              Criar
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("login")}
              className={`button ${authMode === "login" ? "button-primary" : "button-ghost"}`}
            >
              Entrar
            </button>
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            E-mail
            <input className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="field">
            Senha
            <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {authMode === "register" && (
            <>
              <label className="field">
                Nome
                <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label className="field">
                Organização
                <input className="input" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} />
              </label>
            </>
          )}
        </div>

        <button type="button" onClick={onSubmit} disabled={busy} className="button button-primary">
          {busy ? "Processando" : authMode === "register" ? "Criar e entrar" : "Entrar"}
        </button>
      </div>
    </section>
  );
}

function HistoryPanel({
  busy,
  history,
  loading,
  onRefresh,
  onReanalyze,
  onSelect,
}: {
  busy: boolean;
  history: AnalysisSummary[];
  loading: string;
  onRefresh: () => void;
  onReanalyze: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="panel">
      <div className="section-header">
        <div>
          <span className="kicker">Histórico</span>
          <h2 className="h3">Análises recentes</h2>
        </div>
        <button type="button" onClick={onRefresh} disabled={busy} className="button button-secondary">
          Atualizar
        </button>
      </div>

      <div className="history-list">
        {history.map((item) => (
          <article className="history-card" key={item.id}>
            <button type="button" onClick={() => onSelect(item.id)} className="history-button">
              <strong className="truncate">{item.url ?? item.id}</strong>
              <small className="muted-line">
                {formatDate(item.createdAt)} | {statusLabel(item.status)} | SEO {item.scores.seo?.score ?? "-"} | GEO{" "}
                {item.scores.geo?.score ?? "-"}
              </small>
            </button>
            <div className="item-row">
              <span className={statusClass(item.status)}>{statusLabel(item.status)}</span>
              <button
                type="button"
                onClick={() => onReanalyze(item.id)}
                disabled={busy || item.status !== "completed"}
                className="button button-secondary"
              >
                {loading === `reanalyze:${item.id}` ? "Rodando" : "Reanalisar"}
              </button>
            </div>
          </article>
        ))}
        {history.length === 0 && (
          <div className="empty-state">
            <strong>Nenhuma análise criada ainda.</strong>
            <span>Envie uma URL para iniciar o primeiro diagnóstico.</span>
          </div>
        )}
      </div>
    </section>
  );
}

function ResultPanel({ prioritizedFindings, result }: { prioritizedFindings: Finding[]; result: AnalysisResult }) {
  return (
    <section className="result-stack">
      <div className="result-header">
        <div>
          <span className="kicker">Resultado</span>
          <h2 className="h2">{result.url ?? result.id}</h2>
        </div>
        <span className={statusClass(result.status)}>{statusLabel(result.status)}</span>
      </div>

      <div className="metrics-grid">
        <ScoreCard label="SEO Score" score={result.scores.seo} />
        <ScoreCard label="GEO Readiness" score={result.scores.geo} />
        <div className="metric-card">
          <strong>Progresso</strong>
          <span className={`metric-value ${result.status === "failed" ? "score-low" : "score-good"}`}>{result.progress}%</span>
          <div className="progress-track" aria-label={`Progresso ${result.progress}%`}>
            <div className="progress-bar" style={{ width: `${Math.max(0, Math.min(result.progress, 100))}%` }} />
          </div>
          <small className="small-muted">{statusLabel(result.status)}</small>
        </div>
      </div>

      <div className="results-grid">
        <div className="panel">
          <div className="section-header">
            <div>
              <span className="kicker">Prioridades</span>
              <h3 className="h3">Findings principais</h3>
            </div>
            <span className="badge">{prioritizedFindings.length}</span>
          </div>
          <div className="history-list">
            {prioritizedFindings.map((finding) => (
              <article key={finding.ruleKey} className={findingClass(finding.status)}>
                <div className="item-title">
                  <strong>{finding.title}</strong>
                  <span className="badge">{finding.priority}</span>
                </div>
                <p className="item-copy">{finding.explanation ?? finding.remediation ?? "Sem descrição adicional."}</p>
                <small className="small-muted">
                  {finding.status} | {finding.category} | ganho {finding.estimatedScoreGain}
                </small>
              </article>
            ))}
            {prioritizedFindings.length === 0 && (
              <div className="empty-state">
                <strong>Nenhum finding pendente relevante.</strong>
                <span>Quando houver falhas ou alertas, eles aparecerão priorizados aqui.</span>
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="section-header">
            <div>
              <span className="kicker">Execução</span>
              <h3 className="h3">Plano de ação</h3>
            </div>
            <span className="badge">{result.actionItems.length}</span>
          </div>
          <div className="history-list">
            {result.actionItems.slice(0, 8).map((item) => (
              <article key={item.id} className="action-card">
                <div className="item-title">
                  <strong>{item.title}</strong>
                  <span className="badge">{item.priority}</span>
                </div>
                {item.description && <p className="item-copy">{item.description}</p>}
                <small className="small-muted">
                  {item.discipline} | impacto {item.impact} | esforço {item.effort} | ganho {item.estimatedScoreGain}
                </small>
              </article>
            ))}
            {result.actionItems.length === 0 && (
              <div className="empty-state">
                <strong>Nenhuma ação gerada.</strong>
                <span>O plano aparece depois que a análise é concluída.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ScoreCard({ label, score }: { label: string; score: ScoreSummary | null }) {
  const value = score?.score ?? 0;
  return (
    <div className="metric-card">
      <strong>{label}</strong>
      <span className={`metric-value ${scoreClass(value)}`}>{score ? value : "-"}</span>
      <small className="small-muted">
        {score ? `cobertura ${Math.round(score.coverage * 100)}% | confiança ${score.confidence}%` : "sem resultado"}
      </small>
    </div>
  );
}
