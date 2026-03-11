import { useState, useEffect } from "react";
import "./index.css";

const SUPABASE_URL = "https://tksrfrltibxofarneehn.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrc3Jmcmx0aWJ4b2Zhcm5lZWhuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzEwNDA5MCwiZXhwIjoyMDg4NjgwMDkwfQ.ZxWY_z67NdqZOgmCFngjicD96H6Fv82vkCYh4KoW_Bc";

const STATUS_CONFIG = {
    novo: { label: "Novo", color: "#6b6b80", bg: "rgba(107,107,128,0.08)" },
    contactado: { label: "Contactado", color: "#00e5ff", bg: "rgba(0,229,255,0.08)" },
    qualificado: { label: "Qualificado", color: "#a78bfa", bg: "rgba(167,139,250,0.08)" },
    call_agendada: { label: "Call Agendada", color: "#f59e0b", bg: "rgba(245,158,11,0.08)" },
    fechado: { label: "Fechado", color: "#10b981", bg: "rgba(16,185,129,0.08)" },
    sem_resposta: { label: "Sem Resposta", color: "#ef4444", bg: "rgba(239,68,68,0.08)" },
    desqualificado: { label: "Desqualificado", color: "#374151", bg: "rgba(55,65,81,0.08)" },
    onboarding: { label: "Onboarding", color: "#10b981", bg: "rgba(16,185,129,0.12)" },
    onboarding_iniciado: { label: "Configurando", color: "#10b981", bg: "rgba(16,185,129,0.08)" },
};

const ETAPA_LABEL = {
    sdr: "SDR",
    closer: "Closer",
    call_agendada: "Call",
    onboarding: "Onboarding",
    onboarding_iniciado: "Configurando",
    em_configuracao: "Em Config.",
};

const STAT_ICONS = ["📊", "💬", "📞", "✅", "💰"];

async function supabaseFetch(path, options = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
        headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            "Content-Type": "application/json",
            Prefer: options.prefer || "return=representation",
        },
        ...options,
    });
    if (!res.ok) throw new Error(await res.text());
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

const fmt = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return (
        d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) +
        " " +
        d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    );
};

const timeAgo = (iso) => {
    if (!iso) return "—";
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 60) return `${m}min atrás`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h atrás`;
    return `${Math.floor(h / 24)}d atrás`;
};

export default function NexFlowPainel() {
    const [prospects, setProspects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("todos");
    const [filterEtapa, setFilterEtapa] = useState("todas");
    const [editingId, setEditingId] = useState(null);
    const [editStatus, setEditStatus] = useState("");
    const [editObs, setEditObs] = useState("");
    const [saving, setSaving] = useState(false);
    const [selectedProspect, setSelectedProspect] = useState(null);
    const [stats, setStats] = useState({});

    const load = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await supabaseFetch(
                "prospects_nexflow?order=criado_em.desc&limit=200"
            );
            setProspects(data || []);
            const s = {};
            (data || []).forEach((p) => {
                s[p.status] = (s[p.status] || 0) + 1;
            });
            setStats(s);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const saveEdit = async (id) => {
        setSaving(true);
        try {
            await supabaseFetch(`prospects_nexflow?id=eq.${id}`, {
                method: "PATCH",
                body: JSON.stringify({ status: editStatus, observacoes: editObs }),
            });
            setEditingId(null);
            load();
        } catch (e) {
            alert("Erro ao salvar: " + e.message);
        } finally {
            setSaving(false);
        }
    };

    const marcarFechado = async (id) => {
        if (!confirm("Marcar como FECHADO? Isso vai ativar o onboarding automático!"))
            return;
        setSaving(true);
        try {
            await supabaseFetch(`prospects_nexflow?id=eq.${id}`, {
                method: "PATCH",
                body: JSON.stringify({ status: "fechado", etapa: "call_agendada" }),
            });
            load();
        } catch (e) {
            alert("Erro: " + e.message);
        } finally {
            setSaving(false);
        }
    };

    const filtered = prospects.filter((p) => {
        const matchSearch =
            !search ||
            p.nome?.toLowerCase().includes(search.toLowerCase()) ||
            p.whatsapp?.includes(search) ||
            p.segmento?.toLowerCase().includes(search.toLowerCase());
        const matchStatus = filterStatus === "todos" || p.status === filterStatus;
        const matchEtapa = filterEtapa === "todas" || p.etapa === filterEtapa;
        return matchSearch && matchStatus && matchEtapa;
    });

    const totalFechados = stats.fechado || 0;
    const totalOnboarding =
        (stats.onboarding || 0) + (stats.onboarding_iniciado || 0);
    const mrr = (totalFechados + totalOnboarding) * 797;

    const statCards = [
        { num: prospects.length, label: "Total leads", colorClass: "", icon: STAT_ICONS[0] },
        { num: stats.contactado || 0, label: "Em contato", colorClass: "", icon: STAT_ICONS[1] },
        { num: stats.call_agendada || 0, label: "Calls agendadas", colorClass: "cyan", icon: STAT_ICONS[2] },
        { num: totalFechados, label: "Fechados", colorClass: "green", accentGreen: true, icon: STAT_ICONS[3] },
        { num: `R$ ${mrr.toLocaleString("pt-BR")}`, label: "MRR estimado", colorClass: "green", accentGreen: true, icon: STAT_ICONS[4] },
    ];

    return (
        <div className="nf-root">
            {/* ─── HEADER ─── */}
            <header className="nf-header">
                <div className="nf-logo">
                    Nex<span className="nf-logo-accent">Flow</span>
                    <span className="nf-logo-sub">/ Prospects</span>
                </div>
                <div className="nf-header-right">
                    <span className="nf-live-dot" title="Conectado" />
                    <span className="nf-badge">CRM INTERNO</span>
                </div>
            </header>

            <div className="nf-body">
                {/* ─── STATS ─── */}
                <div className="nf-stats-row">
                    {statCards.map((s, i) => (
                        <div
                            key={i}
                            className={`nf-stat-card ${s.accentGreen ? "accent-green" : ""}`}
                        >
                            <span className="nf-stat-icon">{s.icon}</span>
                            <div className={`nf-stat-num ${s.colorClass}`}>{s.num}</div>
                            <div className="nf-stat-label">{s.label}</div>
                        </div>
                    ))}
                </div>

                {/* ─── TOOLBAR ─── */}
                <div className="nf-toolbar">
                    <div className="nf-search">
                        <span className="nf-search-icon">🔍</span>
                        <input
                            placeholder="Buscar por nome, WhatsApp ou segmento..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <select
                        className="nf-select"
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                    >
                        <option value="todos">Todos os status</option>
                        {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                            <option key={k} value={k}>
                                {v.label}
                            </option>
                        ))}
                    </select>
                    <select
                        className="nf-select"
                        value={filterEtapa}
                        onChange={(e) => setFilterEtapa(e.target.value)}
                    >
                        <option value="todas">Todas as etapas</option>
                        {Object.entries(ETAPA_LABEL).map(([k, v]) => (
                            <option key={k} value={k}>
                                {v}
                            </option>
                        ))}
                    </select>
                    <button className="nf-btn-refresh" onClick={load}>
                        <span className="icon">⟳</span> Atualizar
                    </button>
                </div>

                {/* ─── TABLE ─── */}
                {loading ? (
                    <div className="nf-loading">
                        <div className="nf-spinner" />
                        <div className="nf-loading-text">Carregando prospects...</div>
                    </div>
                ) : error ? (
                    <div className="nf-error">
                        <div className="nf-error-title">⚠ Erro ao conectar no Supabase</div>
                        <div className="nf-error-sub">Verifique SUPABASE_URL e SUPABASE_KEY.</div>
                    </div>
                ) : (
                    <div className="nf-table-wrap">
                        <table className="nf-table">
                            <thead>
                                <tr>
                                    {[
                                        "Nome",
                                        "WhatsApp",
                                        "Segmento",
                                        "Plano",
                                        "Etapa",
                                        "Status",
                                        "Última interação",
                                        "Ações",
                                    ].map((h) => (
                                        <th key={h}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="nf-empty">
                                            Nenhum prospect encontrado
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((p) => (
                                        <tr key={p.id}>
                                            <td>
                                                <div className="nf-cell-name">{p.nome || "—"}</div>
                                                {p.email && (
                                                    <div className="nf-cell-email">{p.email}</div>
                                                )}
                                            </td>
                                            <td>
                                                <span className="nf-cell-phone">{p.whatsapp}</span>
                                            </td>
                                            <td>{p.segmento || "—"}</td>
                                            <td>
                                                <span className="nf-cell-plan">
                                                    {p.plano_interesse
                                                        ?.replace(" — ", "\n")
                                                        .split(" —")[0] || "—"}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="nf-etapa-badge">
                                                    {ETAPA_LABEL[p.etapa] || p.etapa || "—"}
                                                </span>
                                            </td>
                                            <td>
                                                <span
                                                    className="nf-status-badge"
                                                    style={{
                                                        background: STATUS_CONFIG[p.status]?.bg,
                                                        color: STATUS_CONFIG[p.status]?.color,
                                                        border: `1px solid ${STATUS_CONFIG[p.status]?.color || "#6b6b80"}22`,
                                                    }}
                                                >
                                                    <span
                                                        className="nf-status-dot"
                                                        style={{
                                                            background: STATUS_CONFIG[p.status]?.color,
                                                        }}
                                                    />
                                                    {STATUS_CONFIG[p.status]?.label || p.status}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="nf-cell-time">
                                                    {timeAgo(p.ultima_interacao)}
                                                </div>
                                                <div className="nf-cell-time-sub">
                                                    {fmt(p.ultima_interacao)}
                                                </div>
                                            </td>
                                            <td>
                                                <div className="nf-actions">
                                                    <button
                                                        className="nf-btn nf-btn-ghost"
                                                        onClick={() => {
                                                            setSelectedProspect(p);
                                                            setEditingId(p.id);
                                                            setEditStatus(p.status);
                                                            setEditObs(p.observacoes || "");
                                                        }}
                                                    >
                                                        ✏ Editar
                                                    </button>
                                                    {p.status !== "fechado" && (
                                                        <button
                                                            className="nf-btn nf-btn-success"
                                                            onClick={() => marcarFechado(p.id)}
                                                        >
                                                            Fechar ✓
                                                        </button>
                                                    )}
                                                    <a
                                                        href={`https://wa.me/${p.whatsapp}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <button className="nf-btn nf-btn-primary">
                                                            WA
                                                        </button>
                                                    </a>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* ─── FOOTER ─── */}
                <div className="nf-footer-info">
                    <span>
                        {filtered.length} de {prospects.length} prospects
                    </span>
                    <span>Última atualização: {new Date().toLocaleTimeString("pt-BR")}</span>
                </div>
            </div>

            {/* ─── MODAL EDITAR ─── */}
            {editingId && selectedProspect && (
                <div
                    className="nf-modal-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setEditingId(null);
                    }}
                >
                    <div className="nf-modal-box">
                        <div className="nf-modal-title">
                            EDITAR PROSPECT
                            <span className="nf-modal-title-line" />
                        </div>

                        <div className="nf-modal-grid">
                            <div>
                                <label className="nf-m-label">Nome</label>
                                <div className="nf-m-value">{selectedProspect.nome}</div>
                            </div>
                            <div>
                                <label className="nf-m-label">WhatsApp</label>
                                <div className="nf-m-value">{selectedProspect.whatsapp}</div>
                            </div>
                        </div>

                        <label className="nf-m-label">Status</label>
                        <select
                            className="nf-m-select"
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value)}
                        >
                            {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                                <option key={k} value={k}>
                                    {v.label}
                                </option>
                            ))}
                        </select>

                        <label className="nf-m-label">Observações internas</label>
                        <textarea
                            className="nf-m-textarea"
                            placeholder="Anotações sobre esse prospect..."
                            value={editObs}
                            onChange={(e) => setEditObs(e.target.value)}
                        />

                        {selectedProspect.agendamento_call && (
                            <div className="nf-call-alert">
                                📅 Call agendada: {fmt(selectedProspect.agendamento_call)}
                            </div>
                        )}

                        <div className="nf-modal-actions">
                            <button
                                className="nf-btn nf-btn-ghost"
                                onClick={() => setEditingId(null)}
                            >
                                Cancelar
                            </button>
                            <button
                                className="nf-btn nf-btn-primary"
                                onClick={() => saveEdit(editingId)}
                                disabled={saving}
                            >
                                {saving ? "Salvando..." : "Salvar alterações"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
