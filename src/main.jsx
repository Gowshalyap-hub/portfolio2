import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import EngineTestPage from './components/EngineTestPage.jsx';
import Phase4B1TestPage from './components/Phase4B1TestPage.jsx';
import AboutMeWorldTestPage from './components/AboutMeWorldTestPage.jsx';
import './index.css';

const isAboutMeV2 =
  typeof window !== 'undefined' &&
  (window.location.search.includes('about-me-v2=1') ||
    window.location.hash === '#about-me-v2');

const isEngineTest =
  typeof window !== 'undefined' &&
  (window.location.search.includes('engine-test=1') ||
    window.location.hash === '#engine-test');

const isPhase4B1 =
  typeof window !== 'undefined' &&
  (window.location.search.includes('phase4b1=1') ||
    window.location.hash === '#phase4b1');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isAboutMeV2 ? (
      <AboutMeWorldTestPage />
    ) : isPhase4B1 ? (
      <Phase4B1TestPage />
    ) : isEngineTest ? (
      <EngineTestPage />
    ) : (
      <App />
    )}
  </React.StrictMode>
);
