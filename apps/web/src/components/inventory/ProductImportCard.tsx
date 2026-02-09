import { useState, useCallback, useEffect } from "react";

const API = "http://localhost:3000";

interface JobStatus {
  jobId: string;
  state: string;
  progress: number;
  result?: {
    success: number;
    failed: number;
    errors: Array<{ sku: string; error: string }>;
  };
  failedReason?: string;
}

export function ProductImportCard() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);

  const parseCSV = (text: string): Record<string, string>[] => {
    const lines = text.trim().split(/\r?\n/);
    const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
    return lines.slice(1).map((line) => {
      const values: string[] = [];
      let current = "";
      let inQuotes = false;
      for (const char of line) {
        if (char === '"') inQuotes = !inQuotes;
        else if (char === "," && !inQuotes) {
          values.push(current.trim());
          current = "";
        } else current += char;
      }
      values.push(current.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, i) => (row[h] = values[i]?.replace(/"/g, "") || ""));
      return row;
    });
  };

  const handleUpload = useCallback(async (file: File) => {
    setLoading(true);
    setError("");
    setJobStatus(null);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const rows = parseCSV(text);

        const required = ["SKU", "NAME"];
        const hasRequired = required.every((col) =>
          Object.keys(rows[0] || {}).some(
            (k) => k.toUpperCase() === col.toUpperCase(),
          ),
        );
        if (!hasRequired)
          throw new Error(`CSV must have columns: ${required.join(", ")}`);

        const normalizedRows = rows.map((row) => {
          const n: Record<string, string> = {};
          Object.entries(row).forEach(([k, v]) => (n[k.toUpperCase()] = v));
          return n;
        });

        const grouped: Record<string, any> = {};
        normalizedRows.forEach((row) => {
          if (!row.SKU) return;
          const key = row.BRAND
            ? `${row.BRAND}-${row.CATEGORY || "General"}`
            : row.NAME?.split(" ").slice(0, 2).join(" ") || row.SKU;

          if (!grouped[key]) {
            grouped[key] = {
              sku: key.toUpperCase().replace(/[^A-Z0-9]/g, "-"),
              name: key,
              brand: row.BRAND,
              category: row.CATEGORY,
              variants: [],
            };
          }

          const parseWeight = (v?: string) => {
            if (!v) return undefined;
            const num = parseFloat(v.replace(/[^0-9.]/g, ""));
            return isNaN(num) ? undefined : num;
          };

          grouped[key].variants.push({
            sku: row.SKU,
            upc: row.UPC || "",
            name: row.PRODUCT || row.NAME || row.SKU,
            barcode: row.UPC || row.BARCODE,
            weight: parseWeight(
              row["SINGLE WEIGHT"] || row.SINGLE_WEIGHT || row.WEIGHT,
            ),
          });
        });

        const products = Object.values(grouped);
        const res = await fetch(`${API}/api/products/import`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            products: products.map((p: any) => ({
              product: {
                sku: p.sku,
                name: p.name,
                brand: p.brand,
                category: p.category,
              },
              variants: p.variants,
            })),
          }),
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Import failed");
        setJobId(data.jobId);
      } catch (err: any) {
        setError(err.message);
        setLoading(false);
      }
    };
    reader.readAsText(file);
  }, []);

  useEffect(() => {
    if (!jobId) return;
    const poll = async () => {
      try {
        const res = await fetch(`${API}/api/products/import/job/${jobId}`);
        const data = await res.json();
        setJobStatus(data);
        if (data.state === "completed" || data.state === "failed") {
          setLoading(false);
          setJobId(null);
        }
      } catch {}
    };
    poll();
    const interval = setInterval(poll, 2000);
    return () => clearInterval(interval);
  }, [jobId]);

  const downloadTemplate = () => {
    const csv = `SKU,NAME,UPC,BARCODE,WEIGHT,BRAND,CATEGORY\nPROD-001,Product Name,123456789012,,0.5,Brand,Category`;
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "product-import-template.csv";
    a.click();
  };

  return (
    <div style={s.card}>
      <div style={s.cardHeader}>
        <div>
          <div style={s.cardTitle}>📦 Product Import</div>
          <div style={s.cardSub}>Import products from CSV</div>
        </div>
        <button onClick={downloadTemplate} style={s.linkBtn}>
          ⬇ Template
        </button>
      </div>

      {error && <div style={s.error}>⚠️ {error}</div>}

      {jobStatus?.state === "completed" && jobStatus.result && (
        <div style={s.result}>
          <div style={{ marginBottom: 8, fontWeight: 600 }}>
            ✅ Import Complete
          </div>
          <div style={s.resultGrid}>
            <span style={{ color: "#94a3b8" }}>Created: </span>
            <span style={{ color: "#10b981", fontWeight: 600 }}>
              {jobStatus.result.success}
            </span>
            <span style={{ color: "#94a3b8", marginLeft: 16 }}>Failed: </span>
            <span style={{ color: "#ef4444", fontWeight: 600 }}>
              {jobStatus.result.failed}
            </span>
          </div>
          {jobStatus.result.errors.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 12, color: "#ef4444" }}>
              {jobStatus.result.errors.slice(0, 5).map((e, i) => (
                <div key={i}>
                  <strong>{e.sku}:</strong> {e.error}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {jobStatus?.state === "failed" && (
        <div style={s.error}>❌ Import failed: {jobStatus.failedReason}</div>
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
            <div>
              {jobStatus
                ? `Importing... ${jobStatus.progress || 0}%`
                : "Processing..."}
            </div>
            {jobStatus && (
              <div style={s.progressTrack}>
                <div
                  style={{
                    ...s.progressBar,
                    width: `${jobStatus.progress || 0}%`,
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 24, marginBottom: 8 }}>📁</div>
            <div>Drop CSV here or click to upload</div>
            <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
              Required: SKU, NAME • Optional: UPC, BRAND, CATEGORY, WEIGHT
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
  result: {
    background: "#064e3b33",
    border: "1px solid #065f46",
    borderRadius: 6,
    padding: 12,
    marginBottom: 12,
    fontSize: 13,
    color: "#e2e8f0",
  },
  resultGrid: { fontSize: 13 },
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
  progressTrack: {
    width: "100%",
    maxWidth: 200,
    height: 4,
    background: "#334155",
    borderRadius: 2,
    margin: "8px auto 0",
  },
  progressBar: {
    height: 4,
    background: "#3b82f6",
    borderRadius: 2,
    transition: "width 0.3s",
  },
};
