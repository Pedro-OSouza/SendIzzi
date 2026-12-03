interface DestinationFolderCardProps {
  uploadDir: string;
  isUpdating: boolean;
  error: string | null;
  onSelectFolder: () => void;
}

export function DestinationFolderCard({
  uploadDir,
  isUpdating,
  error,
  onSelectFolder,
}: DestinationFolderCardProps) {
  return (
    <section style={styles.card}>
      <div style={styles.headerRow}>
        <span style={styles.label}>Pasta de destino</span>
        <button
          type="button"
          style={styles.button}
          onClick={onSelectFolder}
          disabled={isUpdating}
        >
          {isUpdating ? "Salvando..." : "Alterar pasta"}
        </button>
      </div>

      <p style={styles.pathText} title={uploadDir}>
        {uploadDir || "Carregando..."}
      </p>

      {error && <p style={styles.errorText}>{error}</p>}
    </section>
  );
}

const styles = {
  card: {
    width: "100%",
    maxWidth: "420px",
    marginTop: "1rem",
    padding: "1rem 1.25rem",
    backgroundColor: "#181825",
    borderRadius: "12px",
    border: "1px solid #313244",
    boxSizing: "border-box" as const,
  },
  headerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "0.5rem",
    gap: "0.75rem",
  },
  label: {
    fontSize: "0.85rem",
    fontWeight: 600,
    color: "#89b4fa",
  },
  button: {
    backgroundColor: "#313244",
    color: "#cdd6f4",
    border: "1px solid #45475a",
    borderRadius: "8px",
    padding: "0.4rem 0.75rem",
    fontSize: "0.8rem",
    cursor: "pointer",
  },
  pathText: {
    margin: 0,
    fontSize: "0.82rem",
    color: "#a6adc8",
    wordBreak: "break-all" as const,
    textAlign: "left" as const,
  },
  errorText: {
    margin: "0.5rem 0 0 0",
    fontSize: "0.8rem",
    color: "#f38ba8",
    textAlign: "left" as const,
  },
};
