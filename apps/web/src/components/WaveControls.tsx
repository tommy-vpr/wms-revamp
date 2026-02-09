import { useState } from "react";

const API = "http://localhost:3000";

export function WaveControls() {
  const [count, setCount] = useState(3);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );

  async function triggerWave() {
    setStatus("sending");
    try {
      await fetch(`${API}/api/wave/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      setStatus("done");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 3000);
    }
  }

  return (
    <div style={styles.container}>
      <label style={styles.label}>Orders:</label>
      <input
        type="number"
        min={1}
        max={50}
        value={count}
        onChange={(e) => setCount(Number(e.target.value))}
        style={styles.input}
      />
      <button
        onClick={triggerWave}
        disabled={status === "sending"}
        style={{
          ...styles.button,
          ...(status === "sending" ? styles.buttonDisabled : {}),
        }}
      >
        {status === "idle" && "🌊 Start Wave"}
        {status === "sending" && "⏳ Sending..."}
        {status === "done" && "✅ Sent!"}
        {status === "error" && "❌ Failed"}
      </button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  label: {
    fontSize: 13,
    color: "#94a3b8",
  },
  input: {
    width: 56,
    padding: "6px 8px",
    borderRadius: 4,
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#e2e8f0",
    fontSize: 14,
    textAlign: "center" as const,
  },
  button: {
    padding: "6px 16px",
    borderRadius: 6,
    border: "none",
    background: "#3b82f6",
    color: "#fff",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  buttonDisabled: {
    background: "#475569",
    cursor: "not-allowed",
  },
};
