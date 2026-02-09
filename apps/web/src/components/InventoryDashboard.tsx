import { useState, useEffect, useCallback } from "react";
import { ProductImportCard } from "./inventory/ProductImportCard";
import { LocationImportCard } from "./inventory/LocationImportCard";
import { InventoryPlannerSyncCard } from "./inventory/InventoryPlannerSyncCard";
import type { EventMessage } from "../layouts/AppLayout";

const API = "http://localhost:3000";

interface InventoryUnit {
  id: string;
  quantity: number;
  status: string;
  lotNumber: string | null;
  expiryDate: string | null;
  receivedAt: string;
  product: { id: string; sku: string; name: string };
  location: { id: string; name: string; zone: string | null } | null;
}

interface InventoryStats {
  totalUnits: number;
  totalQuantity: number;
  availableQuantity: number;
  reservedQuantity: number;
  byStatus: Array<{ status: string; quantity: number; count: number }>;
  lowStockCount: number;
  expiringCount: number;
}

const STATUS_COLORS: Record<string, string> = {
  AVAILABLE: "#10b981",
  RESERVED: "#3b82f6",
  PICKED: "#8b5cf6",
  DAMAGED: "#ef4444",
  IN_TRANSIT: "#f59e0b",
  QUARANTINE: "#f97316",
};

type SubTab = "overview" | "import";

export function InventoryDashboard({ events }: { events: EventMessage[] }) {
  const [subTab, setSubTab] = useState<SubTab>("overview");
  const [inventory, setInventory] = useState<InventoryUnit[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      params.set("skip", String((page - 1) * PAGE_SIZE));
      params.set("take", String(PAGE_SIZE));
      if (statusFilter) params.set("status", statusFilter);
      if (search) params.set("q", search);

      const res = await fetch(`${API}/api/inventory?${params}`);
      const data = await res.json();
      setInventory(data.inventory || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/inventory/stats`);
      const data = await res.json();
      setStats(data);
    } catch {}
  }, []);

  useEffect(() => {
    fetchInventory();
    fetchStats();
  }, [fetchInventory, fetchStats]);

  // Auto-refresh on inventory events
  useEffect(() => {
    const relevant = events[0];
    if (relevant?.type?.includes("inventory")) {
      fetchInventory();
      fetchStats();
    }
  }, [events]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const subTabs: { key: SubTab; label: string }[] = [
    { key: "overview", label: "📊 Overview" },
    { key: "import", label: "📥 Import & Sync" },
  ];

  const getDamagedQty = (): number => {
    if (!stats?.byStatus) return 0;
    return stats.byStatus.find((s) => s.status === "DAMAGED")?.quantity ?? 0;
  };

  return (
    <div>
      {/* Sub-tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 20 }}>
        {subTabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setSubTab(t.key)}
            style={{
              ...styles.subTab,
              ...(subTab === t.key ? styles.subTabActive : {}),
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Import & Sync Tab ── */}
      {subTab === "import" && (
        <div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 16,
              marginBottom: 16,
            }}
          >
            <ProductImportCard />
            <LocationImportCard />
          </div>
          <InventoryPlannerSyncCard />
        </div>
      )}

      {/* ── Overview Tab ── */}
      {subTab === "overview" && (
        <>
          {/* Stats */}
          {stats && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, 1fr)",
                gap: 12,
                marginBottom: 20,
              }}
            >
              <StatCard
                label="Total"
                value={stats.totalQuantity}
                active={!statusFilter}
                onClick={() => {
                  setStatusFilter("");
                  setPage(1);
                }}
              />
              <StatCard
                label="Available"
                value={stats.availableQuantity}
                color="#10b981"
                active={statusFilter === "AVAILABLE"}
                onClick={() => {
                  setStatusFilter("AVAILABLE");
                  setPage(1);
                }}
              />
              <StatCard
                label="Reserved"
                value={stats.reservedQuantity}
                color="#3b82f6"
                active={statusFilter === "RESERVED"}
                onClick={() => {
                  setStatusFilter("RESERVED");
                  setPage(1);
                }}
              />
              <StatCard
                label="Damaged"
                value={getDamagedQty()}
                color="#ef4444"
                active={statusFilter === "DAMAGED"}
                onClick={() => {
                  setStatusFilter("DAMAGED");
                  setPage(1);
                }}
              />
              <StatCard
                label="Expiring"
                value={stats.expiringCount}
                color="#f59e0b"
                sub="Next 30 days"
              />
            </div>
          )}

          {/* Low stock alert */}
          {stats && stats.lowStockCount > 0 && (
            <div style={styles.warnBanner}>
              ⚠️ <strong>{stats.lowStockCount}</strong> items with low stock (≤5
              units)
            </div>
          )}

          {/* Search */}
          <div style={styles.searchRow}>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setPage(1);
                  fetchInventory();
                }
              }}
              placeholder="Search by SKU, name, location..."
              style={styles.searchInput}
            />
            <button
              onClick={() => {
                setPage(1);
                fetchInventory();
              }}
              style={styles.searchBtn}
            >
              🔍 Search
            </button>
            <button
              onClick={() => {
                fetchInventory();
                fetchStats();
              }}
              style={styles.refreshBtn}
            >
              🔄
            </button>
          </div>

          {error && <div style={styles.error}>⚠️ {error}</div>}

          {/* Table */}
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "SKU / Product",
                    "Location",
                    "Qty",
                    "Status",
                    "Lot / Expiry",
                    "Received",
                  ].map((h) => (
                    <th key={h} style={styles.th}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} style={styles.td}>
                          <div
                            style={{
                              height: 14,
                              background: "#334155",
                              borderRadius: 3,
                              width: j === 2 ? 40 : "80%",
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : inventory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{
                        ...styles.td,
                        textAlign: "center",
                        padding: 40,
                        color: "#64748b",
                      }}
                    >
                      📦 No inventory found
                    </td>
                  </tr>
                ) : (
                  inventory.map((unit) => (
                    <tr key={unit.id} style={styles.row}>
                      <td style={styles.td}>
                        <div style={{ fontWeight: 600, color: "#e2e8f0" }}>
                          {unit.product.sku}
                        </div>
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>
                          {unit.product.name}
                        </div>
                      </td>
                      <td style={styles.td}>
                        {unit.location ? (
                          <div>
                            <div style={{ color: "#e2e8f0" }}>
                              {unit.location.name}
                            </div>
                            {unit.location.zone && (
                              <div style={{ fontSize: 11, color: "#64748b" }}>
                                Zone {unit.location.zone}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: "#64748b" }}>Unassigned</span>
                        )}
                      </td>
                      <td style={{ ...styles.td, textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: 16,
                            fontWeight: 700,
                            color:
                              unit.quantity <= 0
                                ? "#ef4444"
                                : unit.quantity < 200
                                  ? "#f59e0b"
                                  : "#e2e8f0",
                          }}
                        >
                          {unit.quantity}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: 12,
                            fontSize: 11,
                            fontWeight: 600,
                            background:
                              (STATUS_COLORS[unit.status] || "#94a3b8") + "22",
                            color: STATUS_COLORS[unit.status] || "#94a3b8",
                          }}
                        >
                          {unit.status}
                        </span>
                      </td>
                      <td style={styles.td}>
                        {unit.lotNumber && (
                          <div
                            style={{ fontFamily: "monospace", fontSize: 11 }}
                          >
                            {unit.lotNumber}
                          </div>
                        )}
                        {unit.expiryDate && (
                          <div
                            style={{
                              fontSize: 11,
                              color:
                                new Date(unit.expiryDate) <
                                new Date(Date.now() + 30 * 86400000)
                                  ? "#ef4444"
                                  : "#64748b",
                            }}
                          >
                            📅 {new Date(unit.expiryDate).toLocaleDateString()}
                          </div>
                        )}
                        {!unit.lotNumber && !unit.expiryDate && (
                          <span style={{ color: "#475569" }}>—</span>
                        )}
                      </td>
                      <td
                        style={{ ...styles.td, fontSize: 12, color: "#94a3b8" }}
                      >
                        {new Date(unit.receivedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={styles.pagination}>
              <span style={{ fontSize: 13, color: "#94a3b8" }}>
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}{" "}
                of {total}
              </span>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1}
                  style={styles.pageBtn}
                >
                  ◀
                </button>
                <span
                  style={{
                    padding: "6px 12px",
                    fontSize: 13,
                    color: "#e2e8f0",
                  }}
                >
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages}
                  style={styles.pageBtn}
                >
                  ▶
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Stat Card ──

function StatCard({
  label,
  value,
  color,
  active,
  onClick,
  sub,
}: {
  label: string;
  value: number;
  color?: string;
  active?: boolean;
  onClick?: () => void;
  sub?: string;
}) {
  const safeValue = typeof value === "number" ? value : 0;
  return (
    <button
      onClick={onClick}
      style={{
        background: "#1e293b",
        border: active ? "2px solid #3b82f6" : "1px solid #334155",
        borderRadius: 8,
        padding: 16,
        textAlign: "left" as const,
        cursor: onClick ? "pointer" : "default",
        color: "#e2e8f0",
      }}
    >
      <div style={{ fontSize: 13, color: "#94a3b8" }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: color || "#e2e8f0" }}>
        {safeValue.toLocaleString()}
      </div>
      {sub && <div style={{ fontSize: 11, color: "#64748b" }}>{sub}</div>}
    </button>
  );
}

const styles: Record<string, React.CSSProperties> = {
  subTab: {
    padding: "6px 14px",
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 500,
  },
  subTabActive: { background: "#1e293b", color: "#e2e8f0" },
  warnBanner: {
    background: "#78350f33",
    border: "1px solid #92400e",
    borderRadius: 6,
    padding: "8px 12px",
    color: "#fbbf24",
    fontSize: 13,
    marginBottom: 16,
  },
  searchRow: { display: "flex", gap: 8, marginBottom: 16 },
  searchInput: {
    flex: 1,
    padding: "8px 12px",
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 6,
    color: "#e2e8f0",
    fontSize: 14,
    outline: "none",
  },
  searchBtn: {
    padding: "8px 14px",
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 13,
  },
  refreshBtn: {
    padding: "8px 10px",
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 14,
  },
  error: {
    background: "#7f1d1d33",
    border: "1px solid #7f1d1d",
    borderRadius: 6,
    padding: "8px 12px",
    color: "#fca5a5",
    fontSize: 13,
    marginBottom: 12,
  },
  tableWrap: {
    background: "#1e293b",
    borderRadius: 8,
    border: "1px solid #334155",
    overflow: "hidden",
  },
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 14 },
  th: {
    textAlign: "left" as const,
    padding: "10px 12px",
    fontSize: 12,
    fontWeight: 500,
    color: "#64748b",
    borderBottom: "1px solid #334155",
    background: "#0f172a",
  },
  td: { padding: "10px 12px", borderBottom: "1px solid #1e293b" },
  row: { cursor: "default" },
  pagination: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  pageBtn: {
    padding: "6px 10px",
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 4,
    color: "#e2e8f0",
    cursor: "pointer",
    fontSize: 13,
  },
};
