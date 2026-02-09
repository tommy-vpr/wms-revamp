import { useEffect, useState } from "react";

const API = "http://localhost:3000";

interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
  quantity: number;
  location: string;
}

interface LineItem {
  productId: string;
  quantity: number;
}

export function CreateOrder({ onCreated }: { onCreated: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [priority, setPriority] = useState("normal");
  const [lines, setLines] = useState<LineItem[]>([]);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">(
    "idle",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API}/api/fulfill/products`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setProducts(json.data);
      });
  }, []);

  function addLine() {
    if (products.length === 0) return;
    setLines((prev) => [...prev, { productId: products[0].id, quantity: 1 }]);
  }

  function updateLine(
    index: number,
    field: keyof LineItem,
    value: string | number,
  ) {
    setLines((prev) =>
      prev.map((l, i) => (i === index ? { ...l, [field]: value } : l)),
    );
  }

  function removeLine(index: number) {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }

  function getProduct(id: string) {
    return products.find((p) => p.id === id);
  }

  const total = lines.reduce((sum, l) => {
    const p = getProduct(l.productId);
    return sum + (p ? p.price * l.quantity : 0);
  }, 0);

  async function handleSubmit() {
    if (!customerName.trim()) {
      setError("Customer name is required");
      return;
    }
    if (lines.length === 0) {
      setError("Add at least one item");
      return;
    }

    setError("");
    setStatus("sending");

    try {
      const res = await fetch(`${API}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerName, priority, lines }),
      });
      const json = await res.json();

      if (!json.success) {
        setError(json.error || "Failed to create order");
        setStatus("error");
        return;
      }

      setStatus("done");
      setCustomerName("");
      setLines([]);
      setTimeout(() => onCreated(), 1000);
    } catch {
      setError("Network error");
      setStatus("error");
    }
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>➕ Create Order</h2>

      {/* Customer Info */}
      <div style={styles.section}>
        <label style={styles.label}>Customer Name</label>
        <input
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Customer name"
          style={styles.input}
        />

        <label style={styles.label}>Priority</label>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          style={styles.input}
        >
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {/* Line Items */}
      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <h3 style={styles.sectionTitle}>📋 Line Items</h3>
          <button onClick={addLine} style={styles.addBtn}>
            + Add Item
          </button>
        </div>

        {lines.length === 0 ? (
          <p style={styles.empty}>No items yet. Click "Add Item" to start.</p>
        ) : (
          <div style={styles.lineList}>
            {lines.map((line, i) => {
              const product = getProduct(line.productId);
              return (
                <div key={i} style={styles.lineRow}>
                  <select
                    value={line.productId}
                    onChange={(e) => updateLine(i, "productId", e.target.value)}
                    style={{ ...styles.input, flex: 2 }}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} (${p.price.toFixed(2)}) [{p.quantity}{" "}
                        in stock]
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min={1}
                    max={product?.quantity ?? 99}
                    value={line.quantity}
                    onChange={(e) =>
                      updateLine(i, "quantity", parseInt(e.target.value) || 1)
                    }
                    style={{ ...styles.input, width: 70, textAlign: "center" }}
                  />

                  <span style={styles.linePrice}>
                    $
                    {product ? (product.price * line.quantity).toFixed(2) : "—"}
                  </span>

                  <button
                    onClick={() => removeLine(i)}
                    style={styles.removeBtn}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Total & Submit */}
      <div style={styles.footer}>
        <div style={styles.total}>Total: ${total.toFixed(2)}</div>
        {error && <div style={styles.error}>{error}</div>}
        <button
          onClick={handleSubmit}
          disabled={status === "sending"}
          style={{
            ...styles.submitBtn,
            ...(status === "sending" ? styles.submitDisabled : {}),
          }}
        >
          {status === "idle" && "Create Order"}
          {status === "sending" && "Creating..."}
          {status === "done" && "✅ Created!"}
          {status === "error" && "Retry"}
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { margin: "0 auto" },
  title: { fontSize: 20, fontWeight: 700, marginBottom: 20 },
  section: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    marginBottom: 16,
    border: "1px solid #334155",
  },
  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 15, fontWeight: 600, margin: 0 },
  label: {
    display: "block",
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 4,
    marginTop: 12,
    textTransform: "uppercase" as const,
  },
  input: {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 4,
    border: "1px solid #334155",
    background: "#0f172a",
    color: "#e2e8f0",
    fontSize: 14,
    boxSizing: "border-box" as const,
  },
  addBtn: {
    padding: "6px 14px",
    borderRadius: 6,
    border: "none",
    background: "#3b82f6",
    color: "#fff",
    fontSize: 13,
    cursor: "pointer",
    fontWeight: 600,
  },
  lineList: { display: "flex", flexDirection: "column", gap: 8 },
  lineRow: { display: "flex", gap: 8, alignItems: "center" },
  linePrice: {
    minWidth: 70,
    textAlign: "right" as const,
    fontSize: 14,
    fontWeight: 600,
    color: "#10b981",
  },
  removeBtn: {
    padding: "6px 10px",
    borderRadius: 4,
    border: "none",
    background: "#ef444433",
    color: "#ef4444",
    cursor: "pointer",
    fontSize: 14,
  },
  empty: { color: "#64748b", textAlign: "center", padding: 20, fontSize: 13 },
  footer: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
  },
  total: { fontSize: 18, fontWeight: 700, color: "#10b981" },
  error: { color: "#ef4444", fontSize: 13 },
  submitBtn: {
    padding: "10px 24px",
    borderRadius: 6,
    border: "none",
    background: "#10b981",
    color: "#fff",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },
  submitDisabled: { background: "#475569", cursor: "not-allowed" },
};
