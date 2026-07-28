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

function scoreColor(score: number) {
  if (score >= 80) return "#16803c";
  if (score >= 50) return "#b26a00";
  return "#b42318";
}

function statusColor(status: string) {
  if (status === "PASS") return "#16803c";
  if (status === "FAIL") return "#b42318";
  if (status === "WARN") return "#b26a00";
  return "#667085";
}

function priorityRank(priority: string) {
  return Number(priority.replace("P", "")) || 9;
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
  const [name, setName] = useState("Usuario Demo");
  const [organizationName, setOrganizationName] = useState("Organizacao Demo");
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [url, setUrl] = useState("https://example.com");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisSummary[]>([]);

  useEffect(() => {
    const raw = window.localStorage.getItem("b2-dashboard-auth");
    if (raw) setAuth(JSON.parse(raw));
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
    setLoading(true);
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
      const message = err instanceof Error ? err.message : "Falha na autenticacao";
      if (authMode === "register" && message.toLowerCase().includes("cadastrado")) {
        setAuthMode("login");
        setError("Conta existente. Entre com a senha cadastrada.");
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setAuth(null);
    setResult(null);
    setHistory([]);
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
    return detail;
  }

  async function handleAnalyze() {
    if (!auth || !url.trim()) return;
    setLoading(true);
    setError("");

    try {
      const created = await readApi<{ id: string }>(
        "/v1/analysis-runs",
        auth.accessToken,
        {
          method: "POST",
          body: JSON.stringify({ type: "page", url: url.trim(), source: "dashboard" }),
        },
      );

      await waitForAnalysis(created.id, auth.accessToken);
      await refreshHistory(auth.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao analisar a URL");
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectAnalysis(id: string) {
    if (!auth) return;
    setLoading(true);
    setError("");
    try {
      await loadAnalysis(id, auth.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar analise");
    } finally {
      setLoading(false);
    }
  }

  async function handleReanalyze(id: string) {
    if (!auth) return;
    setLoading(true);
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
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: 22, margin: 0 }}>Painel de analise</h2>
            {auth && (
              <p style={{ margin: "4px 0 0", color: "#667085", fontSize: 14 }}>
                {auth.user.email} · {auth.user.role}
              </p>
            )}
          </div>
          {auth && (
            <button type="button" onClick={handleLogout} style={secondaryButton}>
              Sair
            </button>
          )}
        </div>

        {!auth ? (
          <div style={panel}>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                style={authMode === "register" ? primaryButton : secondaryButton}
              >
                Criar acesso
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                style={authMode === "login" ? primaryButton : secondaryButton}
              >
                Entrar
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <label style={fieldLabel}>
                E-mail
                <input value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
              </label>
              <label style={fieldLabel}>
                Senha
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} />
              </label>
              {authMode === "register" && (
                <>
                  <label style={fieldLabel}>
                    Nome
                    <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
                  </label>
                  <label style={fieldLabel}>
                    Organizacao
                    <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} style={inputStyle} />
                  </label>
                </>
              )}
            </div>

            <button type="button" onClick={handleAuth} disabled={loading} style={{ ...primaryButton, marginTop: 16 }}>
              {loading ? "Processando..." : authMode === "register" ? "Criar e entrar" : "Entrar"}
            </button>
          </div>
        ) : (
          <div style={panel}>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 12 }}>
              <input
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && handleAnalyze()}
                placeholder="https://exemplo.com"
                style={inputStyle}
              />
              <button type="button" onClick={handleAnalyze} disabled={loading} style={primaryButton}>
                {loading ? "Analisando..." : "Analisar"}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div style={{ border: "1px solid #fecdca", background: "#fffbfa", color: "#b42318", borderRadius: 8, padding: 12 }}>
            {error}
          </div>
        )}
      </section>

      {auth && (
        <section style={panel}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12 }}>
            <h3 style={sectionTitle}>Analises recentes</h3>
            <button type="button" onClick={() => refreshHistory(auth.accessToken)} disabled={loading} style={secondaryButton}>
              Atualizar
            </button>
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {history.map((item) => (
              <article
                key={item.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) auto",
                  gap: 12,
                  alignItems: "center",
                  border: "1px solid #eaecf0",
                  borderRadius: 8,
                  padding: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() => handleSelectAnalysis(item.id)}
                  style={{
                    border: 0,
                    background: "transparent",
                    color: "#101828",
                    cursor: "pointer",
                    minWidth: 0,
                    padding: 0,
                    textAlign: "left",
                  }}
                >
                  <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {item.url ?? item.id}
                  </strong>
                  <small style={{ color: "#667085" }}>
                    {new Date(item.createdAt).toLocaleString("pt-BR")} · {item.status} · SEO {item.scores.seo?.score ?? "-"} · GEO {item.scores.geo?.score ?? "-"}
                  </small>
                </button>
                <button type="button" onClick={() => handleReanalyze(item.id)} disabled={loading || item.status !== "completed"} style={secondaryButton}>
                  Reanalisar
                </button>
              </article>
            ))}
            {history.length === 0 && <p style={{ color: "#667085", margin: 0 }}>Nenhuma analise criada ainda.</p>}
          </div>
        </section>
      )}

      {result && (
        <section style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <ScoreCard label="SEO Score" score={result.scores.seo} />
            <ScoreCard label="GEO Readiness" score={result.scores.geo} />
            <div style={metricPanel}>
              <strong>Status</strong>
              <span style={{ color: result.status === "completed" ? "#16803c" : "#b26a00", fontSize: 28, fontWeight: 800 }}>
                {result.status}
              </span>
              <small>{result.progress}% · {result.url}</small>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(280px, 0.8fr)", gap: 16 }}>
            <div style={panel}>
              <h3 style={sectionTitle}>Findings prioritarios</h3>
              <div style={{ display: "grid", gap: 8 }}>
                {prioritizedFindings.map((finding) => (
                  <article key={finding.ruleKey} style={{ border: "1px solid #eaecf0", borderLeft: `4px solid ${statusColor(finding.status)}`, borderRadius: 8, padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{finding.title}</strong>
                      <span style={badge}>{finding.priority}</span>
                    </div>
                    <p style={{ margin: "6px 0", color: "#475467", fontSize: 14 }}>{finding.explanation ?? finding.remediation}</p>
                    <small style={{ color: "#667085" }}>{finding.status} · {finding.category} · ganho {finding.estimatedScoreGain}</small>
                  </article>
                ))}
                {prioritizedFindings.length === 0 && <p style={{ color: "#667085", margin: 0 }}>Nenhum finding pendente relevante.</p>}
              </div>
            </div>

            <div style={panel}>
              <h3 style={sectionTitle}>Plano de acao</h3>
              <div style={{ display: "grid", gap: 8 }}>
                {result.actionItems.slice(0, 8).map((item) => (
                  <article key={item.id} style={{ border: "1px solid #eaecf0", borderRadius: 8, padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{item.title}</strong>
                      <span style={badge}>{item.priority}</span>
                    </div>
                    <small style={{ color: "#667085" }}>
                      {item.discipline} · impacto {item.impact} · esforco {item.effort} · ganho {item.estimatedScoreGain}
                    </small>
                  </article>
                ))}
                {result.actionItems.length === 0 && <p style={{ color: "#667085", margin: 0 }}>Nenhuma acao gerada.</p>}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function ScoreCard({ label, score }: { label: string; score: ScoreSummary | null }) {
  const value = score?.score ?? 0;
  return (
    <div style={metricPanel}>
      <strong>{label}</strong>
      <span style={{ color: scoreColor(value), fontSize: 42, lineHeight: 1, fontWeight: 850 }}>{score ? value : "-"}</span>
      <small>{score ? `cobertura ${Math.round(score.coverage * 100)}% · confianca ${score.confidence}%` : "sem resultado"}</small>
    </div>
  );
}

const panel: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #eaecf0",
  borderRadius: 8,
  padding: 16,
};

const metricPanel: React.CSSProperties = {
  ...panel,
  display: "grid",
  gap: 8,
  minHeight: 132,
};

const sectionTitle: React.CSSProperties = {
  fontSize: 16,
  margin: "0 0 12px",
};

const fieldLabel: React.CSSProperties = {
  display: "grid",
  gap: 6,
  color: "#344054",
  fontSize: 13,
  fontWeight: 650,
};

const inputStyle: React.CSSProperties = {
  minWidth: 0,
  border: "1px solid #d0d5dd",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 15,
};

const primaryButton: React.CSSProperties = {
  border: "1px solid #1a1a2e",
  borderRadius: 8,
  background: "#1a1a2e",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 750,
  padding: "10px 14px",
};

const secondaryButton: React.CSSProperties = {
  border: "1px solid #d0d5dd",
  borderRadius: 8,
  background: "#fff",
  color: "#344054",
  cursor: "pointer",
  fontWeight: 700,
  padding: "10px 14px",
};

const badge: React.CSSProperties = {
  alignSelf: "flex-start",
  background: "#eef4ff",
  borderRadius: 6,
  color: "#3538cd",
  fontSize: 12,
  fontWeight: 800,
  padding: "2px 8px",
};
