import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { LayoutDashboard, Upload, Cpu, ExternalLink } from 'lucide-react';
import DashboardPage from './pages/DashboardPage';
import UploadPage from './pages/UploadPage';
import DocumentDetailPage from './pages/DocumentDetailPage';
import './index.css';

const Navbar: React.FC = () => (
  <nav className="navbar">
    <div className="navbar-brand">
      <Cpu size={22} className="brand-icon" />
      <span className="brand-name">DocFlow</span>
      <span className="brand-tagline">Async Processing</span>
    </div>
    <div className="navbar-links">
      <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} id="nav-dashboard">
        <LayoutDashboard size={16} /> Dashboard
      </NavLink>
      <NavLink to="/upload" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} id="nav-upload">
        <Upload size={16} /> Upload
      </NavLink>
    </div>
    <a
      href="https://github.com"
      target="_blank"
      rel="noopener noreferrer"
      className="navbar-github"
      id="nav-github"
    >
      <ExternalLink size={18} />
    </a>
  </nav>
);

const App: React.FC = () => (
  <BrowserRouter>
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/documents/:id" element={<DocumentDetailPage />} />
        </Routes>
      </main>
    </div>
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: 'var(--surface-2)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border)',
        },
        success: { iconTheme: { primary: 'var(--clr-completed)', secondary: '#fff' } },
        error: { iconTheme: { primary: 'var(--clr-failed)', secondary: '#fff' } },
      }}
    />
  </BrowserRouter>
);

export default App;
