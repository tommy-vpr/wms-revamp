import { Outlet, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect, createContext, useContext } from "react";
import { WaveControls } from "../components/WaveControls";

const API = "http://localhost:3000";

// ============================================================================
// Event Context (shared SSE events across all pages)
// ============================================================================

export interface EventMessage {
  type: string;
  payload?: Record<string, unknown>;
  timestamp?: string;
  correlationId?: string;
}

interface AppContextType {
  events: EventMessage[];
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used within AppLayout");
  return ctx;
}

// ============================================================================
// Nav Config
// ============================================================================

interface NavSection {
  label: string;
  items: { to: string; label: string; icon: string }[];
}

const navSections: NavSection[] = [
  {
    label: "Operations",
    items: [
      { to: "/orders", label: "Orders", icon: "📦" },
      { to: "/create", label: "Create Order", icon: "➕" },
      { to: "/picking", label: "Picking", icon: "🧺" },
      { to: "/packing", label: "Packing", icon: "📤" },
    ],
  },
  {
    label: "Warehouse",
    items: [{ to: "/inventory", label: "Inventory", icon: "🏭" }],
  },
  {
    label: "System",
    items: [
      { to: "/queues", label: "Queues", icon: "📊" },
      { to: "/events", label: "Events", icon: "📡" },
    ],
  },
];

// ============================================================================
// Layout
// ============================================================================

export function AppLayout() {
  const location = useLocation();
  const [events, setEvents] = useState<EventMessage[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem("sidebarOpen") !== "false";
  });

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem("sidebarOpen", String(sidebarOpen));
  }, [sidebarOpen]);

  // SSE connection
  useEffect(() => {
    const es = new EventSource(`${API}/events`);
    es.onmessage = (e) => {
      const ev = JSON.parse(e.data);
      if (ev.type === "connected") return;
      setEvents((prev) => [ev, ...prev].slice(0, 200));
    };
    es.onerror = () => console.warn("SSE disconnected");
    return () => es.close();
  }, []);

  // Page title from current route
  const pageTitle =
    navSections
      .flatMap((s) => s.items)
      .find((i) => location.pathname.startsWith(i.to))?.label || "Dashboard";

  const contextValue: AppContextType = { events, sidebarOpen, setSidebarOpen };

  return (
    <AppContext.Provider value={contextValue}>
      <div style={styles.app}>
        {/* ── Sidebar ── */}
        <aside style={{ ...styles.sidebar, width: sidebarOpen ? 220 : 60 }}>
          {/* Logo */}
          <div style={styles.sidebarHeader}>
            {sidebarOpen && <span style={styles.logo}>🏭 WMS</span>}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={styles.collapseBtn}
              title={sidebarOpen ? "Collapse" : "Expand"}
            >
              {sidebarOpen ? "◀" : "▶"}
            </button>
          </div>

          {/* Nav */}
          <nav style={styles.sidebarNav}>
            {navSections.map((section) => (
              <div key={section.label} style={{ marginBottom: 8 }}>
                {sidebarOpen && (
                  <div style={styles.sectionLabel}>{section.label}</div>
                )}
                {section.items.map((item) => {
                  const isActive = location.pathname.startsWith(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      style={{
                        ...styles.navItem,
                        ...(isActive ? styles.navItemActive : {}),
                        justifyContent: sidebarOpen ? "flex-start" : "center",
                        padding: sidebarOpen ? "8px 12px" : "10px 0",
                      }}
                      title={sidebarOpen ? undefined : item.label}
                    >
                      <span style={{ fontSize: 16 }}>{item.icon}</span>
                      {sidebarOpen && (
                        <span style={{ marginLeft: 10 }}>{item.label}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Footer */}
          {sidebarOpen && (
            <div style={styles.sidebarFooter}>
              <WaveControls />
            </div>
          )}
        </aside>

        {/* ── Main ── */}
        <div style={{ ...styles.mainWrap, marginLeft: sidebarOpen ? 220 : 60 }}>
          {/* Top Bar */}
          <header style={styles.topBar}>
            <h2 style={styles.pageTitle}>{pageTitle}</h2>
            <div style={styles.topBarRight}>
              <div style={styles.eventDot} title={`${events.length} events`} />
              <span style={{ fontSize: 12, color: "#64748b" }}>
                {events.length} events
              </span>
            </div>
          </header>

          {/* Page Content */}
          <main style={styles.main}>
            <Outlet />
          </main>
        </div>
      </div>
    </AppContext.Provider>
  );
}

// ============================================================================
// Styles
// ============================================================================

const styles: Record<string, React.CSSProperties> = {
  app: {
    background: "#0f172a",
    color: "#e2e8f0",
    minHeight: "100vh",
    width: "100vw",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  sidebar: {
    position: "fixed",
    top: 0,
    left: 0,
    height: "100vh",
    background: "#0f172a",
    borderRight: "1px solid #1e293b",
    display: "flex",
    flexDirection: "column",
    transition: "width 0.2s ease",
    zIndex: 20,
    overflow: "hidden",
  },
  sidebarHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 12px",
    borderBottom: "1px solid #1e293b",
    minHeight: 56,
  },
  logo: { fontSize: 18, fontWeight: 700, whiteSpace: "nowrap" as const },
  collapseBtn: {
    background: "none",
    border: "none",
    color: "#64748b",
    cursor: "pointer",
    fontSize: 12,
    padding: "4px 6px",
    borderRadius: 4,
  },
  sidebarNav: { flex: 1, padding: "12px 8px", overflowY: "auto" as const },
  sectionLabel: {
    fontSize: 10,
    fontWeight: 600,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
    color: "#475569",
    padding: "8px 12px 4px",
    whiteSpace: "nowrap" as const,
  },
  navItem: {
    display: "flex",
    alignItems: "center",
    width: "100%",
    background: "none",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 500,
    whiteSpace: "nowrap" as const,
    marginBottom: 2,
    textDecoration: "none",
    transition: "background 0.15s, color 0.15s",
  },
  navItemActive: { background: "#1e293b", color: "#e2e8f0" },
  sidebarFooter: { padding: 12, borderTop: "1px solid #1e293b" },
  mainWrap: {
    minHeight: "100vh",
    transition: "margin-left 0.2s ease",
  },
  main: {
    padding: 24,
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 24px",
    borderBottom: "1px solid #1e293b",
    background: "#0f172a",
    position: "sticky" as const,
    top: 0,
    zIndex: 10,
    width: "100%",
  },
  pageTitle: { fontSize: 16, fontWeight: 600, margin: 0 },
  topBarRight: { display: "flex", alignItems: "center", gap: 8 },
  eventDot: { width: 8, height: 8, borderRadius: "50%", background: "#10b981" },
};
