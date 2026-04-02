import React, { useState } from "react";
import api from "../services/api";

async function downloadFile(url, filename) {
  const resp = await api.get(url, { responseType: "blob" });
  const blob = new Blob([resp.data]);
  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(link.href);
}

export default function Relatorios() {
  const [loading, setLoading] = useState(false);

  const run = async (fn) => {
    try {
      setLoading(true);
      await fn();
    } catch (e) {
      console.error(e);
      alert("Erro ao gerar relatório.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.title}>Relatórios</h1>
        <p style={styles.subtitle}>
          Exportação de dados do sistema
        </p>
      </div>

      <div style={styles.grid}>
        {/* CARD MEMBROS */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Membros</h2>
          <p style={styles.cardText}>
            Exporte o cadastro completo de membros.
          </p>

          <button
            style={styles.primaryButton}
            disabled={loading}
            onClick={() =>
              run(() =>
                downloadFile(
                  "/export/membros?format=xlsx",
                  "membros.xlsx"
                )
              )
            }
          >
            Exportar XLSX
          </button>
        </div>

        {/* CARD LIVROS */}
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Livros</h2>
          <p style={styles.cardText}>
            Exporte o catálogo completo de livros.
          </p>

          <button
            style={styles.primaryButton}
            disabled={loading}
            onClick={() =>
              run(() =>
                downloadFile(
                  "/export/livros?format=xlsx",
                  "livros.xlsx"
                )
              )
            }
          >
            Exportar XLSX
          </button>
        </div>
      </div>

      {loading && (
        <div style={styles.loading}>
          Gerando arquivo, aguarde…
        </div>
      )}
    </div>
  );
}

/* 🎨 ESTILOS PADRÃO DO SISTEMA */
const styles = {
  page: {
    padding: "32px",
    maxWidth: "1200px",
    margin: "0 auto",
  },
  header: {
    marginBottom: "24px",
  },
  title: {
    fontSize: "28px",
    fontWeight: "700",
    color: "#1B5E4E",
    marginBottom: "4px",
  },
  subtitle: {
    fontSize: "14px",
    color: "#64748b",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "16px",
  },
  card: {
    background: "#ffffff",
    borderRadius: "14px",
    padding: "20px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.06)",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  cardTitle: {
    fontSize: "18px",
    fontWeight: "600",
    color: "#1B5E4E",
  },
  cardText: {
    fontSize: "14px",
    color: "#64748b",
    flexGrow: 1,
  },
  primaryButton: {
    padding: "12px 18px",
    borderRadius: "10px",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "600",
    color: "#ffffff",
    background: "linear-gradient(135deg, #1B5E4E, #2B8A7B)",
    transition: "all .2s ease",
  },
  loading: {
    marginTop: "20px",
    fontSize: "14px",
    color: "#64748b",
  },
};
