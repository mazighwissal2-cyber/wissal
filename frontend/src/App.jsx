import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdherentsPage from './pages/AdherentsPage';
import DossiersPage from './pages/DossiersPage';
import DoctorsPage from './pages/DoctorsPage';
import RendezVousPage from './pages/RendezVousPage';
import ResultatsPage from './pages/ResultatsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard"   element={<DashboardPage />} />
            <Route path="/adherents"   element={<AdherentsPage />} />
            <Route path="/dossiers"    element={<DossiersPage />} />
            <Route path="/doctors"     element={<DoctorsPage />} />
            <Route path="/rendez-vous" element={<RendezVousPage />} />
            <Route path="/resultats"   element={<ResultatsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
