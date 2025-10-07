import React, { useRef, useState, useEffect } from "react";

function Message({ role, content }) {
  return (
    <div style={{ display: "flex", justifyContent: role === "user" ? "flex-end" : "flex-start", marginBottom: 8 }}>
      <div style={{ width: "100%", maxWidth: 720, padding: "10px 12px", borderRadius: 10, background: role === "user" ? "#1f2937" : "#151b2d", color: "#e8ecf1", boxShadow: "0 1px 0 rgba(255,255,255,0.04) inset", wordBreak: "break-word" }}>
        {content}
      </div>
    </div>
  );
}

const starter = [{ role: "assistant", content: "Hi! I'm your farm assistant. Ask me anything about crops." }];

export default function App() {
  const [messages, setMessages] = useState(starter);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);

  function offlineReply(prompt) {
    const lower = String(prompt || "").toLowerCase();
    if (lower.includes("water") || lower.includes("irrigation")) {
      return "Aim for consistent moisture; early mornings are best for watering.";
    }
    if (lower.includes("soil")) {
      return "Use well-draining loam enriched with 3–5% organic matter.";
    }
    if (lower.includes("fertilizer")) {
      return "Apply balanced NPK (e.g., 10-10-10) according to crop stage and soil test.";
    }
    if (lower.includes("pest") || lower.includes("disease")) {
      return "Monitor weekly; use integrated pest management and rotate actives.";
    }
    if (lower.includes("tomato")) {
      return "Tomatoes prefer 18–27°C, full sun, deep but infrequent watering, and staking.";
    }
    return "I'm offline right now. Ask about watering, soil, fertilizer, pests, or tomatoes.";
  }

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading]);

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const apiBase = (import.meta.env.VITE_API_BASE || "http://localhost:3000").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(m => ({ role: m.role, content: m.content })) })
      });
      // Parse response body as JSON if possible; otherwise as text
      let data; let rawText = "";
      try { data = await res.json(); } catch { try { rawText = await res.text(); } catch { rawText = ""; } }
      if (!res.ok) {
        const errorMessage =
          (data && (data.error?.message || data.error)) || rawText || `Request failed (${res.status})`;
        throw new Error(errorMessage);
      }
      const assistant = data?.content || (Array.isArray(data) ? data.join("\n") : String(data));
      setMessages([...next, { role: "assistant", content: assistant }]);
    } catch (err) {
      const message = err?.message || "Sorry, there was an error contacting the AI.";
      const fallback = offlineReply(text);
      setMessages([...next, { role: "assistant", content: `${message}\n\nFallback: ${fallback}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ height: "100%", display: "grid", gridTemplateRows: "1fr auto" }}>
      <div ref={listRef} style={{ overflowY: "auto", padding: 16 }}>
        {messages.map((m, i) => (<Message key={i} role={m.role} content={m.content} />))}
        {loading && <Message role="assistant" content="Thinking…" />}
      </div>
      <form onSubmit={handleSend} style={{ display: "flex", gap: 8, padding: 16, background: "#0b1020", borderTop: "1px solid rgba(255,255,255,0.06)", position: "sticky", bottom: 0 }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask about crops…" style={{ flex: 1, padding: "12px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.12)", background: "#0e1528", color: "#e8ecf1" }} />
        <button type="submit" disabled={loading} style={{ padding: "12px 16px", borderRadius: 10, background: "#6ee7b7", color: "#0b1020", border: "none", fontWeight: 600, minWidth: 88 }}>
          {loading ? "Sending…" : "Send"}
        </button>
      </form>
    </div>
  );
}
