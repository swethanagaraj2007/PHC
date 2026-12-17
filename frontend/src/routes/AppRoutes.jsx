import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../layout/MainLayout.jsx';
import AuthService from '../services/AuthService.js';

const Login = lazy(() => import('../pages/Login.jsx'));
const Dashboard = lazy(() => import('../pages/Dashboard.jsx'));
const Patients = lazy(() => import('../pages/Patients.jsx'));
const PatientDetails = lazy(() => import('../pages/PatientDetails.jsx'));
const Doctors = lazy(() => import('../pages/Doctors.jsx'));
const Appointments = lazy(() => import('../pages/Appointments.jsx'));
const TodaysQueue = lazy(() => import('../pages/TodaysQueue.jsx'));
const VitalsQueue = lazy(() => import('../pages/VitalsQueue.jsx'));
const ConsultationQueue = lazy(() => import('../pages/ConsultationQueue.jsx'));
const FollowUps = lazy(() => import('../pages/FollowUps.jsx'));
const Investigations = lazy(() => import('../pages/Investigations.jsx'));
const StaffAccounts = lazy(() => import('../pages/StaffAccounts.jsx'));

function PageFallback() {
  return <div className="p-5 text-center text-secondary small">Loading view...</div>;
}

function ProtectedShell() {
  return AuthService.isAuthenticated() ? <MainLayout /> : <Navigate to="/login" replace />;
}

function RoleGate({ allowed, children }) {
  const role = AuthService.getRole();
  if (!role || !allowed.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route
          path="/"
          element={<Navigate to={AuthService.isAuthenticated() ? '/dashboard' : '/login'} replace />}
        />
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/patients" element={<Patients />} />
          <Route path="/patients/:id" element={<PatientDetails />} />
          <Route path="/follow-ups" element={<FollowUps />} />
          <Route
            path="/investigations"
            element={
              <RoleGate allowed={['DOCTOR', 'NURSE']}>
                <Investigations />
              </RoleGate>
            }
          />
          <Route
            path="/doctors"
            element={
              <RoleGate allowed={['ADMIN', 'DOCTOR']}>
                <Doctors />
              </RoleGate>
            }
          />
          <Route
            path="/appointments"
            element={
              <RoleGate allowed={['ADMIN']}>
                <Appointments />
              </RoleGate>
            }
          />
          <Route
            path="/staff"
            element={
              <RoleGate allowed={['ADMIN']}>
                <StaffAccounts />
              </RoleGate>
            }
          />
          <Route
            path="/queue/today"
            element={
              <RoleGate allowed={['ADMIN', 'DOCTOR']}>
                <TodaysQueue />
              </RoleGate>
            }
          />
          <Route
            path="/queue/vitals"
            element={
              <RoleGate allowed={['NURSE']}>
                <VitalsQueue />
              </RoleGate>
            }
          />
          <Route
            path="/queue/consultation"
            element={
              <RoleGate allowed={['DOCTOR']}>
                <ConsultationQueue />
              </RoleGate>
            }
          />
        </Route>

        <Route
          path="*"
          element={<Navigate to={AuthService.isAuthenticated() ? '/dashboard' : '/login'} replace />}
        />
      </Routes>
    </Suspense>
  );
}
