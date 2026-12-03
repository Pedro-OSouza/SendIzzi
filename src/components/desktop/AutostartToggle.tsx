interface AutostartToggleProps {
  enabled: boolean;
  isLoading: boolean;
  error: string | null;
  onToggle: () => void;
}

export function AutostartToggle({
  enabled,
  isLoading,
  error,
  onToggle,
}: AutostartToggleProps) {
  return (
    <section style={styles.card}>
      <div style={styles.row}>
        <div style={styles.textGroup}>
          <span style={styles.title}>Iniciar com o sistema</span>
          <span style={styles.subtitle}>
            Mantém o SendIzzi disponível em segundo plano na bandeja
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={onToggle}
          disabled={isLoading}
          style={{
            ...styles.switchTrack,
            backgroundColor: enabled ? "#a6e3a1" : "#45475a",
            opacity: isLoading ? 0.6 : 1,
          }}
        >
          <span
            style={{
              ...styles.switchThumb,
              transform: enabled ? "translateX(20px)" : "translateX(0)",
            }}
          />
        </button>
      </div>

      {error && <p style={styles.errorText}>{error}</p>}
    </section>
  );
}

const styles = {
  card: {
    width: "100%",
    maxWidth: "420px",
    marginTop: "0.75rem",
    padding: "0.9rem 1.25rem",
    backgroundColor: "#181825",
    borderRadius: "12px",
    border: "1px solid #313244",
    boxSizing: "border-box" as const,
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "1rem",
  },
  textGroup: {
    display: "flex",
    flexDirection: "column" as const,
    textAlign: "left" as const,
    gap: "0.2rem",
  },
  title: {
    fontSize: "0.85rem",
    fontWeight: 600,
    color: "#cdd6f4",
  },
  subtitle: {
    fontSize: "0.75rem",
    color: "#a6adc8",
  },
  switchTrack: {
    position: "relative" as const,
    width: "44px",
    height: "24px",
    borderRadius: "999px",
    border: "none",
    padding: "2px",
    cursor: "pointer",
    flexShrink: 0,
    transition: "background-color 0.2s ease",
  },
  switchThumb: {
    display: "block",
    width: "20px",
    height: "20px",
    borderRadius: "50%",
    backgroundColor: "#11111b",
    transition: "transform 0.2s ease",
  },
  errorText: {
    margin: "0.5rem 0 0 0",
    fontSize: "0.8rem",
    color: "#f38ba8",
    textAlign: "left" as const,
  },
};
