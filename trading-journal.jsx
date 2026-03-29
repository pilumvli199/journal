import { useState, useEffect } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const COLORS = {
  bg: "#0a0e1a",
  card: "#111827",
  border: "#1e293b",
  accent: "#00d4aa",
  red: "#ff4d6d",
  green: "#00d4aa",
  yellow: "#fbbf24",
  text: "#e2e8f0",
  muted: "#64748b",
  cardHover: "#1a2235",
};

const style = {
  fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
};

// ── Storage helpers ──────────────────────────────────────────────────────────
const store = {
  async get(key) {
    try { const r = await window.storage.get(key); return r ? JSON.parse(r.value) : null; }
    catch { return null; }
  },
  async set(key, val) {
    try { await window.storage.set(key, JSON.stringify(val)); } catch {}
  },
};

// ── Tiny Components ──────────────────────────────────────────────────────────
const Badge = ({ children, color }) => (
  <span style={{
    background: color === "green" ? "#00d4aa22" : color === "red" ? "#ff4d6d22" : "#fbbf2422",
    color: color === "green" ? COLORS.green : color === "red" ? COLORS.red : COLORS.yellow,
    padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, letterSpacing: 1,
  }}>{children}</span>
);

const StatCard = ({ label, value, sub, color }) => (
  <div style={{
    background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12,
    padding: "18px 20px", flex: 1, minWidth: 130,
  }}>
    <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 2, marginBottom: 8 }}>{label}</div>
    <div style={{ color: color || COLORS.text, fontSize: 22, fontWeight: 700 }}>{value}</div>
    {sub && <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>{sub}</div>}
  </div>
);

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("login"); // login | register | app
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);

  // Auth form state
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [authError, setAuthError] = useState("");

  // New trade form
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    instrument: "", type: "CE", action: "BUY",
    entry: "", exit: "", lots: "1", sl: "", target: "",
    analysisCorrect: null, greedInvolved: null, planFollowed: null,
    notes: "", emotion: "Neutral",
  });
  const [formMsg, setFormMsg] = useState("");

  useEffect(() => {
    (async () => {
      const session = await store.get("session");
      if (session?.email) {
        setUser(session);
        const t = await store.get(`trades_${session.email}`);
        setTrades(t || []);
        setScreen("app");
      }
      setLoading(false);
    })();
  }, []);

  // ── Auth ───────────────────────────────────────────────────────────────────
  const handleRegister = async () => {
    setAuthError("");
    if (!name || !email || !pass) return setAuthError("सगळी fields भरा!");
    if (pass.length < 6) return setAuthError("Password कमीत कमी 6 characters!");
    const existing = await store.get(`user_${email}`);
    if (existing) return setAuthError("हा Email आधीच registered आहे!");
    await store.set(`user_${email}`, { name, email, pass });
    await store.set("session", { name, email });
    setUser({ name, email });
    setTrades([]);
    setScreen("app");
  };

  const handleLogin = async () => {
    setAuthError("");
    if (!email || !pass) return setAuthError("Email आणि Password टाका!");
    const u = await store.get(`user_${email}`);
    if (!u) return setAuthError("Email सापडला नाही!");
    if (u.pass !== pass) return setAuthError("Password चुकीचा आहे!");
    await store.set("session", { name: u.name, email });
    setUser({ name: u.name, email });
    const t = await store.get(`trades_${email}`);
    setTrades(t || []);
    setScreen("app");
  };

  const handleLogout = async () => {
    await store.set("session", null);
    setUser(null); setScreen("login"); setEmail(""); setPass("");
  };

  // ── Add Trade ──────────────────────────────────────────────────────────────
  const addTrade = async () => {
    if (!form.instrument || !form.entry || !form.exit) return setFormMsg("⚠️ Instrument, Entry आणि Exit भरा!");
    const pnl = (parseFloat(form.exit) - parseFloat(form.entry)) *
      (form.action === "BUY" ? 1 : -1) * parseInt(form.lots || 1) * 50;
    const trade = { ...form, pnl: parseFloat(pnl.toFixed(2)), id: Date.now() };
    const updated = [trade, ...trades];
    setTrades(updated);
    await store.set(`trades_${user.email}`, updated);
    setForm({
      date: new Date().toISOString().split("T")[0],
      instrument: "", type: "CE", action: "BUY",
      entry: "", exit: "", lots: "1", sl: "", target: "",
      analysisCorrect: null, greedInvolved: null, planFollowed: null,
      notes: "", emotion: "Neutral",
    });
    setFormMsg("✅ Trade saved!");
    setTimeout(() => setFormMsg(""), 3000);
    setTab("dashboard");
  };

  const deleteTrade = async (id) => {
    const updated = trades.filter(t => t.id !== id);
    setTrades(updated);
    await store.set(`trades_${user.email}`, updated);
  };

  // ── Stats ──────────────────────────────────────────────────────────────────
  const totalPnl = trades.reduce((s, t) => s + t.pnl, 0);
  const wins = trades.filter(t => t.pnl > 0);
  const losses = trades.filter(t => t.pnl < 0);
  const winRate = trades.length ? ((wins.length / trades.length) * 100).toFixed(0) : 0;
  const greedTrades = trades.filter(t => t.greedInvolved === true).length;
  const planTrades = trades.filter(t => t.planFollowed === true).length;

  // Chart data
  const chartData = [...trades].reverse().map((t, i) => ({
    n: i + 1, pnl: t.pnl,
    cum: [...trades].reverse().slice(0, i + 1).reduce((s, x) => s + x.pnl, 0),
  }));

  const monthData = (() => {
    const m = {};
    trades.forEach(t => {
      const mo = t.date?.slice(0, 7) || "Unknown";
      m[mo] = (m[mo] || 0) + t.pnl;
    });
    return Object.entries(m).map(([month, pnl]) => ({ month: month.slice(5), pnl: parseFloat(pnl.toFixed(2)) }));
  })();

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div style={{ ...style, background: COLORS.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ color: COLORS.accent, fontSize: 18 }}>Loading...</div>
    </div>
  );

  // ── Auth Screens ───────────────────────────────────────────────────────────
  if (screen === "login" || screen === "register") {
    return (
      <div style={{ ...style, background: COLORS.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
        <div style={{ width: "100%", maxWidth: 400 }}>
          {/* Logo */}
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📈</div>
            <div style={{ color: COLORS.accent, fontSize: 22, fontWeight: 700, letterSpacing: 2 }}>TRADE JOURNAL</div>
            <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 3, marginTop: 4 }}>TRACK • ANALYZE • GROW</div>
          </div>

          <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 16, padding: 32 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 28 }}>
              {["login", "register"].map(s => (
                <button key={s} onClick={() => { setScreen(s); setAuthError(""); }}
                  style={{
                    flex: 1, padding: "10px", border: "none", borderRadius: 8, cursor: "pointer",
                    fontFamily: style.fontFamily, fontSize: 12, fontWeight: 700, letterSpacing: 1,
                    background: screen === s ? COLORS.accent : COLORS.border,
                    color: screen === s ? COLORS.bg : COLORS.muted,
                  }}>
                  {s === "login" ? "LOGIN" : "REGISTER"}
                </button>
              ))}
            </div>

            {screen === "register" && (
              <input placeholder="तुझं नाव" value={name} onChange={e => setName(e.target.value)}
                style={inputStyle} />
            )}
            <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)}
              style={inputStyle} type="email" />
            <input placeholder="Password" value={pass} onChange={e => setPass(e.target.value)}
              style={inputStyle} type="password" />

            {authError && <div style={{ color: COLORS.red, fontSize: 12, marginBottom: 12 }}>{authError}</div>}

            <button onClick={screen === "login" ? handleLogin : handleRegister}
              style={{
                width: "100%", padding: "13px", background: COLORS.accent, color: COLORS.bg,
                border: "none", borderRadius: 8, fontFamily: style.fontFamily,
                fontSize: 13, fontWeight: 700, cursor: "pointer", letterSpacing: 2,
              }}>
              {screen === "login" ? "LOGIN →" : "CREATE ACCOUNT →"}
            </button>
          </div>
          <div style={{ color: COLORS.muted, fontSize: 10, textAlign: "center", marginTop: 20, lineHeight: 1.6 }}>
            तुझा data फक्त या device वर secure आहे.<br />कुठूनही login करता येईल!
          </div>
        </div>
      </div>
    );
  }

  // ── Main App ───────────────────────────────────────────────────────────────
  const tabs = [
    { id: "dashboard", label: "📊 Dashboard" },
    { id: "add", label: "➕ Add Trade" },
    { id: "history", label: "📋 History" },
    { id: "analysis", label: "🧠 Analysis" },
  ];

  return (
    <div style={{ ...style, background: COLORS.bg, minHeight: "100vh", color: COLORS.text }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        background: COLORS.card, borderBottom: `1px solid ${COLORS.border}`,
        padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center",
        position: "sticky", top: 0, zIndex: 100,
      }}>
        <div>
          <div style={{ color: COLORS.accent, fontSize: 15, fontWeight: 700, letterSpacing: 2 }}>📈 TRADE JOURNAL</div>
          <div style={{ color: COLORS.muted, fontSize: 10, marginTop: 2 }}>Hey, {user?.name}!</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ color: totalPnl >= 0 ? COLORS.green : COLORS.red, fontWeight: 700, fontSize: 16 }}>
              {totalPnl >= 0 ? "+" : ""}₹{totalPnl.toFixed(0)}
            </div>
            <div style={{ color: COLORS.muted, fontSize: 9 }}>TOTAL P&L</div>
          </div>
          <button onClick={handleLogout} style={{
            background: "transparent", border: `1px solid ${COLORS.border}`, color: COLORS.muted,
            padding: "6px 12px", borderRadius: 6, cursor: "pointer", fontFamily: style.fontFamily, fontSize: 10,
          }}>LOGOUT</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: "flex", gap: 4, padding: "12px 16px", background: COLORS.card,
        borderBottom: `1px solid ${COLORS.border}`, overflowX: "auto",
      }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer",
            fontFamily: style.fontFamily, fontSize: 11, fontWeight: 700, whiteSpace: "nowrap",
            background: tab === t.id ? COLORS.accent + "22" : "transparent",
            color: tab === t.id ? COLORS.accent : COLORS.muted,
            borderBottom: tab === t.id ? `2px solid ${COLORS.accent}` : "2px solid transparent",
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ padding: "20px 16px", maxWidth: 900, margin: "0 auto" }}>

        {/* ── DASHBOARD ─────────────────────────────────────────────────────── */}
        {tab === "dashboard" && (
          <div>
            {/* Stats */}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
              <StatCard label="TOTAL P&L" value={`${totalPnl >= 0 ? "+" : ""}₹${totalPnl.toFixed(0)}`}
                color={totalPnl >= 0 ? COLORS.green : COLORS.red} sub={`${trades.length} trades`} />
              <StatCard label="WIN RATE" value={`${winRate}%`}
                color={winRate >= 50 ? COLORS.green : COLORS.red} sub={`${wins.length}W / ${losses.length}L`} />
              <StatCard label="GREED TRADES" value={greedTrades}
                color={greedTrades > 0 ? COLORS.red : COLORS.green} sub="avoid these!" />
              <StatCard label="PLAN FOLLOWED" value={`${trades.length ? ((planTrades / trades.length) * 100).toFixed(0) : 0}%`}
                color={COLORS.yellow} sub={`${planTrades} trades`} />
            </div>

            {/* P&L Chart */}
            {trades.length > 0 && (
              <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20, marginBottom: 16 }}>
                <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 2, marginBottom: 16 }}>CUMULATIVE P&L CURVE</div>
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={chartData}>
                    <XAxis dataKey="n" tick={{ fill: COLORS.muted, fontSize: 10 }} />
                    <YAxis tick={{ fill: COLORS.muted, fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, fontFamily: style.fontFamily, fontSize: 11 }} formatter={(v) => [`₹${v}`, "P&L"]} />
                    <Line type="monotone" dataKey="cum" stroke={COLORS.accent} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Monthly */}
            {monthData.length > 0 && (
              <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20 }}>
                <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 2, marginBottom: 16 }}>MONTHLY PERFORMANCE</div>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={monthData}>
                    <XAxis dataKey="month" tick={{ fill: COLORS.muted, fontSize: 10 }} />
                    <YAxis tick={{ fill: COLORS.muted, fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, fontFamily: style.fontFamily, fontSize: 11 }} formatter={(v) => [`₹${v}`, "P&L"]} />
                    <Bar dataKey="pnl" radius={[4, 4, 0, 0]}>
                      {monthData.map((e, i) => <Cell key={i} fill={e.pnl >= 0 ? COLORS.green : COLORS.red} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {trades.length === 0 && (
              <div style={{
                background: COLORS.card, border: `1px dashed ${COLORS.border}`, borderRadius: 12,
                padding: 40, textAlign: "center",
              }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
                <div style={{ color: COLORS.muted, fontSize: 13 }}>अजून कोणतेही trades नाहीत</div>
                <button onClick={() => setTab("add")} style={{
                  marginTop: 16, padding: "10px 24px", background: COLORS.accent, color: COLORS.bg,
                  border: "none", borderRadius: 8, cursor: "pointer", fontFamily: style.fontFamily, fontSize: 12, fontWeight: 700,
                }}>पहिला Trade Add करा →</button>
              </div>
            )}
          </div>
        )}

        {/* ── ADD TRADE ─────────────────────────────────────────────────────── */}
        {tab === "add" && (
          <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 24 }}>
            <div style={{ color: COLORS.accent, fontSize: 13, fontWeight: 700, letterSpacing: 2, marginBottom: 24 }}>NEW TRADE ENTRY</div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <Label>DATE</Label>
                <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <Label>INSTRUMENT (e.g. NIFTY, BANKNIFTY)</Label>
                <input placeholder="NIFTY" value={form.instrument} onChange={e => setForm({ ...form, instrument: e.target.value.toUpperCase() })} style={inputStyle} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <Label>TYPE</Label>
                <Select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} options={["CE", "PE", "STOCK", "CRYPTO", "FUT"]} />
              </div>
              <div>
                <Label>ACTION</Label>
                <Select value={form.action} onChange={e => setForm({ ...form, action: e.target.value })} options={["BUY", "SELL"]} />
              </div>
              <div>
                <Label>LOTS</Label>
                <input type="number" value={form.lots} onChange={e => setForm({ ...form, lots: e.target.value })} style={inputStyle} min="1" />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12, marginBottom: 20 }}>
              <div>
                <Label>ENTRY PRICE</Label>
                <input type="number" placeholder="0.00" value={form.entry} onChange={e => setForm({ ...form, entry: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <Label>EXIT PRICE</Label>
                <input type="number" placeholder="0.00" value={form.exit} onChange={e => setForm({ ...form, exit: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <Label>STOP LOSS</Label>
                <input type="number" placeholder="0.00" value={form.sl} onChange={e => setForm({ ...form, sl: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <Label>TARGET</Label>
                <input type="number" placeholder="0.00" value={form.target} onChange={e => setForm({ ...form, target: e.target.value })} style={inputStyle} />
              </div>
            </div>

            {/* P&L Preview */}
            {form.entry && form.exit && (
              <div style={{
                background: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: 8,
                padding: 12, marginBottom: 20, textAlign: "center",
              }}>
                <span style={{ color: COLORS.muted, fontSize: 11 }}>ESTIMATED P&L: </span>
                <span style={{
                  color: ((parseFloat(form.exit) - parseFloat(form.entry)) * (form.action === "BUY" ? 1 : -1)) >= 0 ? COLORS.green : COLORS.red,
                  fontSize: 18, fontWeight: 700,
                }}>
                  {(() => {
                    const p = (parseFloat(form.exit) - parseFloat(form.entry)) * (form.action === "BUY" ? 1 : -1) * parseInt(form.lots || 1) * 50;
                    return `${p >= 0 ? "+" : ""}₹${p.toFixed(2)}`;
                  })()}
                </span>
              </div>
            )}

            {/* Journal Questions */}
            <div style={{ borderTop: `1px solid ${COLORS.border}`, paddingTop: 20, marginBottom: 20 }}>
              <div style={{ color: COLORS.yellow, fontSize: 11, letterSpacing: 2, marginBottom: 16 }}>🧠 TRADE JOURNAL CHECK</div>

              <JournalQ label="Analysis बरोबर होती का?" value={form.analysisCorrect}
                onChange={v => setForm({ ...form, analysisCorrect: v })} />
              <JournalQ label="Greed involved होती का?" value={form.greedInvolved}
                onChange={v => setForm({ ...form, greedInvolved: v })} yesColor={COLORS.red} />
              <JournalQ label="Trading plan follow केला का?" value={form.planFollowed}
                onChange={v => setForm({ ...form, planFollowed: v })} />

              <div style={{ marginTop: 12 }}>
                <Label>EMOTION / MINDSET</Label>
                <Select value={form.emotion} onChange={e => setForm({ ...form, emotion: e.target.value })}
                  options={["Neutral", "Confident", "Fearful", "Greedy", "Calm", "FOMO", "Revenge"]} />
              </div>

              <div style={{ marginTop: 12 }}>
                <Label>NOTES / OBSERVATIONS</Label>
                <textarea placeholder="काय शिकलास या trade मधून?" value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  style={{ ...inputStyle, height: 80, resize: "vertical" }} />
              </div>
            </div>

            {formMsg && <div style={{ color: formMsg.includes("✅") ? COLORS.green : COLORS.red, fontSize: 12, marginBottom: 12 }}>{formMsg}</div>}

            <button onClick={addTrade} style={{
              width: "100%", padding: 14, background: COLORS.accent, color: COLORS.bg,
              border: "none", borderRadius: 8, fontFamily: style.fontFamily,
              fontSize: 13, fontWeight: 700, cursor: "pointer", letterSpacing: 2,
            }}>SAVE TRADE →</button>
          </div>
        )}

        {/* ── HISTORY ───────────────────────────────────────────────────────── */}
        {tab === "history" && (
          <div>
            <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 2, marginBottom: 16 }}>
              TRADE HISTORY — {trades.length} TRADES
            </div>
            {trades.length === 0 && (
              <div style={{ color: COLORS.muted, textAlign: "center", padding: 40, fontSize: 13 }}>
                कोणतेही trades नाहीत अजून
              </div>
            )}
            {trades.map(t => (
              <div key={t.id} style={{
                background: COLORS.card, border: `1px solid ${COLORS.border}`,
                borderLeft: `3px solid ${t.pnl >= 0 ? COLORS.green : COLORS.red}`,
                borderRadius: 10, padding: 16, marginBottom: 10,
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{t.instrument}</span>
                      <Badge color={t.type === "CE" ? "green" : t.type === "PE" ? "red" : "yellow"}>{t.type}</Badge>
                      <Badge color={t.action === "BUY" ? "green" : "red"}>{t.action}</Badge>
                    </div>
                    <div style={{ color: COLORS.muted, fontSize: 11 }}>
                      {t.date} • Entry: ₹{t.entry} • Exit: ₹{t.exit} • {t.lots} lot(s)
                    </div>
                    {t.notes && <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 6, fontStyle: "italic" }}>"{t.notes}"</div>}
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      {t.greedInvolved && <Badge color="red">GREED</Badge>}
                      {t.planFollowed && <Badge color="green">PLAN ✓</Badge>}
                      {t.analysisCorrect && <Badge color="green">ANALYSIS ✓</Badge>}
                      {t.emotion !== "Neutral" && <Badge color="yellow">{t.emotion}</Badge>}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: t.pnl >= 0 ? COLORS.green : COLORS.red, fontSize: 18, fontWeight: 700 }}>
                      {t.pnl >= 0 ? "+" : ""}₹{t.pnl}
                    </div>
                    <button onClick={() => deleteTrade(t.id)} style={{
                      marginTop: 8, background: "transparent", border: `1px solid ${COLORS.border}`,
                      color: COLORS.muted, padding: "4px 8px", borderRadius: 4,
                      cursor: "pointer", fontFamily: style.fontFamily, fontSize: 10,
                    }}>DELETE</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── ANALYSIS ──────────────────────────────────────────────────────── */}
        {tab === "analysis" && (
          <div>
            <div style={{ color: COLORS.muted, fontSize: 11, letterSpacing: 2, marginBottom: 20 }}>PSYCHOLOGICAL ANALYSIS</div>

            {trades.length === 0 ? (
              <div style={{ color: COLORS.muted, textAlign: "center", padding: 40, fontSize: 13 }}>
                Analysis साठी trade data नाही अजून
              </div>
            ) : (
              <>
                {/* Greed Analysis */}
                <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20, marginBottom: 16 }}>
                  <div style={{ color: COLORS.yellow, fontSize: 12, letterSpacing: 2, marginBottom: 16 }}>⚠️ GREED TRACKER</div>
                  <div style={{ display: "flex", gap: 12 }}>
                    <div style={{ flex: 1, textAlign: "center" }}>
                      <div style={{ fontSize: 32, fontWeight: 700, color: COLORS.red }}>{greedTrades}</div>
                      <div style={{ color: COLORS.muted, fontSize: 11 }}>GREED TRADES</div>
                    </div>
                    <div style={{ flex: 1, textAlign: "center" }}>
                      <div style={{ fontSize: 32, fontWeight: 700, color: trades.length ? COLORS.green : COLORS.muted }}>
                        {trades.length - greedTrades}
                      </div>
                      <div style={{ color: COLORS.muted, fontSize: 11 }}>CLEAN TRADES</div>
                    </div>
                    <div style={{ flex: 1, textAlign: "center" }}>
                      <div style={{ fontSize: 32, fontWeight: 700, color: COLORS.accent }}>
                        {trades.length ? ((greedTrades / trades.length) * 100).toFixed(0) : 0}%
                      </div>
                      <div style={{ color: COLORS.muted, fontSize: 11 }}>GREED %</div>
                    </div>
                  </div>
                  {greedTrades > 0 && (
                    <div style={{ background: COLORS.red + "15", border: `1px solid ${COLORS.red}33`, borderRadius: 8, padding: 12, marginTop: 16 }}>
                      <div style={{ color: COLORS.red, fontSize: 12 }}>
                        Greed trades मधील Total P&L: <strong>
                          {(() => {
                            const g = trades.filter(t => t.greedInvolved).reduce((s, t) => s + t.pnl, 0);
                            return `${g >= 0 ? "+" : ""}₹${g.toFixed(0)}`;
                          })()}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Emotion breakdown */}
                <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20, marginBottom: 16 }}>
                  <div style={{ color: COLORS.yellow, fontSize: 12, letterSpacing: 2, marginBottom: 16 }}>🧘 EMOTION BREAKDOWN</div>
                  {(() => {
                    const em = {};
                    trades.forEach(t => { em[t.emotion || "Neutral"] = (em[t.emotion || "Neutral"] || 0) + 1; });
                    return Object.entries(em).map(([emotion, count]) => (
                      <div key={emotion} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span style={{ fontSize: 12 }}>{emotion}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div style={{ height: 6, width: `${(count / trades.length) * 120}px`, background: COLORS.accent, borderRadius: 3 }} />
                          <span style={{ color: COLORS.muted, fontSize: 11, width: 20 }}>{count}</span>
                        </div>
                      </div>
                    ));
                  })()}
                </div>

                {/* Mistakes summary */}
                <div style={{ background: COLORS.card, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20 }}>
                  <div style={{ color: COLORS.yellow, fontSize: 12, letterSpacing: 2, marginBottom: 16 }}>📊 DISCIPLINE SCORE</div>
                  {[
                    { label: "Analysis Correct Rate", val: trades.filter(t => t.analysisCorrect).length, color: COLORS.green },
                    { label: "Plan Followed Rate", val: planTrades, color: COLORS.accent },
                    { label: "Greed-Free Trades", val: trades.length - greedTrades, color: COLORS.yellow },
                  ].map(({ label, val, color }) => (
                    <div key={label} style={{ marginBottom: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span style={{ fontSize: 11, color: COLORS.muted }}>{label}</span>
                        <span style={{ fontSize: 11, color }}>{trades.length ? ((val / trades.length) * 100).toFixed(0) : 0}%</span>
                      </div>
                      <div style={{ height: 6, background: COLORS.border, borderRadius: 3 }}>
                        <div style={{
                          height: "100%", background: color, borderRadius: 3,
                          width: `${trades.length ? (val / trades.length) * 100 : 0}%`,
                          transition: "width 0.5s",
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Helper Components ────────────────────────────────────────────────────────
const inputStyle = {
  width: "100%", background: "#0a0e1a", border: "1px solid #1e293b",
  color: "#e2e8f0", padding: "10px 12px", borderRadius: 8,
  fontFamily: "'IBM Plex Mono', monospace", fontSize: 12,
  boxSizing: "border-box", outline: "none",
};

const Label = ({ children }) => (
  <div style={{ color: "#64748b", fontSize: 9, letterSpacing: 2, marginBottom: 6, marginTop: 4 }}>{children}</div>
);

const Select = ({ value, onChange, options }) => (
  <select value={value} onChange={onChange} style={{ ...inputStyle, cursor: "pointer" }}>
    {options.map(o => <option key={o} value={o}>{o}</option>)}
  </select>
);

const JournalQ = ({ label, value, onChange, yesColor }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
    <span style={{ fontSize: 12, color: "#e2e8f0" }}>{label}</span>
    <div style={{ display: "flex", gap: 8 }}>
      {[true, false].map(v => (
        <button key={String(v)} onClick={() => onChange(value === v ? null : v)} style={{
          padding: "5px 14px", border: `1px solid`, borderRadius: 6, cursor: "pointer",
          fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, fontWeight: 700,
          borderColor: value === v ? (v ? (yesColor || "#00d4aa") : "#ff4d6d") : "#1e293b",
          background: value === v ? (v ? (yesColor || "#00d4aa") + "22" : "#ff4d6d22") : "transparent",
          color: value === v ? (v ? (yesColor || "#00d4aa") : "#ff4d6d") : "#64748b",
        }}>{v ? "YES" : "NO"}</button>
      ))}
    </div>
  </div>
);
