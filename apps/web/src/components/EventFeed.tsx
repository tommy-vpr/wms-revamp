import type { EventMessage } from "../layouts/AppLayout";

const TYPE_COLORS: Record<string, string> = {
  "order:": "#3b82f6",
  "wave:": "#06b6d4",
  "task:": "#f59e0b",
  "picklist:": "#8b5cf6",
  "packing:": "#ec4899",
  "shipping:": "#10b981",
  "inventory:": "#f97316",
  "notification:": "#94a3b8",
};

function getColor(type: string): string {
  for (const [prefix, color] of Object.entries(TYPE_COLORS)) {
    if (type.startsWith(prefix)) return color;
  }
  return "#64748b";
}

export function EventFeed({ events }: { events: EventMessage[] }) {
  return (
    <div>
      <div style={styles.header}>
        <h2 style={styles.title}>📡 Live Event Feed</h2>
        <span style={styles.count}>{events.length} events</span>
      </div>

      {events.length === 0 ? (
        <div style={styles.empty}>Waiting for events... Start a wave!</div>
      ) : (
        <div style={styles.list}>
          {events.map((ev, i) => {
            const color = getColor(ev.type);
            return (
              <div key={i} style={styles.row}>
                <div style={styles.rowTop}>
                  <span
                    style={{
                      ...styles.typeBadge,
                      background: color + "22",
                      color,
                    }}
                  >
                    {ev.type}
                  </span>
                  <span style={styles.time}>
                    {ev.timestamp
                      ? new Date(ev.timestamp).toLocaleTimeString()
                      : "—"}
                  </span>
                </div>
                {ev.payload && (
                  <pre style={styles.payload}>
                    {JSON.stringify(ev.payload, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
  },
  count: {
    fontSize: 13,
    color: "#64748b",
  },
  empty: {
    textAlign: "center",
    color: "#64748b",
    padding: 40,
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    maxHeight: "75vh",
    overflowY: "auto",
  },
  row: {
    background: "#1e293b",
    borderRadius: 6,
    padding: "10px 14px",
    border: "1px solid #334155",
  },
  rowTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  typeBadge: {
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 12,
    fontWeight: 600,
  },
  time: {
    fontSize: 11,
    color: "#64748b",
  },
  payload: {
    fontSize: 11,
    color: "#94a3b8",
    background: "#0f172a",
    borderRadius: 4,
    padding: 8,
    margin: "6px 0 0",
    overflow: "auto",
    maxHeight: 120,
  },
};
