import { useEffect, useState, useCallback, useRef } from "react";
import type { EventMessage } from "../layouts/AppLayout";

const API = "http://localhost:3000";

interface OrderLine {
  id: string;
  quantity: number;
  price: number;
  product: { name: string; sku: string };
}

interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  status: string;
  priority: string;
  totalAmount: number;
  lines: OrderLine[];
  createdAt: string;
  updatedAt: string;
}

const STATUS_FLOW = [
  "pending",
  "processing",
  "picking",
  "picked",
  "packing",
  "packed",
  "shipping",
  "shipped",
  "completed",
];

const STATUS_COLORS: Record<string, string> = {
  pending: "#94a3b8",
  processing: "#3b82f6",
  picking: "#f59e0b",
  picked: "#f59e0b",
  packing: "#8b5cf6",
  packed: "#8b5cf6",
  shipping: "#06b6d4",
  shipped: "#06b6d4",
  completed: "#10b981",
  failed: "#ef4444",
};

export function OrdersDashboard({ events }: { events: EventMessage[] }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const lastEventRef = useRef<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const url =
        filter === "all"
          ? `${API}/api/orders`
          : `${API}/api/orders?status=${filter}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success) setOrders(json.data);
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    }
  }, [filter]);

  // Fetch once on mount / filter change
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Refetch only when a relevant SSE event arrives
  useEffect(() => {
    if (events.length === 0) return;
    const latest = events[0];
    const key = `${latest.type}-${latest.timestamp}`;
    if (key === lastEventRef.current) return;
    lastEventRef.current = key;

    if (
      latest.type?.startsWith("order:") ||
      latest.type?.startsWith("wave:") ||
      latest.type?.startsWith("picklist:") ||
      latest.type?.startsWith("packing:") ||
      latest.type?.startsWith("shipping:")
    ) {
      fetchOrders();
    }
  }, [events, fetchOrders]);

  // Keep selected order in sync after refetch
  useEffect(() => {
    if (selectedOrder) {
      const updated = orders.find((o) => o.id === selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    }
  }, [orders]);

  const statusCounts = orders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});

  const filters = ["all", ...STATUS_FLOW];

  return (
    <div>
      <div style={styles.pipeline}>
        {STATUS_FLOW.map((status) => (
          <div key={status} style={styles.pipelineStage}>
            <div
              style={{ ...styles.pipelineCount, color: STATUS_COLORS[status] }}
            >
              {statusCounts[status] || 0}
            </div>
            <div style={styles.pipelineLabel}>{status}</div>
          </div>
        ))}
      </div>

      <div style={styles.filters}>
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              ...styles.filterBtn,
              ...(filter === f ? styles.filterActive : {}),
            }}
          >
            {f === "all"
              ? `All (${orders.length})`
              : `${f} (${statusCounts[f] || 0})`}
          </button>
        ))}
      </div>

      <div style={styles.split}>
        <div style={styles.orderList}>
          {orders.length === 0 ? (
            <div style={styles.empty}>No orders found. Start a wave!</div>
          ) : (
            orders.map((order) => (
              <OrderRow
                key={order.id}
                order={order}
                isSelected={selectedOrder?.id === order.id}
                onClick={() => setSelectedOrder(order)}
              />
            ))
          )}
        </div>

        {selectedOrder && <OrderDetail order={selectedOrder} events={events} />}
      </div>
    </div>
  );
}

function OrderRow({
  order,
  isSelected,
  onClick,
}: {
  order: Order;
  isSelected: boolean;
  onClick: () => void;
}) {
  const color = STATUS_COLORS[order.status] || "#94a3b8";

  return (
    <div
      onClick={onClick}
      style={{
        ...styles.orderRow,
        ...(isSelected ? styles.orderRowSelected : {}),
        cursor: "pointer",
      }}
    >
      <div style={styles.orderRowTop}>
        <span style={styles.orderNumber}>{order.orderNumber}</span>
        <span
          style={{ ...styles.statusBadge, background: color + "22", color }}
        >
          {order.status}
        </span>
      </div>
      <div style={styles.orderRowBottom}>
        <span>{order.customerName}</span>
        <span>{order.lines.length} items</span>
        <span>${order.totalAmount.toFixed(2)}</span>
      </div>
    </div>
  );
}

function OrderDetail({
  order,
  events,
}: {
  order: Order;
  events: EventMessage[];
}) {
  const orderEvents = events.filter(
    (e) =>
      (e.payload as any)?.orderId === order.id ||
      (e.payload as any)?.orderNumber === order.orderNumber,
  );

  const stageIndex = STATUS_FLOW.indexOf(order.status);

  return (
    <div style={styles.detail}>
      <h3 style={styles.detailTitle}>{order.orderNumber}</h3>

      <div style={styles.progressTrack}>
        {STATUS_FLOW.map((stage, i) => {
          const isActive = i === stageIndex;
          const isDone = i < stageIndex;
          const color = STATUS_COLORS[stage];

          return (
            <div key={stage} style={styles.progressStep}>
              <div
                style={{
                  ...styles.progressDot,
                  background: isDone ? color : isActive ? color : "#334155",
                  boxShadow: isActive ? `0 0 0 3px ${color}44` : "none",
                }}
              />
              <span
                style={{
                  ...styles.progressLabel,
                  color: isDone || isActive ? "#e2e8f0" : "#475569",
                }}
              >
                {stage}
              </span>
            </div>
          );
        })}
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>📋 Line Items</h4>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>SKU</th>
              <th style={styles.th}>Product</th>
              <th style={styles.th}>Qty</th>
              <th style={styles.th}>Price</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td style={styles.td}>{line.product.sku}</td>
                <td style={styles.td}>{line.product.name}</td>
                <td style={styles.td}>{line.quantity}</td>
                <td style={styles.td}>${line.price.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>ℹ️ Details</h4>
        <div style={styles.infoGrid}>
          <InfoRow label="Customer" value={order.customerName} />
          <InfoRow label="Priority" value={order.priority} />
          <InfoRow label="Total" value={`$${order.totalAmount.toFixed(2)}`} />
          <InfoRow
            label="Created"
            value={new Date(order.createdAt).toLocaleString()}
          />
          <InfoRow
            label="Updated"
            value={new Date(order.updatedAt).toLocaleString()}
          />
        </div>
      </div>

      {orderEvents.length > 0 && (
        <div style={styles.section}>
          <h4 style={styles.sectionTitle}>📡 Event Timeline</h4>
          <div style={styles.timeline}>
            {orderEvents.slice(0, 20).map((ev, i) => (
              <div key={i} style={styles.timelineItem}>
                <div style={styles.timelineDot} />
                <div>
                  <div style={styles.timelineType}>{ev.type}</div>
                  <div style={styles.timelineTime}>
                    {ev.timestamp
                      ? new Date(ev.timestamp).toLocaleTimeString()
                      : "—"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoRow}>
      <span style={styles.infoLabel}>{label}</span>
      <span style={styles.infoValue}>{value}</span>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  pipeline: { display: "flex", gap: 4, marginBottom: 20, overflowX: "auto" },
  pipelineStage: {
    flex: 1,
    textAlign: "center",
    padding: "12px 8px",
    background: "#1e293b",
    borderRadius: 6,
    minWidth: 80,
  },
  pipelineCount: { fontSize: 22, fontWeight: 700 },
  pipelineLabel: {
    fontSize: 11,
    color: "#64748b",
    textTransform: "capitalize" as const,
    marginTop: 2,
  },
  filters: {
    display: "flex",
    gap: 4,
    marginBottom: 16,
    overflowX: "auto",
    paddingBottom: 4,
  },
  filterBtn: {
    padding: "4px 12px",
    borderRadius: 4,
    border: "1px solid #334155",
    background: "transparent",
    color: "#94a3b8",
    fontSize: 12,
    cursor: "pointer",
    whiteSpace: "nowrap" as const,
    textTransform: "capitalize" as const,
  },
  filterActive: {
    background: "#3b82f6",
    borderColor: "#3b82f6",
    color: "#fff",
  },
  split: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
    alignItems: "start",
  },
  orderList: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    maxHeight: "70vh",
    overflowY: "auto",
  },
  orderRow: {
    background: "#1e293b",
    borderRadius: 6,
    padding: "12px 16px",
    border: "1px solid #334155",
  },
  orderRowSelected: { borderColor: "#3b82f6", boxShadow: "0 0 0 1px #3b82f6" },
  orderRowTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderNumber: { fontWeight: 600, fontSize: 14 },
  statusBadge: {
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    textTransform: "capitalize" as const,
  },
  orderRowBottom: { display: "flex", gap: 16, fontSize: 12, color: "#94a3b8" },
  empty: { textAlign: "center", color: "#64748b", padding: 40 },
  detail: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
    position: "sticky" as const,
    top: 24,
  },
  detailTitle: { fontSize: 18, fontWeight: 700, marginBottom: 16 },
  progressTrack: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 24,
    overflowX: "auto",
    gap: 4,
  },
  progressStep: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
    minWidth: 50,
  },
  progressDot: { width: 12, height: 12, borderRadius: "50%" },
  progressLabel: { fontSize: 10, textTransform: "capitalize" as const },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 14, fontWeight: 600, marginBottom: 8 },
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 13 },
  th: {
    textAlign: "left" as const,
    padding: "6px 8px",
    borderBottom: "1px solid #334155",
    color: "#94a3b8",
    fontSize: 11,
    textTransform: "uppercase" as const,
  },
  td: { padding: "8px 8px", borderBottom: "1px solid #1e293b" },
  infoGrid: { display: "flex", flexDirection: "column", gap: 6 },
  infoRow: { display: "flex", justifyContent: "space-between", fontSize: 13 },
  infoLabel: { color: "#94a3b8" },
  infoValue: { fontWeight: 500 },
  timeline: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    paddingLeft: 12,
    borderLeft: "2px solid #334155",
  },
  timelineItem: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    position: "relative" as const,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#3b82f6",
    marginTop: 4,
    marginLeft: -16,
  },
  timelineType: { fontSize: 13, fontWeight: 500 },
  timelineTime: { fontSize: 11, color: "#64748b" },
};
