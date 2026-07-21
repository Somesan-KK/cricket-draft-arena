import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { IntroPage } from './pages/IntroPage';
import { HomeHubPage } from './pages/HomeHubPage';
import { GameModesPage } from './pages/GameModesPage';
import { AppShell } from './components/layout/AppShell';
import { PageTransition } from './components/layout/PageTransition';

function App() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={
            <PageTransition>
              <IntroPage />
            </PageTransition>
          }
        />
        <Route element={<AppShell />}>
          <Route
            path="/hub"
            element={
              <PageTransition>
                <HomeHubPage />
              </PageTransition>
            }
          />
          <Route
            path="/modes"
            element={
              <PageTransition>
                <GameModesPage />
              </PageTransition>
            }
          />
        </Route>
      </Routes>
    </AnimatePresence>
  );
}

export default App;
