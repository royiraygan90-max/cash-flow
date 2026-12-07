"use client";

import { useState, useEffect, useCallback } from "react";
import { CATEGORY_COLORS, DEFAULT_CATEGORY_COLOR } from "@/lib/categoryColors";
import Icon from "@/app/components/Icon";
import ModalPortal from "@/app/components/ModalPortal";
import { getSubValidityStatus, isSubscriptionInRange, monthlyAmount } from "@/lib/subscriptionRange";
import { HEBREW_MONTHS_FULL } from "@/lib/hebrewDates";

interface Subscription {
  id: string;
  name: string;
  amount: number;
  dayOfMonth: number;
  category: string;
  isActive: boolean;
  startMonth: string | null;
  endMonth: string | null;
  intervalMonths: number;
  /** "home-hub" for a subscription synced from the household app; null when entered here */
  source: string | null;
  /** A variable bill: the amount is a forecast */
  isEstimate: boolean;
}

interface FormData {
  name: string;
  amount: string;
  dayOfMonth: string;
  category: string;
  hasValidity: boolean;
  endMode: "date" | "installments";
  startMonth: string;   // "YYYY-MM"
  endMonth: string;     // "YYYY-MM", used when endMode === "date"
  installments: string; // used when endMode === "installments"
}

const DEFAULT_FORM: FormData = {
  name: "",
  amount: "",
  dayOfMonth: "",
  category: "מנוי",
  hasValidity: false,
  endMode: "date",
  startMonth: new Date().toISOString().slice(0, 7),
  endMonth: "",
  installments: "",
};

function shortMonthLabel(iso: string): string {
  const d = new Date(iso);
  return `${HEBREW_MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
}

function addMonthsToYYYYMM(yyyymm: string, monthsToAdd: number): string {
  const [y, m] = yyyymm.split("-").map(Number);
  const totalIdx = y * 12 + (m - 1) + monthsToAdd;
  const newY = Math.floor(totalIdx / 12);
  const newM = (totalIdx % 12) + 1;
  return `${newY}-${String(newM).padStart(2, "0")}`;
}

function SubscriptionRow({
  sub, onEdit, onDelete, onToggle,
}: {
  sub: Subscription;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const c = CATEGORY_COLORS[sub.category] ?? DEFAULT_CATEGORY_COLOR;
  const status = getSubValidityStatus(sub, new Date());
  const isEnded = status.kind === "ended";
  // Managed in home-hub: changing it here would just be overwritten by the next sync
  const synced = sub.source !== null;

  return (
    <div
      className="group"
      style={{
        display: "flex",
        alignItems: "center",
        borderBottom: "1px solid #161b22",
        padding: "12px 16px",
        direction: "rtl",
        gap: 10,
        opacity: !sub.isActive || isEnded ? 0.45 : 1,
        transition: "background 0.1s, opacity 0.15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#20272f")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {/* Icon chip */}
      <div
        style={{
          width: 38, height: 38, borderRadius: 12,
          background: c.bg, color: c.color,
          display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon name={c.icon} size={20} />
      </div>

      {/* Name + day */}
      <div style={{ flex: 1, overflow: "hidden" }}>
        <p style={{ fontSize: 14, fontWeight: 500, color: "#f2f5f8", fontFamily: "Rubik, sans-serif", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {sub.name}
        </p>
        <p style={{ fontSize: 11, color: "#6b7785", fontFamily: "Rubik, sans-serif", marginTop: 2 }}>
          {`כל ה-${sub.dayOfMonth} לחודש`}
          {sub.intervalMonths > 1 && ` · כל ${sub.intervalMonths} חודשים`}
          {sub.isEstimate && " · משוער"}
          {status.kind === "active-limited" && ` · תשלום ${status.current}/${status.total}`}
          {status.kind === "upcoming" && sub.startMonth && ` · מתחיל ב-${shortMonthLabel(sub.startMonth)}`}
          {status.kind === "ended" && sub.endMonth && ` · הסתיים ב-${shortMonthLabel(sub.endMonth)}`}
        </p>
      </div>

      {/* Amount */}
      <span
        dir="ltr"
        style={{ fontSize: 14, fontWeight: 600, color: "#ff8f8f", fontFamily: "Rubik, sans-serif", flexShrink: 0 }}
      >
        {sub.isEstimate ? "~" : ""}−₪{sub.amount.toLocaleString("he-IL")}
      </span>

      {/* Toggle */}
      {isEnded ? (
        <span
          style={{
            background: "#161b22",
            border: "1px solid #20272f",
            color: "#5c6776",
            borderRadius: 99,
            padding: "4px 10px",
            fontSize: 11,
            fontFamily: "Rubik, sans-serif",
            flexShrink: 0,
          }}
        >
          הסתיים
        </span>
      ) : synced ? (
        <span
          title="מנוי משותף מהבית — מוצג כאן בחלק שלך (חצי)"
          style={{
            background: "rgba(129,140,248,.12)",
            border: "1px solid rgba(129,140,248,.3)",
            color: "#818cf8",
            borderRadius: 99,
            padding: "4px 10px",
            fontSize: 11,
            fontFamily: "Rubik, sans-serif",
            flexShrink: 0,
          }}
        >
          מהבית
        </span>
      ) : (
        <button
          onClick={onToggle}
          style={{
            background: sub.isActive ? "rgba(52,224,161,.12)" : "#161b22",
            border: `1px solid ${sub.isActive ? "#1c3329" : "#20272f"}`,
            color: sub.isActive ? "#34e0a1" : "#5c6776",
            borderRadius: 99,
            padding: "4px 10px",
            fontSize: 11,
            fontFamily: "Rubik, sans-serif",
            cursor: "pointer",
            flexShrink: 0,
            transition: "all 0.15s",
          }}
        >
          {sub.isActive ? "פעיל" : "כבוי"}
        </button>
      )}

      {/* Edit */}
      {!synced && <button
        onClick={onEdit}
        className="opacity-100 md:opacity-0 md:group-hover:opacity-100"
        style={{ background: "none", border: "none", cursor: "pointer", color: "#5c6776", padding: 4, display: "flex", alignItems: "center", transition: "color 0.1s" }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "#34e0a1")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "#5c6776")}
      >
        <Icon name="edit" size={16} />
      </button>}

      {/* Delete */}
      {synced ? null : confirm ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
          <button onClick={onDelete} style={{ background: "none", border: "none", cursor: "pointer", color: "#ff6b6b", fontSize: 12, fontFamily: "Rubik, sans-serif", padding: 0 }}>כן</button>
          <button onClick={() => setConfirm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "#5c6776", fontSize: 12, padding: 0 }}>לא</button>
        </div>
      ) : (
        <button
          onClick={() => setConfirm(true)}
          className="opacity-100 md:opacity-0 md:group-hover:opacity-100"
          style={{ background: "none", border: "none", cursor: "pointer", color: "#5c6776", padding: 4, display: "flex", alignItems: "center", transition: "color 0.1s", flexShrink: 0 }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#ff6b6b")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#5c6776")}
        >
          <Icon name="delete" size={16} />
        </button>
      )}
    </div>
  );
}

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [modal, setModal] = useState<{ open: boolean; editing: Subscription | null }>({ open: false, editing: null });
  const [form, setForm] = useState<FormData>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [showEnded, setShowEnded] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/subscriptions");
    setSubscriptions(await res.json());
  }, []);

  useEffect(() => { load(); }, [load]);

  const closeModal = useCallback(() => setModal({ open: false, editing: null }), []);

  useEffect(() => {
    if (!modal.open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeModal(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal.open, closeModal]);

  function openAdd() { setForm(DEFAULT_FORM); setModal({ open: true, editing: null }); }
  function openEdit(sub: Subscription) {
    const hasValidity = !!(sub.startMonth && sub.endMonth);
    setForm({
      name: sub.name,
      amount: String(sub.amount),
      dayOfMonth: String(sub.dayOfMonth),
      category: sub.category,
      hasValidity,
      endMode: "date",
      startMonth: hasValidity && sub.startMonth ? sub.startMonth.slice(0, 7) : new Date().toISOString().slice(0, 7),
      endMonth: hasValidity && sub.endMonth ? sub.endMonth.slice(0, 7) : "",
      installments: "",
    });
    setModal({ open: true, editing: sub });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      let finalAmount = parseFloat(form.amount);
      let finalStartMonth: string | null = null;
      let finalEndMonth: string | null = null;

      if (form.hasValidity) {
        finalStartMonth = `${form.startMonth}-01`;
        if (form.endMode === "date") {
          finalEndMonth = `${form.endMonth}-01`;
        } else {
          const installments = parseInt(form.installments, 10);
          finalAmount = Math.round((parseFloat(form.amount) / installments) * 100) / 100;
          finalEndMonth = `${addMonthsToYYYYMM(form.startMonth, installments - 1)}-01`;
        }
      }

      if (modal.editing) {
        await fetch(`/api/subscriptions/${modal.editing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name, amount: finalAmount, dayOfMonth: parseInt(form.dayOfMonth, 10), category: form.category, startMonth: finalStartMonth, endMonth: finalEndMonth }),
        });
      } else {
        await fetch("/api/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name, amount: finalAmount, dayOfMonth: parseInt(form.dayOfMonth, 10), category: form.category, startMonth: finalStartMonth, endMonth: finalEndMonth }),
        });
      }
      closeModal(); load();
    } finally { setSaving(false); }
  }

  async function handleToggle(sub: Subscription) {
    await fetch(`/api/subscriptions/${sub.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !sub.isActive }) });
    load();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/subscriptions/${id}`, { method: "DELETE" });
    load();
  }

  // Subscriptions whose payments are over no longer count toward totals and
  // are tucked away in their own section instead of the main list.
  const now = new Date();
  const currentSubs = subscriptions.filter((s) => getSubValidityStatus(s, now).kind !== "ended");
  const endedSubs   = subscriptions.filter((s) => getSubValidityStatus(s, now).kind === "ended");
  // The fixed monthly cost: every active subscription's monthly average (a charge every two
  // months counts half), the household's ones at the user's own share.
  const counted = currentSubs.filter((s) => s.isActive && isSubscriptionInRange(s, now.getFullYear(), now.getMonth()));
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const activeTotal = round2(counted.reduce((sum, s) => sum + monthlyAmount(s), 0));
  const homeTotal = round2(counted.filter((s) => s.source !== null).reduce((sum, s) => sum + monthlyAmount(s), 0));
  const yearlyTotal = round2(activeTotal * 12);

  const pillRow: React.CSSProperties = {
    background: "#11151b",
    border: "1px solid #1b212a",
    borderRadius: 14,
    padding: "14px 16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  };

  const modalStyle: React.CSSProperties = isMobile
    ? { position: "fixed", bottom: 0, left: 0, right: 0, background: "#0d1014", borderRadius: "28px 28px 0 0", boxShadow: "0 -8px 40px rgba(0,0,0,0.6)", padding: "24px 20px calc(24px + env(safe-area-inset-bottom))", maxHeight: "92vh", overflowY: "auto" }
    : { background: "#0d1014", border: "1px solid #20272f", borderRadius: 28, boxShadow: "0 20px 60px rgba(0,0,0,0.6)", padding: "32px", width: "100%", maxWidth: 460 };

  return (
    <main
      style={{
        background: "var(--bg-primary)",
        minHeight: "100vh",
        padding: "0 18px 80px",
        maxWidth: 640,
        margin: "0 auto",
        direction: "rtl",
      }}
    >
      {/* Page header */}
      <div style={{ marginTop: 20, marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, color: "#f2f5f8", fontFamily: "Rubik, sans-serif" }}>
          מנויים
        </h1>
      </div>

      {/* Hero card */}
      <div
        style={{
          background: "linear-gradient(155deg, #171d26, #10151c)",
          border: "1px solid #20272f",
          borderRadius: 28,
          padding: 24,
          textAlign: "center",
          marginBottom: 12,
        }}
      >
        <p style={{ fontSize: 12, color: "#7c8896", marginBottom: 8, fontFamily: "Rubik, sans-serif" }}>
          סה״כ הוצאות קבועות
        </p>
        <p
          dir="ltr"
          style={{ fontSize: 46, fontWeight: 600, color: "#818cf8", lineHeight: 1, fontFamily: "Rubik, sans-serif", display: "inline-block" }}
        >
          ₪{activeTotal.toLocaleString("he-IL")}
        </p>
        <p style={{ fontSize: 12, color: "#6b7785", marginTop: 6, fontFamily: "Rubik, sans-serif" }}>
          לחודש · <span dir="ltr">₪{yearlyTotal.toLocaleString("he-IL")}</span> לשנה
        </p>
        {homeTotal > 0 && (
          <p style={{ fontSize: 12, color: "#6b7785", marginTop: 4, fontFamily: "Rubik, sans-serif" }}>
            מזה <span dir="ltr">₪{homeTotal.toLocaleString("he-IL")}</span> מהבית (החלק שלך)
          </p>
        )}
      </div>

      {/* List card */}
      <div
        style={{
          background: "#1b2230",
          border: "1px solid #20272f",
          borderRadius: 20,
          overflow: "hidden",
          marginBottom: 12,
        }}
      >
        {/* List header */}
        <div
          style={{
            padding: "16px 16px",
            borderBottom: "1px solid #161b22",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            direction: "rtl",
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: "#f2f5f8", fontFamily: "Rubik, sans-serif" }}>
            מנויים ({currentSubs.length})
          </span>
          <button
            onClick={openAdd}
            style={{
              background: "#34e0a1",
              color: "#06231a",
              border: "none",
              borderRadius: 10,
              padding: "7px 14px",
              fontSize: 13,
              fontFamily: "Rubik, sans-serif",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            + הוסף מנוי
          </button>
        </div>

        {subscriptions.length === 0 ? (
          <div style={{ padding: 48, textAlign: "center", color: "#6b7785", fontSize: 14, fontFamily: "Rubik, sans-serif" }}>
            אין מנויים עדיין
          </div>
        ) : (
          currentSubs.map((sub) => (
            <SubscriptionRow
              key={sub.id}
              sub={sub}
              onEdit={() => openEdit(sub)}
              onDelete={() => handleDelete(sub.id)}
              onToggle={() => handleToggle(sub)}
            />
          ))
        )}
      </div>

      {/* Ended subscriptions (collapsed) */}
      {endedSubs.length > 0 && (
        <div
          style={{
            background: "#1b2230",
            border: "1px solid #20272f",
            borderRadius: 20,
            overflow: "hidden",
            marginBottom: 12,
          }}
        >
          <button
            onClick={() => setShowEnded((v) => !v)}
            style={{
              width: "100%",
              padding: "14px 16px",
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              direction: "rtl",
              color: "#7c8896",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "Rubik, sans-serif",
            }}
          >
            <span>{`הסתיימו (${endedSubs.length})`}</span>
            <span>{showEnded ? "▲" : "▼"}</span>
          </button>
          {showEnded &&
            endedSubs.map((sub) => (
              <SubscriptionRow
                key={sub.id}
                sub={sub}
                onEdit={() => openEdit(sub)}
                onDelete={() => handleDelete(sub.id)}
                onToggle={() => handleToggle(sub)}
              />
            ))}
        </div>
      )}

      {/* Add / Edit modal */}
      {modal.open && (
        <ModalPortal>
          <div
            style={{
              position: "fixed", inset: 0,
              background: "rgba(0,0,0,0.6)",
              display: "flex",
              alignItems: isMobile ? "flex-end" : "center",
              justifyContent: "center",
              zIndex: 50,
              padding: isMobile ? 0 : 16,
              direction: "rtl",
            }}
            onClick={(e) => e.target === e.currentTarget && closeModal()}
          >
            <div style={modalStyle}>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
                <button
                  onClick={closeModal}
                  style={{ width: 34, height: 34, borderRadius: "50%", background: "#161b22", border: "none", color: "#9aa6b4", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="close" size={18} />
                </button>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: "#f2f5f8", fontFamily: "Rubik, sans-serif" }}>
                  {modal.editing ? "עריכת מנוי" : "מנוי חדש"}
                </h2>
                <div style={{ width: 34 }} />
              </div>

              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {/* Name */}
                <div style={pillRow}>
                  <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>שם</span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    required
                    placeholder="Netflix, גים..."
                    style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", textAlign: "left", flex: 1, direction: "ltr", minWidth: 0 }}
                  />
                </div>

                {/* Amount */}
                <div style={pillRow}>
                  <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>
                    {form.hasValidity && form.endMode === "installments" ? "סכום כולל ₪" : "סכום ₪"}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                    required placeholder="0"
                    style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", textAlign: "left", flex: 1, direction: "ltr", minWidth: 0 }}
                  />
                </div>

                {/* Day of month */}
                <div style={pillRow}>
                  <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>יום בחודש</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={form.dayOfMonth}
                    onChange={(e) => setForm((f) => ({ ...f, dayOfMonth: e.target.value }))}
                    required placeholder="1"
                    style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", textAlign: "left", flex: 1, direction: "ltr", minWidth: 0 }}
                  />
                </div>

                {/* Category */}
                <div style={pillRow}>
                  <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>קטגוריה</span>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="מנוי"
                    style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", textAlign: "left", flex: 1, direction: "ltr", minWidth: 0 }}
                  />
                </div>

                {/* Validity toggle */}
                <label style={{ ...pillRow, cursor: "pointer" }}>
                  <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>מנוי עם תוקף</span>
                  <input
                    type="checkbox"
                    checked={form.hasValidity}
                    onChange={(e) => setForm((f) => ({ ...f, hasValidity: e.target.checked }))}
                    style={{ width: 20, height: 20, accentColor: "#34e0a1" }}
                  />
                </label>

                {form.hasValidity && (
                  <>
                    {/* Start month */}
                    <div style={pillRow}>
                      <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>מתחיל ב</span>
                      <input
                        type="month"
                        value={form.startMonth}
                        onChange={(e) => setForm((f) => ({ ...f, startMonth: e.target.value }))}
                        style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", flex: 1, direction: "ltr", colorScheme: "dark", minWidth: 0 }}
                      />
                    </div>

                    {/* End mode segmented control */}
                    <div style={{ display: "flex", gap: 8 }}>
                      {(["date", "installments"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, endMode: mode }))}
                          style={{
                            flex: 1,
                            padding: "10px 0",
                            borderRadius: 12,
                            border: `1px solid ${form.endMode === mode ? "#34e0a1" : "#20272f"}`,
                            background: form.endMode === mode ? "rgba(52,224,161,.12)" : "#11151b",
                            color: form.endMode === mode ? "#34e0a1" : "#7c8896",
                            fontSize: 13,
                            fontFamily: "Rubik, sans-serif",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {mode === "date" ? "תאריך סיום" : "מספר תשלומים"}
                        </button>
                      ))}
                    </div>

                    {form.endMode === "date" ? (
                      <div style={pillRow}>
                        <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>מסתיים ב</span>
                        <input
                          type="month"
                          value={form.endMonth}
                          onChange={(e) => setForm((f) => ({ ...f, endMonth: e.target.value }))}
                          required={form.hasValidity && form.endMode === "date"}
                          style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", flex: 1, direction: "ltr", colorScheme: "dark", minWidth: 0 }}
                        />
                      </div>
                    ) : (
                      <>
                        <div style={pillRow}>
                          <span style={{ fontSize: 13, color: "#7c8896", fontFamily: "Rubik, sans-serif", whiteSpace: "nowrap", flexShrink: 0 }}>מספר תשלומים</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={form.installments}
                            onChange={(e) => setForm((f) => ({ ...f, installments: e.target.value }))}
                            required={form.hasValidity && form.endMode === "installments"}
                            placeholder="10"
                            style={{ background: "transparent", border: "none", outline: "none", color: "#f2f5f8", fontSize: 16, fontFamily: "Rubik, sans-serif", textAlign: "left", flex: 1, direction: "ltr", minWidth: 0 }}
                          />
                        </div>
                        {parseFloat(form.amount) > 0 && parseInt(form.installments, 10) > 0 && (
                          <p style={{ fontSize: 12, color: "#6b7785", fontFamily: "Rubik, sans-serif", textAlign: "center", margin: "-4px 0 0" }}>
                            {`= ₪${(Math.round((parseFloat(form.amount) / parseInt(form.installments, 10)) * 100) / 100).toLocaleString("he-IL")} לחודש`}
                          </p>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Save */}
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    width: "100%", padding: 16,
                    background: "#34e0a1", color: "#06231a",
                    border: "none", borderRadius: 16,
                    cursor: saving ? "not-allowed" : "pointer",
                    fontWeight: 600, fontSize: 16, fontFamily: "Rubik, sans-serif",
                    opacity: saving ? 0.7 : 1, marginTop: 4,
                    transition: "opacity 0.15s",
                  }}
                >
                  {saving ? "שומר..." : modal.editing ? "שמירת שינויים" : "הוסף מנוי"}
                </button>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </main>
  );
}
