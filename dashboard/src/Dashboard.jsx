import React, { useState, useEffect, useMemo } from "react";
import {
    LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    ComposedChart, Area, AreaChart
} from "recharts";
import RAW_DATA from "./data.json";

// ─── PALETA DE COLORES TCC ───────────────────────────────────────────────────
const THEME = {
    bg: "#FAF8F5",
    cardBg: "#FFFFFF",
    textMain: "#2A2B2A",
    textMuted: "#737373",
    accentGold: "#C1A68D",
    accentGreen: "#4A5D4E",
    accentRed: "#8B3A3A",
    accentDark: "#1C1917",
    border: "#EAE6DF",
    chartColors: ["#4A5D4E", "#C1A68D", "#8C9C8A", "#D9CFC4", "#2A2B2A", "#A07850", "#6B8F71"]
};

// ─── HELPER: extraer valor de actions array ──────────────────────────────────
const getAction = (actions, type) => {
    if (!actions) return 0;
    const found = actions.find(a => a.action_type === type);
    return found ? parseFloat(found.value) || 0 : 0;
};

// Suma de múltiples tipos de action
const getActions = (actions, types) =>
    types.reduce((sum, t) => sum + getAction(actions, t), 0);

// ─── MAPEO DE CAMPOS V2 ──────────────────────────────────────────────────────
const parseRecord = (r) => {
    const actions = r.actions || [];
    const leads = getActions(actions, ["lead", "onsite_conversion.lead"]);
    const convs = getAction(actions, "onsite_conversion.messaging_conversation_started_7d");
    const videoViews = getAction(actions, "video_view");
    const purchases = getAction(actions, "omni_purchase");
    const isProfileVisit = r.optimization_goal === "PROFILE_VISIT" ||
        (r.campaign_name && r.campaign_name.includes("VISITA PERFIL"));
    const visits = isProfileVisit ? (r.reach || 0) : 0;

    // date_start: "YYYY-MM-DD"
    const ds = r.date_start || "";
    const dateLabel = ds ? `${ds.slice(8, 10)}/${ds.slice(5, 7)}` : "";

    return {
        dateLabel,
        campaignName: r.campaign_name || "Desconocida",
        spend: parseFloat(r.spend) || 0,
        impressions: parseInt(r.impressions) || 0,
        clicks: parseInt(r.clicks) || 0,
        reach: parseInt(r.reach) || 0,
        ctr: parseFloat(r.ctr) || 0,
        leads,
        convs,
        videoViews,
        purchases,
        visits,
        optimization_goal: r.optimization_goal || "",
    };
};

// ─── LIMPIEZA DE NOMBRES ─────────────────────────────────────────────────────
const cleanName = (name) => {
    if (name.includes("Personas que visitaron")) return "Remarketing Web";
    if (name.includes("Clientes potenciales B2C")) return "Formularios B2C";
    if (name.includes("Clientes potenciales")) return "Formularios Leads";
    if (name.includes("Negocios")) return "Mensajes B2B";
    if (name.includes("LEADS - FORMS - B2C")) return "Formularios B2C";
    if (name.includes("LEADS - FORMS")) return "Formularios B2B";
    if (name.includes("MANTENIMIENTO")) return "Mantenimiento";
    if (name.includes("REMARKETING")) return "Remarketing Caliente";
    if (name.includes("VISITA PERFIL")) return "Tráfico al Perfil";
    if (name.includes("CONTENIDO")) return "Distribución Contenido";
    if (name.includes("LEADS")) return "Mensajes Evergreen";
    // fallback: shorten
    const match = name.match(/\[([^\]]+)\]/g);
    if (match && match.length >= 2) return match.slice(1, 3).join(" ").replace(/\[|\]/g, "");
    return name.length > 40 ? name.slice(0, 40) + "…" : name;
};

export default function CanvasMetaDashboard() {
    const [activeTab, setActiveTab] = useState("overview");
    const [animIn, setAnimIn] = useState(false);

    useEffect(() => { setTimeout(() => setAnimIn(true), 100); }, []);

    const { dailyData, campData, kpis } = useMemo(() => {
        const byDate = {};
        const byCamp = {};
        let tSpend = 0, tImpr = 0, tClicks = 0, tLeads = 0, tConvs = 0;
        let tViews = 0, tVisits = 0, tPurchases = 0, tRevenue = 0;

        RAW_DATA.forEach((raw) => {
            const r = parseRecord(raw);

            tSpend += r.spend;
            tImpr += r.impressions;
            tClicks += r.clicks;
            tLeads += r.leads;
            tConvs += r.convs;
            tViews += r.videoViews;
            tVisits += r.visits;
            tPurchases += r.purchases;

            // Agrupación Diaria
            const d = r.dateLabel;
            if (!byDate[d]) byDate[d] = { date: d, spend: 0, leads: 0, convs: 0, videoViews: 0, purchases: 0 };
            byDate[d].spend += r.spend;
            byDate[d].leads += r.leads;
            byDate[d].convs += r.convs;
            byDate[d].videoViews += r.videoViews;
            byDate[d].purchases += r.purchases;

            // Agrupación por Campaña
            const k = cleanName(r.campaignName);
            if (!byCamp[k]) byCamp[k] = { name: k, spend: 0, impressions: 0, clicks: 0, leads: 0, convs: 0, views: 0, visits: 0, purchases: 0 };
            byCamp[k].spend += r.spend;
            byCamp[k].impressions += r.impressions;
            byCamp[k].clicks += r.clicks;
            byCamp[k].leads += r.leads;
            byCamp[k].convs += r.convs;
            byCamp[k].views += r.videoViews;
            byCamp[k].visits += r.visits;
            byCamp[k].purchases += r.purchases;
        });

        const parsedDaily = Object.values(byDate)
            .filter(d => d.date)
            .sort((a, b) => a.date.localeCompare(b.date));

        const parsedCamp = Object.values(byCamp)
            .map(c => ({
                ...c,
                ctr: c.impressions > 0 ? +((c.clicks / c.impressions) * 100).toFixed(2) : 0,
                cpl: c.leads > 0 ? Math.round(c.spend / c.leads) : 0,
                cpc_conv: c.convs > 0 ? Math.round(c.spend / c.convs) : 0,
                cpp: c.purchases > 0 ? Math.round(c.spend / c.purchases) : 0,
            }))
            .sort((a, b) => b.spend - a.spend);

        return {
            dailyData: parsedDaily,
            campData: parsedCamp,
            kpis: {
                spend: tSpend,
                leads: tLeads,
                cpl: tLeads > 0 ? Math.round(tSpend / tLeads) : 0,
                convs: tConvs,
                cpc_conv: tConvs > 0 ? Math.round(tSpend / tConvs) : 0,
                ctr: tImpr > 0 ? ((tClicks / tImpr) * 100).toFixed(2) : 0,
                views: tViews,
                visits: tVisits,
                purchases: tPurchases,
                cpp: tPurchases > 0 ? Math.round(tSpend / tPurchases) : 0,
            }
        };
    }, []);

    const formatCOP = (n) =>
        new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
    const formatNum = (n) => new Intl.NumberFormat("es-CO").format(n);

    // ─── UI COMPONENTS ──────────────────────────────────────────────────────────
    const KpiCard = ({ title, value, sub, highlight, color }) => {
        const accentColor = color || (highlight ? THEME.accentGreen : THEME.textMain);
        return (
            <div
                style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "24px", display: "flex", flexDirection: "column", gap: "8px", borderRadius: "2px", transition: "box-shadow 0.2s" }}
                onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 20px rgba(0,0,0,0.08)"}
                onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
            >
                <span style={{ fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", color: THEME.textMuted, fontWeight: 600 }}>
                    {title}
                </span>
                <span style={{ fontSize: "26px", fontWeight: 400, color: accentColor, fontFamily: "'Playfair Display', serif" }}>
                    {value}
                </span>
                {sub && <span style={{ fontSize: "12px", color: THEME.textMuted }}>{sub}</span>}
            </div>
        );
    };

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "12px 16px", boxShadow: "0 10px 30px rgba(0,0,0,0.08)" }}>
                    <p style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 600, color: THEME.textMain }}>{label}</p>
                    {payload.map((p, i) => (
                        <p key={i} style={{ margin: "4px 0", fontSize: "13px", color: THEME.textMuted }}>
                            <span style={{ color: p.color, fontWeight: 600 }}>{p.name}:</span>{" "}
                            {p.name.includes("Costo") || p.name.includes("Gasto") ? formatCOP(p.value) : formatNum(p.value)}
                        </p>
                    ))}
                </div>
            );
        }
        return null;
    };

    const tabs = [
        { id: "overview", label: "Vista General" },
        { id: "campaigns", label: "Desglose por Campaña" },
        { id: "trends", label: "Tendencias Diarias" },
    ];

    return (
        <div style={{ minHeight: "100vh", background: THEME.bg, color: THEME.textMain, fontFamily: "'Inter', sans-serif", opacity: animIn ? 1 : 0, transition: "opacity 0.8s" }}>

            {/* HEADER */}
            <header style={{ background: THEME.cardBg, borderBottom: `1px solid ${THEME.border}`, padding: "32px 40px" }}>
                <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 20 }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 400, fontFamily: "'Playfair Display', serif", color: THEME.accentDark }}>
                            The Canvas Company
                        </h1>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: THEME.textMuted, letterSpacing: "0.5px" }}>
                            Reporte de Rendimiento Meta Ads · {formatNum(RAW_DATA.length)} registros
                        </p>
                    </div>
                    <div style={{ display: "flex", gap: "4px", background: THEME.bg, padding: "4px", border: `1px solid ${THEME.border}` }}>
                        {tabs.map(t => (
                            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
                                padding: "8px 20px",
                                background: activeTab === t.id ? THEME.cardBg : "transparent",
                                color: activeTab === t.id ? THEME.textMain : THEME.textMuted,
                                border: activeTab === t.id ? `1px solid ${THEME.border}` : "1px solid transparent",
                                fontSize: "12px", fontWeight: 500, cursor: "pointer", transition: "all 0.2s"
                            }}>{t.label}</button>
                        ))}
                    </div>
                </div>
            </header>

            <main style={{ maxWidth: 1280, margin: "0 auto", padding: "40px 20px" }}>

                {/* ── PESTAÑA 1: VISTA GENERAL ─────────────────────────────────── */}
                {activeTab === "overview" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "40px" }}>

                        {/* KPIs — fila 1: conversión */}
                        <div>
                            <p style={{ margin: "0 0 12px", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", color: THEME.textMuted, fontWeight: 600 }}>
                                Métricas de Conversión
                            </p>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px" }}>
                                <KpiCard title="Conversaciones Iniciadas" value={formatNum(kpis.convs)} sub="7-day window" highlight />
                                <KpiCard title="Costo por Conversación" value={formatCOP(kpis.cpc_conv)} sub="Promedio" highlight />
                                <KpiCard title="Leads Capturados" value={formatNum(kpis.leads)} sub="lead + onsite_lead" />
                                <KpiCard title="Costo por Lead" value={formatCOP(kpis.cpl)} sub="Promedio" />
                                <KpiCard title="Compras" value={formatNum(kpis.purchases)} sub="omni_purchase"
                                    color={kpis.purchases > 0 ? THEME.accentRed : THEME.textMuted} />
                                <KpiCard title="Costo por Compra" value={kpis.cpp > 0 ? formatCOP(kpis.cpp) : "—"} sub="cpp promedio"
                                    color={kpis.purchases > 0 ? THEME.accentRed : THEME.textMuted} />
                            </div>
                        </div>

                        {/* KPIs — fila 2: alcance y contenido */}
                        <div>
                            <p style={{ margin: "0 0 12px", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", color: THEME.textMuted, fontWeight: 600 }}>
                                Alcance y Medios
                            </p>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "12px" }}>
                                <KpiCard title="Gasto Total" value={formatCOP(kpis.spend)} sub="Inversión acumulada" />
                                <KpiCard title="CTR Promedio" value={`${kpis.ctr}%`} sub="Clics / Impresiones" />
                                <KpiCard title="Vistas de Video" value={formatNum(kpis.views)} sub="video_view actions" />
                                <KpiCard title="Visitas al Perfil" value={formatNum(kpis.visits)} sub="Campañas PROFILE_VISIT" />
                            </div>
                        </div>

                        {/* Gráficos */}
                        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                            <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "32px" }}>
                                <h3 style={{ margin: "0 0 24px", fontSize: "12px", fontWeight: 600, color: THEME.textMuted, textTransform: "uppercase", letterSpacing: "1px" }}>
                                    Adquisición diaria: Conversaciones vs Leads
                                </h3>
                                <ResponsiveContainer width="100%" height={280}>
                                    <ComposedChart data={dailyData}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={THEME.border} />
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} dy={10} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} />
                                        <Tooltip content={<CustomTooltip />} />
                                        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 20 }} />
                                        <Bar dataKey="convs" name="Conversaciones" fill={THEME.accentGreen} barSize={10} />
                                        <Line type="monotone" dataKey="leads" name="Leads" stroke={THEME.accentGold} strokeWidth={3} dot={{ r: 4, fill: THEME.accentGold }} />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>

                            <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "32px" }}>
                                <h3 style={{ margin: "0 0 20px", fontSize: "12px", fontWeight: 600, color: THEME.textMuted, textTransform: "uppercase", letterSpacing: "1px" }}>
                                    Composición de Inversión
                                </h3>
                                <ResponsiveContainer width="100%" height={200}>
                                    <PieChart>
                                        <Pie data={campData.slice(0, 6)} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="spend" stroke="none">
                                            {campData.slice(0, 6).map((_, i) => <Cell key={i} fill={THEME.chartColors[i % THEME.chartColors.length]} />)}
                                        </Pie>
                                        <Tooltip formatter={(v) => formatCOP(v)} contentStyle={{ border: `1px solid ${THEME.border}`, fontSize: 12 }} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div style={{ marginTop: 8 }}>
                                    {campData.slice(0, 6).map((c, i) => (
                                        <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0", borderBottom: `1px solid ${THEME.border}` }}>
                                            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: THEME.textMuted }}>
                                                <span style={{ width: 8, height: 8, borderRadius: "50%", background: THEME.chartColors[i % THEME.chartColors.length], display: "inline-block", flexShrink: 0 }} />
                                                {c.name}
                                            </span>
                                            <span style={{ fontSize: 11, fontWeight: 600, color: THEME.textMain }}>{formatCOP(c.spend)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── PESTAÑA 2: CAMPAÑAS ──────────────────────────────────────── */}
                {activeTab === "campaigns" && (
                    <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, overflow: "hidden" }}>
                        <div style={{ padding: "24px 32px", borderBottom: `1px solid ${THEME.border}`, background: THEME.bg }}>
                            <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 600 }}>Desglose por Campaña</h2>
                            <p style={{ margin: "4px 0 0", fontSize: "12px", color: THEME.textMuted }}>
                                {campData.length} campañas · Datos del array de actions (v2)
                            </p>
                        </div>
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "right" }}>
                                <thead>
                                    <tr>
                                        {["Campaña", "Gasto", "Conversaciones", "Costo/Conv.", "Leads", "CPL", "Compras", "CPP", "CTR"].map((h, i) => (
                                            <th key={i} style={{ padding: "14px 16px", textAlign: i === 0 ? "left" : "right", color: THEME.textMuted, fontSize: "11px", textTransform: "uppercase", borderBottom: `2px solid ${THEME.border}`, whiteSpace: "nowrap" }}>
                                                {h}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {campData.map((c, i) => (
                                        <tr key={i} style={{ borderBottom: `1px solid ${THEME.border}`, transition: "background 0.15s" }}
                                            onMouseEnter={e => e.currentTarget.style.background = THEME.bg}
                                            onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                                        >
                                            <td style={{ padding: "13px 16px", textAlign: "left", fontSize: "13px", fontWeight: 500, maxWidth: 220, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.name}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px" }}>{formatCOP(c.spend)}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px", fontWeight: c.convs > 0 ? 600 : 400, color: c.convs > 0 ? THEME.accentGreen : THEME.textMain }}>{formatNum(c.convs)}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px" }}>{c.cpc_conv > 0 ? formatCOP(c.cpc_conv) : "—"}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px", fontWeight: c.leads > 0 ? 600 : 400, color: c.leads > 0 ? THEME.accentGold : THEME.textMain }}>{formatNum(c.leads)}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px" }}>{c.cpl > 0 ? formatCOP(c.cpl) : "—"}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px", fontWeight: c.purchases > 0 ? 700 : 400, color: c.purchases > 0 ? THEME.accentRed : THEME.textMuted }}>{c.purchases > 0 ? formatNum(c.purchases) : "—"}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px", color: c.cpp > 0 ? THEME.accentRed : THEME.textMuted }}>{c.cpp > 0 ? formatCOP(c.cpp) : "—"}</td>
                                            <td style={{ padding: "13px 16px", fontSize: "13px" }}>{c.ctr}%</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── PESTAÑA 3: TENDENCIAS ────────────────────────────────────── */}
                {activeTab === "trends" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                        <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "32px" }}>
                            <h3 style={{ margin: "0 0 24px", fontSize: "12px", fontWeight: 600, color: THEME.textMuted, textTransform: "uppercase", letterSpacing: "1px" }}>
                                Gasto Diario (COP)
                            </h3>
                            <ResponsiveContainer width="100%" height={260}>
                                <AreaChart data={dailyData}>
                                    <defs>
                                        <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor={THEME.accentGreen} stopOpacity={0.2} />
                                            <stop offset="95%" stopColor={THEME.accentGreen} stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={THEME.border} />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Area type="monotone" dataKey="spend" name="Gasto" stroke={THEME.accentGreen} fill="url(#spendGrad)" strokeWidth={2} dot={{ r: 4, fill: THEME.accentGreen }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "24px" }}>
                            {[
                                { key: "leads", label: "Leads por Día", color: THEME.accentGold },
                                { key: "convs", label: "Conversaciones por Día", color: THEME.accentGreen },
                                { key: "purchases", label: "Compras por Día", color: THEME.accentRed },
                            ].map(({ key, label, color }) => (
                                <div key={key} style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "28px" }}>
                                    <h3 style={{ margin: "0 0 20px", fontSize: "12px", fontWeight: 600, color: THEME.textMuted, textTransform: "uppercase", letterSpacing: "1px" }}>{label}</h3>
                                    <ResponsiveContainer width="100%" height={200}>
                                        <BarChart data={dailyData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={THEME.border} />
                                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: THEME.textMuted }} dy={8} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: THEME.textMuted }} />
                                            <Tooltip content={<CustomTooltip />} />
                                            <Bar dataKey={key} name={label.split(" ")[0]} fill={color} barSize={10} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ))}
                        </div>

                        <div style={{ background: THEME.cardBg, border: `1px solid ${THEME.border}`, padding: "32px" }}>
                            <h3 style={{ margin: "0 0 24px", fontSize: "12px", fontWeight: 600, color: THEME.textMuted, textTransform: "uppercase", letterSpacing: "1px" }}>
                                Vistas de Video por Día
                            </h3>
                            <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={dailyData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={THEME.border} />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: THEME.textMuted }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Bar dataKey="videoViews" name="Video Views" fill={THEME.accentGold} barSize={10} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
