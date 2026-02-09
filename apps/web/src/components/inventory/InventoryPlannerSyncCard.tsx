import { useState, useEffect, useCallback } from "react";

const API = "http://localhost:3000";

interface SyncStatus {
  configured: boolean;
  stats: {
    locationId: string;
    locationName: string;
    inventoryCount: number;
    totalQuantity: number;
  } | null;
  lastSync: {
    at: string;
    by: string;
    result: {
      updated?: number;
      unchanged?: number;
      skipped?: number;
      unassignedCount?: number;
      errorCount?: number;
    };
  } | null;
  queue: { waiting: number; active: number; completed: number; failed: number };
  syncInProgress: boolean;
}

interface JobStatus {
  jobId: string;
  state: string;
  progress: number;
  result?: {
    created: number;
    updated: number;
    unchanged: number;
    skipped: number;
    errors: string[];
  };
  failedReason?: string;
}

export function InventoryPlannerSyncCard() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [error, setError] = useState("");

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/inventory-planner/status`);
      const data = await res.json();
      setStatus(data);
      setSyncing(data.syncInProgress);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  const pollJobStatus = useCallback(
    async (jid: string) => {
      try {
        const res = await fetch(`${API}/api/inventory-planner/sync/${jid}`);
        const data = await res.json();
        setJobStatus(data);
        if (data.state === "completed" || data.state === "failed") {
          setSyncing(false);
          setCurrentJobId(null);
          fetchStatus();
        }
      } catch {}
    },
    [fetchStatus],
  );

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!currentJobId) return;
    const interval = setInterval(() => pollJobStatus(currentJobId), 2000);
    return () => clearInterval(interval);
  }, [currentJobId, pollJobStatus]);

  const handleSync = async () => {
    setError("");
    setSyncing(true);
    setJobStatus(null);
    try {
      const res = await fetch(`${API}/api/inventory-planner/sync`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) setCurrentJobId(data.jobId);
    } catch (err: any) {
      setError(err.message);
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div style={s.card}>
        <div
          style={{
            height: 20,
            background: "#334155",
            borderRadius: 4,
            width: 200,
            marginBottom: 12,
          }}
        />
        <div
          style={{
            height: 14,
            background: "#334155",
            borderRadius: 4,
            width: 120,
          }}
        />
      </div>
    );
  }

  if (!status?.configured) {
    return (
      <div style={s.warnCard}>
        <div style={{ fontWeight: 600, color: "#fbbf24" }}>
          ⚠️ Inventory Planner not configured
        </div>
        <div style={{ fontSize: 13, color: "#d97706", marginTop: 4 }}>
          Set INVENTORY_PLANNER_API, INVENTORY_PLANNER_KEY, and
          INVENTORY_PLANNER_ACCOUNT env vars.
        </div>
      </div>
    );
  }

  return (
    <div style={s.card}>
      <div style={s.cardHeader}>
        <div>
          <div style={s.cardTitle}>🔄 Inventory Planner Sync</div>
          <div style={s.cardSub}>Sync quantities from Inventory Planner</div>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          style={syncing ? s.syncBtnDisabled : s.syncBtn}
        >
          {syncing ? "⏳ Syncing..." : "🔄 Sync Now"}
        </button>
      </div>

      {error && <div style={s.error}>❌ {error}</div>}

      {syncing && jobStatus && (
        <div style={s.progressCard}>
          <div style={{ fontWeight: 600, color: "#93c5fd", marginBottom: 8 }}>
            🔄 Sync in progress...
          </div>
          <div style={s.progressTrack}>
            <div
              style={{ ...s.progressBar, width: `${jobStatus.progress || 0}%` }}
            />
          </div>
          <div style={{ fontSize: 12, color: "#60a5fa", marginTop: 4 }}>
            {jobStatus.progress || 0}% complete
          </div>
        </div>
      )}

      {jobStatus?.state === "completed" && jobStatus.result && (
        <div style={s.resultSuccess}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>
            ✅ Sync completed!
          </div>
          <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
            <div>
              <div style={{ color: "#60a5fa", fontWeight: 600, fontSize: 18 }}>
                {jobStatus.result.updated}
              </div>
              <div style={{ color: "#94a3b8" }}>Updated</div>
            </div>
            <div>
              <div style={{ color: "#94a3b8", fontWeight: 600, fontSize: 18 }}>
                {jobStatus.result.unchanged}
              </div>
              <div style={{ color: "#94a3b8" }}>Unchanged</div>
            </div>
            <div>
              <div style={{ color: "#f59e0b", fontWeight: 600, fontSize: 18 }}>
                {jobStatus.result.skipped}
              </div>
              <div style={{ color: "#94a3b8" }}>Skipped</div>
            </div>
          </div>
        </div>
      )}

      {jobStatus?.state === "failed" && (
        <div style={s.error}>❌ Sync failed: {jobStatus.failedReason}</div>
      )}

      {status.lastSync && (
        <div style={s.lastSync}>
          <div style={{ fontSize: 13, color: "#94a3b8" }}>
            🕐 Last sync: {new Date(status.lastSync.at).toLocaleString()} by{" "}
            {status.lastSync.by}
          </div>
          {status.lastSync.result && (
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Updated: {status.lastSync.result.updated ?? 0} | Unchanged:{" "}
              {status.lastSync.result.unchanged ?? 0} | Skipped:{" "}
              {status.lastSync.result.skipped ?? 0}
              {(status.lastSync.result.unassignedCount ?? 0) > 0 && (
                <span style={{ color: "#f59e0b", marginLeft: 8 }}>
                  ⚠️ {status.lastSync.result.unassignedCount} need location
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {status.lastSync?.result?.unassignedCount &&
        status.lastSync.result.unassignedCount > 0 && (
          <div style={s.warnBox}>
            ⚠️ <strong>{status.lastSync.result.unassignedCount}</strong> SKUs
            need location assignment before quantities can sync.
            <div style={{ fontSize: 11, color: "#d97706", marginTop: 2 }}>
              Import locations from CSV to assign inventory locations.
            </div>
          </div>
        )}

      <div style={{ marginTop: 12, fontSize: 11, color: "#475569" }}>
        Note: Only updates existing inventory. Import locations first for new
        SKUs.
      </div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  card: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
  },
  warnCard: {
    background: "#78350f33",
    border: "1px solid #92400e",
    borderRadius: 8,
    padding: 20,
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  cardTitle: { fontSize: 16, fontWeight: 600, color: "#e2e8f0" },
  cardSub: { fontSize: 13, color: "#94a3b8", marginTop: 2 },
  syncBtn: {
    padding: "8px 16px",
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 500,
  },
  syncBtnDisabled: {
    padding: "8px 16px",
    background: "#334155",
    color: "#64748b",
    border: "none",
    borderRadius: 6,
    cursor: "not-allowed",
    fontSize: 13,
    fontWeight: 500,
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
  progressCard: {
    background: "#1e3a5f",
    border: "1px solid #1e40af",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
  },
  progressTrack: {
    width: "100%",
    height: 6,
    background: "#334155",
    borderRadius: 3,
  },
  progressBar: {
    height: 6,
    background: "#3b82f6",
    borderRadius: 3,
    transition: "width 0.3s",
  },
  resultSuccess: {
    background: "#064e3b33",
    border: "1px solid #065f46",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
    color: "#e2e8f0",
  },
  lastSync: { borderTop: "1px solid #334155", paddingTop: 12, marginTop: 12 },
  warnBox: {
    marginTop: 12,
    padding: 10,
    background: "#78350f33",
    border: "1px solid #92400e",
    borderRadius: 6,
    fontSize: 13,
    color: "#fbbf24",
  },
};
