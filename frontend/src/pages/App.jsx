import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Relatorios from "./pages/Relatorios";

// Se você já tem outras páginas, importe aqui e adicione nas rotas.
// Exemplo:
// import Dashboard from "./pages/Dashboard";
// import Membros from "./pages/Membros";
// import Livros from "./pages/Livros";

import Sidebar from "./components/Sidebar";

export default function App() {
  return (
    <Router>
      <div style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />

        <main style={{ flex: 1 }}>
          <Routes>
            {/* Ajuste a home conforme seu projeto */}
            <Route path="/" element={<Navigate to="/relatorios" replace />} />

            {/* Relatórios (Exportação) */}
            <Route path="/relatorios" element={<Relatorios />} />

            {/* Outras rotas (descomente e ajuste conforme suas páginas) */}
            {/*
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/membros" element={<Membros />} />
            <Route path="/livros" element={<Livros />} />
            */}
          </Routes>
        </main>
      </div>
    </Router>
  );
}
