import { useEffect, useState, useRef, useCallback } from "react";
import type { EventMessage } from "../layouts/AppLayout";

const API = "http://localhost:3000";

interface PackingTask {
  id: string;
  orderId: string;
  status: string;
  weight: number | null;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
  order: {
    orderNumber: string;
    customerName: string;
    lines: { quantity: number; product: { sku: string; name: string } }[];
  };
}

export function PackingStation({ events }: { events: EventMessage[] }) {
  const [orders, setOrders] = useState<any[]>([]);
  const [packingTask, setPackingTask] = useState<PackingTask | null>(null);
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const lastEventRef = useRef<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const [picked, packing] = await Promise.all([
        fetch(`${API}/api/orders?status=picked`).then((r) => r.json()),
        fetch(`${API}/api/orders?status=packing`).then((r) => r.json()),
      ]);
      setOrders([...(packing.data || []), ...(picked.data || [])]);
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (events.length === 0) return;
    const latest = events[0];
    const key = `${latest.type}-${latest.timestamp}`;
    if (key === lastEventRef.current) return;
    lastEventRef.current = key;

    if (
      latest.type?.startsWith("order:") ||
      latest.type?.startsWith("packing:") ||
      latest.type?.startsWith("fulfillment:")
    ) {
      fetchOrders();
      if (packingTask) refreshPackingTask(packingTask.orderId);
    }
  }, [events]);

  async function refreshPackingTask(orderId: string) {
    try {
      const res = await fetch(`${API}/api/fulfill/pack/order/${orderId}`);
      const json = await res.json();
      if (json.success) setPackingTask(json.data);
    } catch {}
  }

  async function startPacking(orderId: string) {
    setLoading(true);
    try {
      // Create packing task if needed
      const createRes = await fetch(`${API}/api/fulfill/pack/${orderId}`, {
        method: "POST",
      });
      const createJson = await createRes.json();
      if (createJson.success) {
        // Start it
        await fetch(`${API}/api/fulfill/pack/${createJson.data.id}/start`, {
          method: "POST",
        });
        await refreshPackingTask(orderId);
      }
    } finally {
      setLoading(false);
    }
  }

  async function completePacking() {
    if (!packingTask) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API}/api/fulfill/pack/${packingTask.id}/complete`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            weight: weight ? parseFloat(weight) : undefined,
            notes: notes || undefined,
          }),
        },
      );
      const json = await res.json();
      if (json.success) {
        setPackingTask(json.data);
        setWeight("");
        setNotes("");
        fetchOrders();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.split}>
        {/* Order Queue */}
        <div>
          <h2 style={styles.title}>📤 Packing Station</h2>
          <p style={styles.subtitle}>Select a picked order to pack</p>

          <div style={styles.orderList}>
            {orders.length === 0 ? (
              <div style={styles.empty}>No orders ready for packing</div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  onClick={() =>
                    order.status === "packing"
                      ? refreshPackingTask(order.id)
                      : startPacking(order.id)
                  }
                  style={{
                    ...styles.orderCard,
                    ...(packingTask?.orderId === order.id
                      ? styles.orderCardActive
                      : {}),
                    cursor: "pointer",
                  }}
                >
                  <div style={styles.orderCardTop}>
                    <span style={styles.orderNumber}>{order.orderNumber}</span>
                    <span
                      style={{
                        ...styles.badge,
                        background:
                          order.status === "packing"
                            ? "#8b5cf622"
                            : "#10b98122",
                        color:
                          order.status === "packing" ? "#8b5cf6" : "#10b981",
                      }}
                    >
                      {order.status}
                    </span>
                  </div>
                  <div style={styles.orderCardBottom}>
                    <span>{order.customerName}</span>
                    <span>{order.lines?.length ?? 0} items</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Packing Panel */}
        <div>
          {!packingTask ? (
            <div style={styles.emptyPanel}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📤</div>
              <p>Select an order to begin packing</p>
            </div>
          ) : (
            <div style={styles.packPanel}>
              <div style={styles.packHeader}>
                <h3 style={{ margin: 0 }}>{packingTask.order.orderNumber}</h3>
                <span style={styles.packStatus}>{packingTask.status}</span>
              </div>

              {/* Checklist */}
              <div style={styles.section}>
                <h4 style={styles.sectionTitle}>📋 Verify Items</h4>
                <div style={styles.itemList}>
                  {packingTask.order.lines.map((line, i) => (
                    <div key={i} style={styles.itemCard}>
                      <div>
                        <div style={styles.itemName}>{line.product.name}</div>
                        <div style={styles.itemSku}>{line.product.sku}</div>
                      </div>
                      <div style={styles.itemQty}>× {line.quantity}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Weight & Notes */}
              {packingTask.status !== "completed" && (
                <div style={styles.section}>
                  <h4 style={styles.sectionTitle}>📦 Package Details</h4>
                  <label style={styles.label}>Weight (lbs)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="Package weight"
                    style={styles.input}
                  />
                  <label style={styles.label}>Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Packing notes (optional)"
                    style={{
                      ...styles.input,
                      minHeight: 60,
                      resize: "vertical" as const,
                    }}
                  />

                  <button
                    onClick={completePacking}
                    disabled={loading}
                    style={styles.completeBtn}
                  >
                    {loading ? "Processing..." : "✅ Complete Packing"}
                  </button>
                </div>
              )}

              {packingTask.status === "completed" && (
                <div style={styles.completeBanner}>
                  ✅ Packed!{" "}
                  {packingTask.weight && `Weight: ${packingTask.weight} lbs`}
                  <br />
                  Ready for shipping label.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {},
  split: {
    display: "grid",
    gridTemplateColumns: "350px 1fr",
    gap: 20,
    alignItems: "start",
  },
  title: { fontSize: 20, fontWeight: 700, marginBottom: 4 },
  subtitle: { fontSize: 13, color: "#64748b", marginBottom: 16 },
  orderList: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    maxHeight: "70vh",
    overflowY: "auto",
  },
  orderCard: {
    background: "#1e293b",
    borderRadius: 6,
    padding: "12px 16px",
    border: "1px solid #334155",
  },
  orderCardActive: { borderColor: "#8b5cf6", boxShadow: "0 0 0 1px #8b5cf6" },
  orderCardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  orderNumber: { fontWeight: 600, fontSize: 14 },
  badge: {
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    textTransform: "capitalize" as const,
  },
  orderCardBottom: { display: "flex", gap: 16, fontSize: 12, color: "#94a3b8" },
  empty: { textAlign: "center", color: "#64748b", padding: 40 },
  emptyPanel: {
    textAlign: "center",
    color: "#64748b",
    padding: 60,
    background: "#1e293b",
    borderRadius: 8,
    border: "1px solid #334155",
  },
  packPanel: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
  },
  packHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  packStatus: {
    fontSize: 12,
    color: "#8b5cf6",
    textTransform: "capitalize" as const,
  },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 14, fontWeight: 600, marginBottom: 10 },
  itemList: { display: "flex", flexDirection: "column", gap: 6 },
  itemCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#0f172a",
    borderRadius: 6,
    padding: "10px 14px",
    border: "1px solid #334155",
  },
  itemName: { fontSize: 14, fontWeight: 500 },
  itemSku: { fontSize: 12, color: "#94a3b8" },
  itemQty: { fontSize: 16, fontWeight: 700, color: "#e2e8f0" },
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
  completeBtn: {
    marginTop: 16,
    width: "100%",
    padding: "12px 24px",
    borderRadius: 6,
    border: "none",
    background: "#8b5cf6",
    color: "#fff",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  completeBanner: {
    marginTop: 16,
    padding: 16,
    background: "#10b98122",
    border: "1px solid #10b981",
    borderRadius: 6,
    textAlign: "center",
    color: "#10b981",
    fontWeight: 600,
    lineHeight: 1.6,
  },
};
