import { DeenPage } from './features/deen/DeenPage';
import { StudyPage } from './features/study/StudyPage';
import { PlanHub } from './features/plan/PlanHub';
import { RoutinePage } from './features/routine/RoutinePage';
import { TipsPage } from './features/tips/TipsPage';
import { SleepPage } from './features/wellbeing/SleepPage';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider, useStore } from './state/store';
import { ToastProvider } from './state/toast';
import { BrandDefs } from './components/ui';
import { AuthPage } from './features/auth/AuthPage';
import { Onboarding } from './features/onboarding/Onboarding';
import { Shell } from './features/Shell';
import { Today } from './features/today/Today';
import { Diary } from './features/diary/Diary';
import { PlanPage } from './features/plan/PlanPage';
import { GoalsPage } from './features/goals/GoalsPage';
import { Insights } from './features/insights/Insights';
import { Money } from './features/money/Money';
import { RemindersPage } from './features/reminders/RemindersPage';
import { ProfilePage } from './features/profile/ProfilePage';

function Routed() {
  const { status, data } = useStore();
  if (status === 'loading') return <div className="boot"><img src="/brand/nudge-banner.webp" alt="Nüdge" width={1200} height={600} /></div>;

  if (status === 'guest') {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (!data.profile) {
    return (
      <Routes>
        <Route path="/welcome" element={<Onboarding />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Today />} />
        <Route path="diary" element={<Diary />} />
        <Route path="plan" element={<PlanHub />} />
        <Route path="plan/food" element={<PlanPage />} />
        <Route path="routine" element={<RoutinePage />} />
        <Route path="tips" element={<TipsPage />} />
        <Route path="sleep" element={<SleepPage />} />
        <Route path="goals" element={<GoalsPage />} />
        <Route path="insights" element={<Insights />} />
        <Route path="money" element={<Money />} />
        <Route path="deen" element={<DeenPage />} />
        <Route path="study" element={<StudyPage />} />
        <Route path="reminders" element={<RemindersPage />} />
        <Route path="me" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ToastProvider>
      <BrandDefs />
      <StoreProvider>
        <BrowserRouter>
          <Routed />
        </BrowserRouter>
      </StoreProvider>
    </ToastProvider>
  );
}
