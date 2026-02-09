import { useEffect, useState, useRef, useCallback } from "react";
import type { EventMessage } from "../layouts/AppLayout";

const API = "http://localhost:3000";

interface PickItem {
  id: string;
  quantity: number;
  picked: boolean;
  pickedAt: string | null;
  product: { sku: string; name: string; location: string; imageUrl?: string };
}

interface PickList {
  id: string;
  orderId: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  items: PickItem[];
  order: { orderNumber: string; customerName: string };
}

export function PickingStation({ events }: { events: EventMessage[] }) {
  const [orders, setOrders] = useState<any[]>([]);
  const [pickList, setPickList] = useState<PickList | null>(null);
  const lastEventRef = useRef<string | null>(null);

  // Fetch orders ready for picking (status: pending or picking)
  const fetchOrders = useCallback(async () => {
    try {
      const [pending, picking] = await Promise.all([
        fetch(`${API}/api/orders?status=pending`).then((r) => r.json()),
        fetch(`${API}/api/orders?status=picking`).then((r) => r.json()),
      ]);
      setOrders([...(picking.data || []), ...(pending.data || [])]);
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // SSE-driven refresh
  useEffect(() => {
    if (events.length === 0) return;
    const latest = events[0];
    const key = `${latest.type}-${latest.timestamp}`;
    if (key === lastEventRef.current) return;
    lastEventRef.current = key;

    if (
      latest.type?.startsWith("order:") ||
      latest.type?.startsWith("picklist:") ||
      latest.type?.startsWith("wave:")
    ) {
      fetchOrders();
      if (pickList) refreshPickList(pickList.orderId);
    }
  }, [events]);

  async function refreshPickList(orderId: string) {
    try {
      const res = await fetch(`${API}/api/fulfill/pick/order/${orderId}`);
      const json = await res.json();
      if (json.success) setPickList(json.data);
    } catch {}
  }

  async function generatePickList(orderId: string) {
    try {
      const res = await fetch(`${API}/api/fulfill/pick/${orderId}`, {
        method: "POST",
      });
      const json = await res.json();
      if (json.success) {
        setPickList(json.data);
        await fetch(`${API}/api/fulfill/pick/${json.data.id}/start`, {
          method: "POST",
        });
        await refreshPickList(orderId);
      }
    } catch (err) {
      console.error("Failed to generate pick list:", err);
    }
  }

  async function pickItem(pickItemId: string) {
    const res = await fetch(`${API}/api/fulfill/pick/item/${pickItemId}`, {
      method: "POST",
    });
    const json = await res.json();
    if (json.success && pickList) {
      await refreshPickList(pickList.orderId);
      if (json.data.allPicked) {
        fetchOrders();
      }
    }
  }

  const pickedCount = pickList?.items.filter((i) => i.picked).length ?? 0;
  const totalCount = pickList?.items.length ?? 0;
  const progress =
    totalCount > 0 ? Math.round((pickedCount / totalCount) * 100) : 0;

  return (
    <div style={styles.container}>
      <div style={styles.split}>
        {/* Order Queue */}
        <div>
          <h2 style={styles.title}>🧺 Picking Station</h2>
          <p style={styles.subtitle}>Select an order to start picking</p>

          <div style={styles.orderList}>
            {orders.length === 0 ? (
              <div style={styles.empty}>No orders ready for picking</div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  onClick={() =>
                    order.status === "picking"
                      ? refreshPickList(order.id)
                      : generatePickList(order.id)
                  }
                  style={{
                    ...styles.orderCard,
                    ...(pickList?.orderId === order.id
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
                          order.status === "picking"
                            ? "#f59e0b22"
                            : "#94a3b822",
                        color:
                          order.status === "picking" ? "#f59e0b" : "#94a3b8",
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

        {/* Active Pick List */}
        <div>
          {!pickList ? (
            <div style={styles.emptyPanel}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🧺</div>
              <p>Select an order to begin picking</p>
            </div>
          ) : (
            <div style={styles.pickPanel}>
              <div style={styles.pickHeader}>
                <h3 style={{ margin: 0 }}>{pickList.order.orderNumber}</h3>
                <span style={styles.pickStatus}>{pickList.status}</span>
              </div>

              {/* Progress */}
              <div style={styles.progressContainer}>
                <div style={styles.progressBar}>
                  <div
                    style={{ ...styles.progressFill, width: `${progress}%` }}
                  />
                </div>
                <span style={styles.progressText}>
                  {pickedCount}/{totalCount} picked
                </span>
              </div>

              {/* Items */}
              <div style={styles.itemList}>
                {pickList.items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      ...styles.itemCard,
                      ...(item.picked ? styles.itemPicked : {}),
                    }}
                  >
                    <div style={styles.itemInfo}>
                      <div style={styles.itemLocation}>
                        📍 {item.product.location}
                      </div>
                      <div style={styles.itemName}>{item.product.name}</div>
                      <div style={styles.itemSku}>
                        {item.product.sku} × {item.quantity}
                      </div>
                    </div>

                    {item.picked ? (
                      <div style={styles.pickedBadge}>✅ Picked</div>
                    ) : (
                      <button
                        onClick={() => pickItem(item.id)}
                        style={styles.pickBtn}
                      >
                        Pick
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {pickList.status === "completed" && (
                <div style={styles.completeBanner}>
                  ✅ All items picked! Ready for packing.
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
  orderCardActive: { borderColor: "#f59e0b", boxShadow: "0 0 0 1px #f59e0b" },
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
  pickPanel: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
  },
  pickHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  pickStatus: {
    fontSize: 12,
    color: "#f59e0b",
    textTransform: "capitalize" as const,
  },
  progressContainer: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  progressBar: {
    flex: 1,
    height: 8,
    background: "#334155",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "#10b981",
    borderRadius: 4,
    transition: "width 0.3s ease",
  },
  progressText: {
    fontSize: 13,
    color: "#94a3b8",
    whiteSpace: "nowrap" as const,
  },
  itemList: { display: "flex", flexDirection: "column", gap: 8 },
  itemCard: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#0f172a",
    borderRadius: 6,
    padding: "12px 16px",
    border: "1px solid #334155",
  },
  itemPicked: { opacity: 0.5, borderColor: "#10b98144" },
  itemInfo: {},
  itemLocation: {
    fontSize: 12,
    color: "#f59e0b",
    fontWeight: 600,
    marginBottom: 2,
  },
  itemName: { fontSize: 14, fontWeight: 500, marginBottom: 2 },
  itemSku: { fontSize: 12, color: "#94a3b8" },
  pickedBadge: { fontSize: 13, color: "#10b981", fontWeight: 600 },
  pickBtn: {
    padding: "8px 20px",
    borderRadius: 6,
    border: "none",
    background: "#f59e0b",
    color: "#000",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  completeBanner: {
    marginTop: 16,
    padding: 12,
    background: "#10b98122",
    border: "1px solid #10b981",
    borderRadius: 6,
    textAlign: "center",
    color: "#10b981",
    fontWeight: 600,
  },
};
