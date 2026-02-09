import { useState, useCallback } from "react";

const API = "http://localhost:3000";

interface ImportResult {
  success: boolean;
  locationsCreated: number;
  locationsExisted: number;
  inventoryCreated: number;
  inventoryExisted: number;
  skipped: number;
  errors: string[];
  totalRows: number;
}

export function LocationImportCard() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");

  const handleUpload = useCallback(async (file: File) => {
    setLoading(true);
    setError("");
    setResult(null);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const csv = e.target?.result as string;
        const res = await fetch(`${API}/api/locations/import`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csv }),
        });
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        setResult(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
  }, []);

  const downloadTemplate = () => {
    window.open(`${API}/api/locations/import/template`, "_blank");
  };

  return (
    <div style={s.card}>
      <div style={s.cardHeader}>
        <div>
          <div style={s.cardTitle}>📍 Location Import</div>
          <div style={s.cardSub}>Import SKU → Location mappings from CSV</div>
        </div>
        <button onClick={downloadTemplate} style={s.linkBtn}>
          ⬇ Template
        </button>
      </div>

      {error && <div style={s.error}>⚠️ {error}</div>}

      {result && (
        <div style={result.success ? s.resultSuccess : s.resultWarn}>
          <div style={{ marginBottom: 8, fontWeight: 600 }}>
            ✅ Import Complete
          </div>
          <div style={s.statsGrid}>
            <StatItem
              label="Locations Created"
              value={result.locationsCreated}
              color="#10b981"
            />
            <StatItem
              label="Locations Existed"
              value={result.locationsExisted}
              color="#94a3b8"
            />
            <StatItem
              label="Inventory Created"
              value={result.inventoryCreated}
              color="#10b981"
            />
            <StatItem
              label="Inventory Existed"
              value={result.inventoryExisted}
              color="#94a3b8"
            />
            <StatItem
              label="Skipped (no SKU)"
              value={result.skipped}
              color="#f59e0b"
            />
            <StatItem
              label="Total Rows"
              value={result.totalRows}
              color="#e2e8f0"
            />
          </div>
          {result.errors.length > 0 && (
            <div
              style={{
                marginTop: 8,
                borderTop: "1px solid #334155",
                paddingTop: 8,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: "#fca5a5",
                  fontWeight: 600,
                  marginBottom: 4,
                }}
              >
                Errors ({result.errors.length}):
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "#fca5a5",
                  maxHeight: 80,
                  overflowY: "auto",
                }}
              >
                {result.errors.slice(0, 10).map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
                {result.errors.length > 10 && (
                  <div style={{ color: "#64748b" }}>
                    +{result.errors.length - 10} more...
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div
        style={{ ...s.dropzone, ...(loading ? { opacity: 0.5 } : {}) }}
        onDrop={(e) => {
          e.preventDefault();
          if (!loading && e.dataTransfer.files[0])
            handleUpload(e.dataTransfer.files[0]);
        }}
        onDragOver={(e) => e.preventDefault()}
      >
        {loading ? (
          <div>
            <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
            <div>Importing...</div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 24, marginBottom: 8 }}>📁</div>
            <div>Drop CSV here or click to upload</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Required: SKU, LOCATION • Optional: ZONE, AISLE, RACK, SHELF, BIN
            </div>
            <label style={s.uploadBtn}>
              Choose File
              <input
                type="file"
                accept=".csv"
                style={{ display: "none" }}
                onChange={(e) =>
                  e.target.files?.[0] && handleUpload(e.target.files[0])
                }
              />
            </label>
          </div>
        )}
      </div>

      <div style={{ marginTop: 12, fontSize: 12, color: "#64748b" }}>
        <strong>Workflow:</strong> Import locations first, then run IP Sync to
        update quantities.
      </div>
    </div>
  );
}

function StatItem({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div>
      <span style={{ color: "#94a3b8", fontSize: 12 }}>{label}: </span>
      <span style={{ color, fontWeight: 600, fontSize: 13 }}>{value}</span>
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
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  cardTitle: { fontSize: 16, fontWeight: 600, color: "#e2e8f0" },
  cardSub: { fontSize: 13, color: "#94a3b8", marginTop: 2 },
  linkBtn: {
    background: "none",
    border: "none",
    color: "#60a5fa",
    cursor: "pointer",
    fontSize: 13,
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
  resultSuccess: {
    background: "#064e3b33",
    border: "1px solid #065f46",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
    fontSize: 13,
    color: "#e2e8f0",
  },
  resultWarn: {
    background: "#78350f33",
    border: "1px solid #92400e",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
    fontSize: 13,
    color: "#e2e8f0",
  },
  statsGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 },
  dropzone: {
    border: "2px dashed #334155",
    borderRadius: 8,
    padding: 24,
    textAlign: "center" as const,
    color: "#94a3b8",
    fontSize: 14,
    cursor: "pointer",
  },
  uploadBtn: {
    display: "inline-block",
    marginTop: 12,
    padding: "8px 16px",
    background: "#3b82f6",
    color: "#fff",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 500,
  },
};
