import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './auth/RequireAuth';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';

const Transactions = lazy(() => import('./pages/Transactions'));
const Categories = lazy(() => import('./pages/Categories'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Month = lazy(() => import('./pages/Month'));
const TagPage = lazy(() => import('./pages/TagPage'));
const TagsSettings = lazy(() => import('./pages/TagsSettings'));
const Settings = lazy(() => import('./pages/Settings'));
const LedgersSettings = lazy(() => import('./pages/LedgersSettings'));
const WhitelistSettings = lazy(() => import('./pages/WhitelistSettings'));
const RecurringSettings = lazy(() => import('./pages/RecurringSettings'));
const Login = lazy(() => import('./pages/Login'));
const NotFound = lazy(() => import('./pages/NotFound'));

const LoadingFallback: React.FC = () => (
  <div className="page">
    <div className="empty-box">載入中...</div>
  </div>
);

export const AppRoutes: React.FC = () => (
  <Suspense fallback={<LoadingFallback />}>
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/month" element={<Month />} />
          <Route path="/month/tags/:tagId" element={<TagPage />} />
          <Route path="/charts" element={<Navigate to="/month" replace />} />
          <Route path="/budgets" element={<Navigate to="/month" replace />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/budgets" element={<Budgets />} />
          <Route path="/settings/categories" element={<Categories />} />
          <Route path="/settings/tags" element={<TagsSettings />} />
          <Route path="/settings/ledgers" element={<LedgersSettings />} />
          <Route path="/settings/whitelist" element={<WhitelistSettings />} />
          <Route path="/settings/recurring" element={<RecurringSettings />} />
          <Route path="/categories" element={<Navigate to="/settings/categories" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
      <Route path="/login" element={<Login />} />
    </Routes>
  </Suspense>
);
