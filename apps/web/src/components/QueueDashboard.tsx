import { useState, useEffect, useCallback, useRef } from "react";
import type { EventMessage } from "../layouts/AppLayout";

const API_BASE = "http://localhost:3000";

interface QueueStats {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

interface JobInfo {
  id: string;
  name: string;
  data: Record<string, unknown>;
  status: string;
  attempts: number;
  timestamp: number;
  processedOn: number | null;
  finishedOn: number | null;
  failedReason: string | null;
  progress: number;
}

export function QueueDashboard({ events = [] }: { events?: EventMessage[] }) {
  const [stats, setStats] = useState<QueueStats[]>([]);
  const [selectedQueue, setSelectedQueue] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string>("completed");
  const [jobs, setJobs] = useState<JobInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const lastEventRef = useRef<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/queues`);
      const json = await res.json();
      if (json.success) setStats(json.data);
    } catch (err) {
      console.error("Failed to fetch queue stats:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchJobs = useCallback(async () => {
    if (!selectedQueue) {
      setJobs([]);
      return;
    }
    try {
      const res = await fetch(
        `${API_BASE}/api/queues/${selectedQueue}/jobs?status=${selectedStatus}&limit=20`,
      );
      const json = await res.json();
      if (json.success) setJobs(json.data);
    } catch (err) {
      console.error("Failed to fetch jobs:", err);
    }
  }, [selectedQueue, selectedStatus]);

  // Fetch once on mount
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Fetch jobs when selection changes
  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  // Refetch when SSE events arrive
  useEffect(() => {
    if (events.length === 0) return;
    const latest = events[0];
    const key = `${latest.type}-${latest.timestamp}`;
    if (key === lastEventRef.current) return;
    lastEventRef.current = key;

    fetchStats();
    if (selectedQueue) fetchJobs();
  }, [events, fetchStats, fetchJobs, selectedQueue]);

  if (loading) {
    return (
      <div style={styles.container}>
        <p>Loading queue stats...</p>
      </div>
    );
  }

  const totalActive = stats.reduce((sum, q) => sum + q.active, 0);
  const totalWaiting = stats.reduce((sum, q) => sum + q.waiting, 0);
  const totalFailed = stats.reduce((sum, q) => sum + q.failed, 0);
  const totalCompleted = stats.reduce((sum, q) => sum + q.completed, 0);

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>📊 Queue Dashboard</h1>

      <div style={styles.summaryRow}>
        <SummaryCard label="Active" value={totalActive} color="#3b82f6" />
        <SummaryCard label="Waiting" value={totalWaiting} color="#f59e0b" />
        <SummaryCard label="Completed" value={totalCompleted} color="#10b981" />
        <SummaryCard label="Failed" value={totalFailed} color="#ef4444" />
      </div>

      <div style={styles.grid}>
        {stats.map((q) => (
          <QueueCard
            key={q.name}
            stats={q}
            isSelected={selectedQueue === q.name}
            onClick={() =>
              setSelectedQueue(selectedQueue === q.name ? null : q.name)
            }
          />
        ))}
      </div>

      {selectedQueue && (
        <div style={styles.jobSection}>
          <div style={styles.jobHeader}>
            <h2 style={styles.jobTitle}>
              {selectedQueue} — {selectedStatus} jobs
            </h2>
            <div style={styles.statusTabs}>
              {["active", "waiting", "completed", "failed", "delayed"].map(
                (s) => (
                  <button
                    key={s}
                    onClick={() => setSelectedStatus(s)}
                    style={{
                      ...styles.tab,
                      ...(selectedStatus === s ? styles.tabActive : {}),
                    }}
                  >
                    {s}
                  </button>
                ),
              )}
            </div>
          </div>

          {jobs.length === 0 ? (
            <p style={styles.emptyText}>No {selectedStatus} jobs</p>
          ) : (
            <div style={styles.jobList}>
              {jobs.map((job) => (
                <JobRow key={job.id} job={job} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div style={{ ...styles.summaryCard, borderTop: `3px solid ${color}` }}>
      <div style={{ ...styles.summaryValue, color }}>{value}</div>
      <div style={styles.summaryLabel}>{label}</div>
    </div>
  );
}

function QueueCard({
  stats,
  isSelected,
  onClick,
}: {
  stats: QueueStats;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        ...styles.card,
        ...(isSelected ? styles.cardSelected : {}),
        cursor: "pointer",
      }}
    >
      <h3 style={styles.cardTitle}>{stats.name}</h3>
      <div style={styles.statGrid}>
        <StatBadge label="Active" value={stats.active} color="#3b82f6" />
        <StatBadge label="Waiting" value={stats.waiting} color="#f59e0b" />
        <StatBadge label="Done" value={stats.completed} color="#10b981" />
        <StatBadge label="Failed" value={stats.failed} color="#ef4444" />
        <StatBadge label="Delayed" value={stats.delayed} color="#8b5cf6" />
      </div>
    </div>
  );
}

function StatBadge({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div style={styles.stat}>
      <span style={{ ...styles.statValue, color }}>{value}</span>
      <span style={styles.statLabel}>{label}</span>
    </div>
  );
}

function JobRow({ job }: { job: JobInfo }) {
  const duration =
    job.processedOn && job.finishedOn
      ? `${job.finishedOn - job.processedOn}ms`
      : "—";

  const time = job.timestamp
    ? new Date(job.timestamp).toLocaleTimeString()
    : "—";

  return (
    <div style={styles.jobRow}>
      <div style={styles.jobId}>{job.name}</div>
      <div style={styles.jobMeta}>
        <span>⏱ {time}</span>
        <span>Duration: {duration}</span>
        <span>Attempts: {job.attempts}</span>
        {typeof job.progress === "number" && job.progress > 0 && (
          <span>Progress: {job.progress}%</span>
        )}
        {job.failedReason && (
          <span style={{ color: "#ef4444" }}>❌ {job.failedReason}</span>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 960,
    margin: "0 auto",
    padding: "24px 16px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: "#e2e8f0",
    background: "#0f172a",
    minHeight: "100vh",
  },
  title: { fontSize: 24, fontWeight: 700, marginBottom: 20 },
  summaryRow: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: 12,
    marginBottom: 24,
  },
  summaryCard: {
    background: "#1e293b",
    borderRadius: 8,
    padding: "16px 20px",
    textAlign: "center" as const,
  },
  summaryValue: { fontSize: 28, fontWeight: 700 },
  summaryLabel: {
    fontSize: 12,
    color: "#94a3b8",
    textTransform: "uppercase" as const,
    marginTop: 4,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: 16,
    marginBottom: 24,
  },
  card: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
    transition: "border-color 0.2s",
  },
  cardSelected: { borderColor: "#3b82f6", boxShadow: "0 0 0 1px #3b82f6" },
  cardTitle: {
    fontSize: 16,
    fontWeight: 600,
    marginBottom: 12,
    textTransform: "capitalize" as const,
  },
  statGrid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 },
  stat: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center" as const,
  },
  statValue: { fontSize: 20, fontWeight: 700 },
  statLabel: {
    fontSize: 11,
    color: "#94a3b8",
    textTransform: "uppercase" as const,
  },
  jobSection: {
    background: "#1e293b",
    borderRadius: 8,
    padding: 20,
    border: "1px solid #334155",
  },
  jobHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    flexWrap: "wrap" as const,
    gap: 12,
  },
  jobTitle: { fontSize: 16, fontWeight: 600 },
  statusTabs: { display: "flex", gap: 6 },
  tab: {
    padding: "4px 12px",
    borderRadius: 4,
    border: "1px solid #475569",
    background: "transparent",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: 12,
    textTransform: "capitalize" as const,
  },
  tabActive: { background: "#3b82f6", borderColor: "#3b82f6", color: "#fff" },
  jobList: { display: "flex", flexDirection: "column" as const, gap: 8 },
  jobRow: {
    background: "#0f172a",
    borderRadius: 6,
    padding: "12px 16px",
    border: "1px solid #1e293b",
  },
  jobId: { fontWeight: 600, fontSize: 14, marginBottom: 4 },
  jobMeta: {
    display: "flex",
    gap: 16,
    fontSize: 12,
    color: "#94a3b8",
    flexWrap: "wrap" as const,
  },
  emptyText: { color: "#64748b", textAlign: "center" as const, padding: 20 },
};
