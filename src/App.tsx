import { useEffect, useState } from 'react';
import { PortfolioHub } from './components/PortfolioHub.tsx';
import type { ModuleId } from './data/modules.ts';
import { CaseFileModule } from './modules/case-file/CaseFileModule.tsx';
import { CellarControlsModule } from './modules/cellar-controls/CellarControlsModule.tsx';
import { GoLiveModule } from './modules/go-live/GoLiveModule.tsx';
import { IntegrationModule } from './modules/integration/IntegrationModule.tsx';
import { JourneyQaModule } from './modules/journey-qa/JourneyQaModule.tsx';
import { OpsKpiModule } from './modules/ops-kpi/OpsKpiModule.tsx';
import { PlannerModule } from './modules/planner/PlannerModule.tsx';

const VALID_IDS = new Set<ModuleId>([
  'portfolio',
  'case-file',
  'go-live',
  'integration',
  'ops-kpi',
  'planner',
  'journey-qa',
  'cellar-controls',
]);

function readModuleFromHash(): ModuleId {
  const raw = window.location.hash.replace(/^#\/?/, '') as ModuleId;
  return VALID_IDS.has(raw) ? raw : 'portfolio';
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>(() => readModuleFromHash());

  useEffect(() => {
    const onHashChange = () => {
      setActiveModule(readModuleFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: ModuleId) => {
    window.location.hash = next === 'portfolio' ? '' : `#/${next}`;
    setActiveModule(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const back = () => navigate('portfolio');

  switch (activeModule) {
    case 'case-file':
      return <CaseFileModule onBackToPortfolio={back} />;
    case 'go-live':
      return <GoLiveModule onBackToPortfolio={back} />;
    case 'integration':
      return <IntegrationModule onBackToPortfolio={back} />;
    case 'ops-kpi':
      return <OpsKpiModule onBackToPortfolio={back} />;
    case 'planner':
      return <PlannerModule onBackToPortfolio={back} />;
    case 'journey-qa':
      return <JourneyQaModule onBackToPortfolio={back} />;
    case 'cellar-controls':
      return <CellarControlsModule onBackToPortfolio={back} />;
    default:
      return <PortfolioHub onLaunchModule={(id) => navigate(id)} />;
  }
}
