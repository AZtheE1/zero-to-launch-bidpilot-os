import { AppProvider } from './lib/appContext.tsx';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { ArchitecturePage } from './pages/ArchitecturePage.tsx';
import { AuditPage } from './pages/AuditPage.tsx';
import { BudgetPage } from './pages/BudgetPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DataPage } from './pages/DataPage.tsx';
import { PitchDeckPage, PresentationPage } from './pages/DeckPages.tsx';
import { DocsPage } from './pages/DocsPage.tsx';
import { DraftsPage } from './pages/DraftsPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { IntakePage } from './pages/IntakePage.tsx';
import { KnowledgePage } from './pages/KnowledgePage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { OpportunitiesPage } from './pages/OpportunitiesPage.tsx';
import { RoleActivationPage } from './pages/RoleActivationPage.tsx';
import { SecurityPage } from './pages/SecurityPage.tsx';
import { TrackerPage } from './pages/TrackerPage.tsx';

function RouteSwitch() {
  const { path } = useRouter();
  const clean = path !== '/' && path.endsWith('/') ? path.slice(0, -1) : path;

  switch (clean) {
    case '/':
      return <LandingPage />;
    case '/app':
      return <DashboardPage />;
    case '/app/intake':
      return <IntakePage />;
    case '/app/opportunities':
      return <OpportunitiesPage />;
    case '/app/drafts':
      return <DraftsPage />;
    case '/app/knowledge':
      return <KnowledgePage />;
    case '/app/budget':
      return <BudgetPage />;
    case '/app/tracker':
      return <TrackerPage />;
    case '/app/analytics':
      return <AnalyticsPage />;
    case '/features':
      return <FeaturesPage />;
    case '/demo-user':
      return <RoleActivationPage targetRole="reviewer" />;
    case '/demo-admin':
      return <RoleActivationPage targetRole="admin" />;
    case '/admin':
      return <AdminPage />;
    case '/data':
      return <DataPage />;
    case '/security':
      return <SecurityPage />;
    case '/architecture':
      return <ArchitecturePage />;
    case '/presentation':
      return <PresentationPage />;
    case '/pitchdeck':
      return <PitchDeckPage />;
    case '/audit':
      return <AuditPage />;
    case '/docs':
      return <DocsPage />;
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <RouterProvider>
      <AppProvider>
        <RouteSwitch />
      </AppProvider>
    </RouterProvider>
  );
}
