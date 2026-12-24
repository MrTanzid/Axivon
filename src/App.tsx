import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ScrollToTop } from './components/ScrollToTop';
import { SmoothScroll } from './components/SmoothScroll';
import { AppProvider, useApp } from './data/AppContext';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { TermsOfServicePage } from './pages/TermsOfServicePage';
import { CookiePolicyPage } from './pages/CookiePolicyPage';
import { DisclaimerPage } from './pages/DisclaimerPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SignInPage } from './pages/SignInPage';
import { SignUpPage } from './pages/SignUpPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PricingPage } from './pages/PricingPage';
import { BillingStatusPage } from './pages/BillingStatusPage';
import { isAdminEmail } from './data/adminData';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AccountsPage = lazy(() => import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })));
const AccountFormPage = lazy(() => import('./pages/AccountFormPage').then((m) => ({ default: m.AccountFormPage })));
const AccountOverviewPage = lazy(() => import('./pages/AccountOverviewPage').then((m) => ({ default: m.AccountOverviewPage })));
const TradesPage = lazy(() => import('./pages/TradesPage').then((m) => ({ default: m.TradesPage })));
const TradeFormPage = lazy(() => import('./pages/TradeFormPage').then((m) => ({ default: m.TradeFormPage })));
const TradeDetailPage = lazy(() => import('./pages/TradeDetailPage').then((m) => ({ default: m.TradeDetailPage })));
const ImportPage = lazy(() => import('./pages/ImportPage').then((m) => ({ default: m.ImportPage })));
const ImportDetailPage = lazy(() => import('./pages/ImportDetailPage').then((m) => ({ default: m.ImportDetailPage })));
const EconomicCalendarPage = lazy(() => import('./pages/EconomicCalendarPage').then((m) => ({ default: m.EconomicCalendarPage })));
const ChartsPage = lazy(() => import('./pages/ChartsPage').then((m) => ({ default: m.ChartsPage })));
const StrategiesPage = lazy(() => import('./pages/StrategiesPage').then((m) => ({ default: m.StrategiesPage })));
const JournalPage = lazy(() => import('./pages/JournalPage').then((m) => ({ default: m.JournalPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const BillingPage = lazy(() => import('./pages/BillingPage').then((m) => ({ default: m.BillingPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function AuthLoadingScreen() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-secondary)' }}
    >
      <div className="flex items-center gap-3 text-sm">
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
        <span>Syncing your workspace...</span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = useApp();
  if (authLoading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/sign-in" replace />;
  return (
    <AppShell>
      <Suspense fallback={<AuthLoadingScreen />}>{children}</Suspense>
    </AppShell>
  );
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = useApp();
  if (authLoading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/sign-in" replace />;
  if (!isAdminEmail(user.email)) return <Navigate to="/app/dashboard" replace />;
  return (
    <AppShell>
      <Suspense fallback={<AuthLoadingScreen />}>{children}</Suspense>
    </AppShell>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <ScrollToTop />
          <SmoothScroll />
          <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/features" element={<Navigate to="/#how-it-works" replace />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/billing/success" element={<BillingStatusPage outcome="success" />} />
          <Route path="/billing/failed" element={<BillingStatusPage outcome="failed" />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<Navigate to="/#faq" replace />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-service" element={<TermsOfServicePage />} />
          <Route path="/cookie-policy" element={<CookiePolicyPage />} />
          <Route path="/disclaimer" element={<DisclaimerPage />} />

          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />

          <Route path="/app/onboarding" element={<Navigate to="/app/dashboard" replace />} />
          <Route path="/app/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/app/accounts" element={<ProtectedRoute><AccountsPage /></ProtectedRoute>} />
          <Route path="/app/accounts/new" element={<ProtectedRoute><AccountFormPage /></ProtectedRoute>} />
          <Route path="/app/accounts/:id" element={<ProtectedRoute><AccountOverviewPage /></ProtectedRoute>} />
          <Route path="/app/accounts/:id/edit" element={<ProtectedRoute><AccountFormPage /></ProtectedRoute>} />
          <Route path="/app/trades" element={<ProtectedRoute><TradesPage /></ProtectedRoute>} />
          <Route path="/app/trades/new" element={<ProtectedRoute><TradeFormPage /></ProtectedRoute>} />
          <Route path="/app/trades/:id" element={<ProtectedRoute><TradeDetailPage /></ProtectedRoute>} />
          <Route path="/app/trades/:id/edit" element={<ProtectedRoute><TradeFormPage /></ProtectedRoute>} />
          <Route path="/app/import" element={<ProtectedRoute><ImportPage /></ProtectedRoute>} />
          <Route path="/app/import/:id" element={<ProtectedRoute><ImportDetailPage /></ProtectedRoute>} />
          <Route path="/app/analytics" element={<Navigate to="/app/dashboard" replace />} />
          <Route path="/app/economic-calendar" element={<ProtectedRoute><EconomicCalendarPage /></ProtectedRoute>} />
          <Route path="/app/charts" element={<ProtectedRoute><ChartsPage /></ProtectedRoute>} />
          <Route path="/app/calendar" element={<Navigate to="/app/trades" replace />} />
          <Route path="/app/strategies" element={<ProtectedRoute><StrategiesPage /></ProtectedRoute>} />
          <Route path="/app/journal" element={<ProtectedRoute><JournalPage /></ProtectedRoute>} />
          <Route path="/app/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
          <Route path="/app/settings/profile" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/app/settings/preferences" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/app/settings/data" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/app/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
          <Route path="/app/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />

          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </AppErrorBoundary>
  );
}

export default App;
