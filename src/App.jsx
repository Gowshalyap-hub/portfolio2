import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  ArrowRight,
  X,
  MapPin,
  User,
  Briefcase,
  Cpu,
  Trophy,
  Mail,
} from 'lucide-react';
import { DESTINATIONS, PROFILE, TRANSPORTS } from './data/portfolioData';
import { resolveJourneyRoute } from './data/journeyRoutes';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import GlobeCanvas from './components/globe/GlobeCanvas';
import NativeWorldViewport from './components/NativeWorldViewport';
import { createAboutMeWorld } from './worlds/aboutMeWorld/createAboutMeWorld';
import { createProjectsWorld } from './worlds/projectsWorld/createProjectsWorld';
import TransportSelector from './components/TransportSelector';
import AirplaneHud from './components/hud/AirplaneHud';
import HelicopterHud from './components/hud/HelicopterHud';
import CarHud from './components/hud/CarHud';
import BusHud from './components/hud/BusHud';
import TrainHud from './components/hud/TrainHud';
import ShipHud from './components/hud/ShipHud';
import AboutMeHud from './components/hud/AboutMeHud';
import ProjectsHud from './components/hud/ProjectsHud';
import DestinationPanel from './components/hud/DestinationPanel';

const DEST_ICONS = {
  origin: User,
  'innovation-island': Briefcase,
  'tech-city': Cpu,
  'achievement-mountain': Trophy,
  'connection-harbour': Mail,
};

const TRANSPORT_BLURBS = {
  airplane: 'High-altitude jetliner cruising above the clouds.',
  train: 'Express rail gliding smoothly across continental tracks.',
  car: 'Coastal grand tourer built for open scenic highways.',
  bus: 'Panorama sky coach for guided sightseeing loops.',
  helicopter: 'Aerial rotorcraft hovering with 360° terrain views.',
  ship: 'Ocean horizon cruiser sailing across deep blue seas.',
};

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const [selectedTransport, setSelectedTransport] = useState(TRANSPORTS[0]); // Airplane default
  const [worldMode, setWorldMode] = useState('landing'); // landing, transition, transport, destination, or final transport landing
  const [activeDestId, setActiveDestId] = useState(null);
  const [phaseNotice, setPhaseNotice] = useState(null);

  // Phase 2 Airplane World States
  const [flightMode, setFlightMode] = useState('auto'); // 'auto' | 'manual'
  const [cameraView, setCameraView] = useState('chase'); // 'chase' | 'side' | 'wing' | 'aerial' | 'cockpit'
  const [autoCycleCamera, setAutoCycleCamera] = useState(true);
  const [targetDestination, setTargetDestination] = useState(DESTINATIONS[0]);
  const [arrivedDestination, setArrivedDestination] = useState(null);
  const [airplaneLanded, setAirplaneLanded] = useState(false);
  const [skipSignal, setSkipSignal] = useState(0);
  const [isAboutMeInfoOpen, setIsAboutMeInfoOpen] = useState(false);
  const [aboutMeZone, setAboutMeZone] = useState(null);
  const [aboutMeDistrict, setAboutMeDistrict] = useState('aerial');
  const [aboutMeDebugMeta, setAboutMeDebugMeta] = useState({
    factory: 'createAboutMeWorld',
    backend: 'initializing',
  });
  const aboutMeControllerRef = useRef(null);
  const pendingAboutIslandFocusRef = useRef(null);
  const pendingAboutIslandArrivalRef = useRef(null);
  const pendingAirplaneJourneyRef = useRef(false);
  const pendingHelicopterJourneyRef = useRef(false);
  const pendingSurfaceArrivalRef = useRef(null);
  const [isProjectsInfoOpen, setIsProjectsInfoOpen] = useState(false);
  const [projectsZone, setProjectsZone] = useState(null);
  const [projectsDistrict, setProjectsDistrict] = useState('aerial');
  const projectsControllerRef = useRef(null);
  const [telemetry, setTelemetry] = useState({
    speedKnots: 350,
    altitudeFt: 13200,
    phase: 'Takeoff',
  });

  const touchControlsRef = useRef({ steer: 0, pitch: 0, throttleDelta: 0 });
  const transitionTimerRef = useRef(null);
  const targetDestinationRef = useRef(targetDestination);
  targetDestinationRef.current = targetDestination;
  const airplaneRuntimeOptionsRef = useRef(null);
  const airplaneFinalApproachOptionsRef = useRef(null);
  const helicopterRuntimeOptionsRef = useRef(null);
  const helicopterFinalApproachOptionsRef = useRef(null);

  useEffect(() => {
    if (!phaseNotice) return undefined;
    const timer = setTimeout(() => setPhaseNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [phaseNotice]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const handleAirplaneArrival = useCallback(() => {
    setAirplaneLanded(true);
    setArrivedDestination(targetDestinationRef.current);
    setAboutMeDistrict('airport-runway');
  }, []);

  airplaneRuntimeOptionsRef.current = {
    flightMode,
    cameraView,
    autoCycleCamera,
    touchControlsRef,
    reducedMotion,
    onTelemetryUpdate: setTelemetry,
    onCameraCycleChange: setCameraView,
    onArriveDestination: handleAirplaneArrival,
  };

  useEffect(() => {
    if (worldMode !== 'airplane-island') return;
    aboutMeControllerRef.current?.setAirplaneFlightMode(flightMode);
    aboutMeControllerRef.current?.setAirplaneCameraView(cameraView);
    aboutMeControllerRef.current?.setAirplaneAutoCycle(autoCycleCamera);
  }, [autoCycleCamera, cameraView, flightMode, worldMode]);

  useEffect(() => {
    if (worldMode !== 'helicopter-island') return;
    aboutMeControllerRef.current?.setHelicopterFlightMode(flightMode);
    aboutMeControllerRef.current?.setHelicopterCameraView(cameraView);
    aboutMeControllerRef.current?.setHelicopterAutoCycle(autoCycleCamera);
  }, [autoCycleCamera, cameraView, flightMode, worldMode]);

  const enterTravelWorld = useCallback(
    (mode, initialDest = DESTINATIONS[0]) => {
      setTargetDestination(initialDest);
      setArrivedDestination(null);
      setAirplaneLanded(false);
      pendingAboutIslandArrivalRef.current = null;
      pendingAirplaneJourneyRef.current = false;
      pendingHelicopterJourneyRef.current = false;
      airplaneFinalApproachOptionsRef.current = null;
      helicopterFinalApproachOptionsRef.current = null;
      setFlightMode('auto');
      setCameraView('chase');
      setAutoCycleCamera(true);
      setSkipSignal(0);
      setPhaseNotice(null);

      if (reducedMotion) {
        setWorldMode(mode);
        return;
      }

      setWorldMode('transition');
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        setWorldMode(mode);
      }, 850);
    },
    [reducedMotion]
  );

  const handleAirplaneFinalApproach = useCallback((flightSnapshot) => {
    airplaneFinalApproachOptionsRef.current = {
      ...airplaneRuntimeOptionsRef.current,
      startingSpeed: flightSnapshot?.speed,
    };
    pendingAirplaneJourneyRef.current = true;
    setArrivedDestination(null);
    setAirplaneLanded(false);
    setAboutMeDistrict('airport-runway');

    if (reducedMotion) {
      setWorldMode('airplane-island');
      return;
    }

    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    setWorldMode('transition');
    transitionTimerRef.current = setTimeout(() => {
      setWorldMode('airplane-island');
    }, 850);
  }, [reducedMotion]);

  const handleHelicopterFinalApproach = useCallback((flightSnapshot) => {
    helicopterFinalApproachOptionsRef.current = {
      ...helicopterRuntimeOptionsRef.current,
      startingPose: flightSnapshot,
    };
    pendingHelicopterJourneyRef.current = true;
    pendingAboutIslandArrivalRef.current = null;
    pendingAboutIslandFocusRef.current = null;
    setArrivedDestination(null);
    setAboutMeDistrict('helipad');

    if (reducedMotion) {
      setWorldMode('helicopter-island');
      return;
    }

    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    setWorldMode('transition');
    transitionTimerRef.current = setTimeout(() => {
      setWorldMode('helicopter-island');
    }, 850);
  }, [reducedMotion]);

  const beginSurfaceIslandArrival = useCallback(
    (type, districtId) => {
      pendingAboutIslandArrivalRef.current = null;
      pendingAboutIslandFocusRef.current = null;
      setArrivedDestination(null);
      setAboutMeDistrict(districtId);

      if (type !== 'car' && aboutMeControllerRef.current) {
        pendingSurfaceArrivalRef.current = null;
        const arrivalOpts = {
          reducedMotion,
          onArriveDestination: () => setArrivedDestination(targetDestinationRef.current),
        };
        if (type === 'bus') aboutMeControllerRef.current.startBusArrival(arrivalOpts);
        else if (type === 'train') aboutMeControllerRef.current.startTrainArrival(arrivalOpts);
        else if (type === 'ship') aboutMeControllerRef.current.startShipArrival(arrivalOpts);
        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        setWorldMode('about-me');
        return;
      }

      pendingSurfaceArrivalRef.current = type;

      if (reducedMotion || type !== 'car') {
        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        setWorldMode('about-me');
        return;
      }
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      setWorldMode('transition');
      transitionTimerRef.current = setTimeout(() => {
        setWorldMode('about-me');
      }, 650);
    },
    [reducedMotion]
  );

  const handleCarFinalApproach = useCallback(() => beginSurfaceIslandArrival('car', 'car-parking'), [beginSurfaceIslandArrival]);
  const handleBusFinalApproach = useCallback(() => beginSurfaceIslandArrival('bus', 'bus-terminal'), [beginSurfaceIslandArrival]);
  const handleTrainFinalApproach = useCallback(() => beginSurfaceIslandArrival('train', 'railway-station'), [beginSurfaceIslandArrival]);
  const handleShipFinalApproach = useCallback(() => beginSurfaceIslandArrival('ship', 'harbour-dock'), [beginSurfaceIslandArrival]);

  const handleTransportArrival = useCallback(
    (destination) => {
      const journeyTransportId = TRANSPORTS.some((transport) => transport.id === worldMode)
        ? worldMode
        : selectedTransport.id;
      const route = resolveJourneyRoute(journeyTransportId, destination?.id);
      if (!route) {
        console.error('Cannot arrive on the About island: no route exists for this journey.', {
          destinationId: destination?.id,
          transportId: journeyTransportId,
        });
        setArrivedDestination(destination);
        return;
      }

      pendingAboutIslandArrivalRef.current = route.terminal.id;
      pendingAboutIslandFocusRef.current = null;
      setSelectedTransport(
        TRANSPORTS.find((transport) => transport.id === journeyTransportId) || selectedTransport
      );
      setActiveDestId(destination.id);
      setAboutMeDistrict(route.terminal.id);
      setIsAboutMeInfoOpen(false);
      setAboutMeZone(null);
      setArrivedDestination(destination);

      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      if (reducedMotion || type !== 'car') {
        if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        setWorldMode('about-me');
        return;
      }

      setWorldMode('transition');
      transitionTimerRef.current = setTimeout(() => {
        setWorldMode('about-me');
      }, 850);
    },
    [reducedMotion, selectedTransport, worldMode]
  );

  helicopterRuntimeOptionsRef.current = {
    flightMode,
    cameraView,
    autoCycleCamera,
    targetDestination,
    touchControlsRef,
    reducedMotion,
    onTelemetryUpdate: setTelemetry,
    onCameraCycleChange: setCameraView,
    onArriveDestination: () => handleTransportArrival(targetDestinationRef.current),
  };

  const handleExploreWorld = useCallback(() => {
    const startDest = DESTINATIONS.find((d) => d.id === activeDestId) || DESTINATIONS[0];
    const route = resolveJourneyRoute(selectedTransport.id, startDest.id);
    if (route) {
      enterTravelWorld(route.transportId, startDest);
      return;
    }

    setPhaseNotice(`No travel route is available for ${selectedTransport.name} to ${startDest.subtitle}.`);
  }, [selectedTransport, activeDestId, enterTravelWorld]);

  const handleLandingDestinationClick = useCallback(
    (dest) => {
      setActiveDestId(dest.id);
      const route = resolveJourneyRoute(selectedTransport.id, dest.id);
      if (route) {
        enterTravelWorld(route.transportId, dest);
      } else {
        setPhaseNotice(`No travel route is available for ${selectedTransport.name} to ${dest.subtitle}.`);
      }
    },
    [selectedTransport.id, enterTravelWorld]
  );

  const handleReturnToEarth = useCallback(() => {
    if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    pendingAboutIslandFocusRef.current = null;
    pendingAboutIslandArrivalRef.current = null;
    pendingAirplaneJourneyRef.current = false;
    pendingHelicopterJourneyRef.current = false;
    airplaneFinalApproachOptionsRef.current = null;
    helicopterFinalApproachOptionsRef.current = null;
    airplaneFinalApproachOptionsRef.current = null;
    setAirplaneLanded(false);
    setArrivedDestination(null);
    setIsAboutMeInfoOpen(false);
    setAboutMeZone(null);
    aboutMeControllerRef.current = null;
    setIsProjectsInfoOpen(false);
    setProjectsZone(null);
    projectsControllerRef.current = null;
    setWorldMode('landing');
  }, []);

  const handleEnterAboutMe = useCallback(() => {
    pendingAboutIslandFocusRef.current = null;
    pendingAboutIslandArrivalRef.current = null;
    pendingAirplaneJourneyRef.current = false;
    pendingHelicopterJourneyRef.current = false;
    airplaneFinalApproachOptionsRef.current = null;
    helicopterFinalApproachOptionsRef.current = null;
    setArrivedDestination(null);
    setIsAboutMeInfoOpen(false);
    setAboutMeZone(null);
    setAboutMeDistrict('aerial');
    enterTravelWorld('about-me', DESTINATIONS[0]);
  }, [enterTravelWorld]);

  const handleEnterAboutIslandDestination = useCallback(
    (destination) => {
      const route = resolveJourneyRoute(
        destination?.transportId || selectedTransport.id,
        destination?.id
      );
      const selectedDestination = DESTINATIONS.find((item) => item.id === destination?.id);
      if (!route || !selectedDestination) {
        console.error('Cannot enter the About island: no journey route exists for this destination.', {
          destinationId: destination?.id,
          transportId: destination?.transportId || selectedTransport.id,
        });
        return;
      }

      pendingAboutIslandFocusRef.current = route.landmarkId;
      setActiveDestId(selectedDestination.id);
      setArrivedDestination(null);
      setIsAboutMeInfoOpen(false);
      setAboutMeZone(null);
      setAboutMeDistrict(route.landmarkId === 'origin' ? 'landmark' : route.landmarkId);

      if (worldMode === 'about-me' || worldMode === 'airplane-island') {
        pendingAboutIslandArrivalRef.current = null;
        if (aboutMeControllerRef.current) {
          pendingAboutIslandFocusRef.current = null;
          aboutMeControllerRef.current.focusDestination(route.landmarkId);
        }
        return;
      }

      enterTravelWorld('about-me', selectedDestination);
    },
    [enterTravelWorld, selectedTransport.id, worldMode]
  );

  const handleEnterProjects = useCallback(() => {
    setArrivedDestination(null);
    setIsProjectsInfoOpen(false);
    setProjectsZone(null);
    setProjectsDistrict('aerial');
    enterTravelWorld('projects', DESTINATIONS[1]);
  }, [enterTravelWorld]);

  const aboutMeWorldFactory = useMemo(
    () =>
      createAboutMeWorld({
        stage: 'E',
        onReady: ({ factoryName, controller }) => {
          aboutMeControllerRef.current = controller;
          setAboutMeDebugMeta((prev) => ({ ...prev, factory: factoryName }));
        },
      }),
    []
  );

  const projectsWorldFactory = useMemo(
    () =>
      createProjectsWorld({
        stage: 'Projects',
        onReady: ({ controller }) => {
          projectsControllerRef.current = controller;
        },
      }),
    []
  );

  const handleAboutMeEngineReady = useCallback((engine, status) => {
    setAboutMeDebugMeta((prev) => ({ ...prev, backend: status.backend }));
    engine.on('landmark:select', ({ id }) => {
      if (id === 'origin') setIsAboutMeInfoOpen(true);
    });
    engine.on('zone:change', (zone) => {
      setAboutMeZone(zone);
    });
    if (pendingAirplaneJourneyRef.current && aboutMeControllerRef.current) {
      pendingAirplaneJourneyRef.current = false;
      pendingAboutIslandArrivalRef.current = null;
      pendingAboutIslandFocusRef.current = null;
      const options =
        airplaneFinalApproachOptionsRef.current || airplaneRuntimeOptionsRef.current || {};
      airplaneFinalApproachOptionsRef.current = null;
      aboutMeControllerRef.current.startAirplaneArrival(options);
      return;
    }
    if (pendingHelicopterJourneyRef.current && aboutMeControllerRef.current) {
      pendingHelicopterJourneyRef.current = false;
      const options =
        helicopterFinalApproachOptionsRef.current || helicopterRuntimeOptionsRef.current || {};
      helicopterFinalApproachOptionsRef.current = null;
      aboutMeControllerRef.current.startHelicopterArrival(options);
      return;
    }
    if (pendingSurfaceArrivalRef.current && aboutMeControllerRef.current) {
      const type = pendingSurfaceArrivalRef.current;
      pendingSurfaceArrivalRef.current = null;
      const arrivalOpts = {
        reducedMotion,
        onArriveDestination: () => setArrivedDestination(targetDestinationRef.current),
      };
      if (type === 'car') aboutMeControllerRef.current.startCarArrival(arrivalOpts);
      else if (type === 'bus') aboutMeControllerRef.current.startBusArrival(arrivalOpts);
      else if (type === 'train') aboutMeControllerRef.current.startTrainArrival(arrivalOpts);
      else if (type === 'ship') aboutMeControllerRef.current.startShipArrival(arrivalOpts);
      return;
    }
    const arrivalCentreId = pendingAboutIslandArrivalRef.current;
    const landmarkId = pendingAboutIslandFocusRef.current;
    if (arrivalCentreId && aboutMeControllerRef.current) {
      pendingAboutIslandArrivalRef.current = null;
      aboutMeControllerRef.current.focusTransportCentre(arrivalCentreId);
    } else if (landmarkId && aboutMeControllerRef.current) {
      pendingAboutIslandFocusRef.current = null;
      aboutMeControllerRef.current.focusDestination(landmarkId);
    }
  }, []);

  const handleProjectsEngineReady = useCallback((engine) => {
    engine.on('landmark:select', ({ id }) => {
      if (id === 'innovation-island') setIsProjectsInfoOpen(true);
    });
    engine.on('zone:change', (zone) => {
      setProjectsZone(zone);
    });
  }, []);

  useEffect(() => {
    const onEnterWorld = (e) => {
      const dest = e.detail;
      if (dest?.entryTarget === 'about-island') {
        handleEnterAboutIslandDestination(dest);
      } else if (dest?.id === 'origin') {
        handleEnterAboutMe();
      } else if (dest?.id === 'innovation-island') {
        handleEnterProjects();
      }
    };
    window.addEventListener('portfolio:enter-destination-world', onEnterWorld);
    return () => window.removeEventListener('portfolio:enter-destination-world', onEnterWorld);
  }, [handleEnterAboutIslandDestination, handleEnterAboutMe, handleEnterProjects]);

  const handleSelectFlightDestination = useCallback((dest, options = {}) => {
    setTargetDestination(dest);
    if (options.immediate) {
      setArrivedDestination(dest);
    } else {
      setArrivedDestination(null);
      setFlightMode('auto');
    }
  }, []);

  const handleSelectCameraView = useCallback((viewId) => {
    setCameraView(viewId);
    setAutoCycleCamera(false);
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      {/* Persistent 3D Canvas (Earth + 6 Transports) OR Native WebGPU/WebGL2 Destination Worlds */}
      {(worldMode === 'about-me' ||
        worldMode === 'airplane-island' ||
        worldMode === 'helicopter-island' ||
        worldMode === 'bus' ||
        worldMode === 'train' ||
        worldMode === 'ship') && (
        <div className="fixed inset-0 z-0">
          <NativeWorldViewport
            worldFactory={aboutMeWorldFactory}
            onEngineReady={handleAboutMeEngineReady}
            className="h-full w-full"
          />
        </div>
      )}
      {worldMode === 'projects' && (
        <div className="fixed inset-0 z-0">
          <NativeWorldViewport
            worldFactory={projectsWorldFactory}
            onEngineReady={handleProjectsEngineReady}
            className="h-full w-full"
          />
        </div>
      )}
      {worldMode !== 'about-me' &&
        worldMode !== 'airplane-island' &&
        worldMode !== 'helicopter-island' &&
        worldMode !== 'projects' && (
        <div className="fixed inset-0 z-[1]">
          <GlobeCanvas
            worldMode={worldMode}
            reducedMotion={reducedMotion}
            selectedTransportId={selectedTransport.id}
            activeDestinationId={activeDestId}
            onSelectDestination={
              worldMode === 'airplane'
                ? handleSelectFlightDestination
                : handleLandingDestinationClick
            }
            flightMode={flightMode}
            cameraView={cameraView}
            autoCycleCamera={autoCycleCamera}
            onCameraCycleChange={setCameraView}
            targetDestination={targetDestination}
            isDestinationPanelOpen={Boolean(arrivedDestination)}
            skipSignal={skipSignal}
            onArriveDestination={handleTransportArrival}
            onBeginFinalApproach={handleAirplaneFinalApproach}
            onBeginHelicopterFinalApproach={handleHelicopterFinalApproach}
            onBeginCarFinalApproach={handleCarFinalApproach}
            onBeginBusFinalApproach={handleBusFinalApproach}
            onBeginTrainFinalApproach={handleTrainFinalApproach}
            onBeginShipFinalApproach={handleShipFinalApproach}
            onTelemetryUpdate={setTelemetry}
            touchControlsRef={touchControlsRef}
          />
        </div>
      )}

      {/* Smooth Atmospheric Cloud Entry Crossfade during Earth -> Airplane Dive */}
      <AnimatePresence>
        {worldMode === 'transition' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.78 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-none fixed inset-0 z-30 bg-gradient-to-b from-sky-200 via-white to-sky-300"
          />
        )}
      </AnimatePresence>

      {/* ── PHASE 1: Minimal Earth Landing HUD ── */}
      {worldMode === 'landing' && (
        <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between p-4 sm:p-6 lg:p-8">
          {/* Top Row: Brand + Hero Quote (Left) & Compact 6-Card Transport Selector (Right) */}
          <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-start">
            {/* Left Column: Portfolio Title + Quote + Welcome Intro */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto max-w-[350px] sm:max-w-[380px] lg:max-w-[430px]"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-300/50 bg-slate-900/50 shadow-[0_0_16px_rgba(56,189,248,0.28)] backdrop-blur-md sm:h-11 sm:w-11">
                  <Compass className="h-5 w-5 text-amber-300" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="bg-gradient-to-r from-white via-sky-50 to-cyan-200 bg-clip-text text-xl font-extrabold tracking-tight text-transparent drop-shadow sm:text-2xl lg:text-[27px]">
                    {PROFILE.name}
                  </h1>
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-200/95 sm:text-[11px]">
                    {PROFILE.role}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] leading-snug sm:text-[11.5px]">
                    <span className="font-semibold text-amber-200">
                      Machine Learning
                    </span>
                    <span className="text-amber-300/60" aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-200">
                      Deep Learning
                    </span>
                    <span className="text-sky-200/45" aria-hidden="true">·</span>
                    <span className="font-normal text-sky-100/80">
                      Generative AI · NLP · Computer Vision
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-3 sm:mt-4">
                <p className="text-xl font-extrabold leading-[1.12] tracking-tight text-white drop-shadow-md sm:text-3xl lg:text-[34px]">
                  {PROFILE.heroHeadingPrefix}
                </p>
                <p className="font-script-gold text-3xl leading-[1.05] text-amber-300 drop-shadow-[0_2px_14px_rgba(251,191,36,0.45)] sm:text-[42px] lg:text-[48px]">
                  {PROFILE.heroHeadingHighlight}
                </p>
                <p className="font-script-gold mt-1 text-lg leading-snug text-white/95 drop-shadow sm:text-2xl lg:text-[26px]">
                  {PROFILE.heroSubheading}
                </p>
                <p className="mt-2 max-w-[320px] text-[11px] leading-relaxed text-sky-100/90 drop-shadow sm:mt-2.5 sm:text-[13px]">
                  {PROFILE.heroIntro}
                </p>
              </div>
            </motion.div>

            {/* Right Column: Top-Right 3×2 Image Transport Selector */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="w-full sm:w-auto"
            >
              <TransportSelector
                selectedTransport={selectedTransport}
                onSelectTransport={setSelectedTransport}
                reducedMotion={reducedMotion}
              />
            </motion.div>
          </header>

          {/* Bottom Row: Explore Destinations (Left) · EXPLORE MY WORLD (Center) · Selected Ride (Right) */}
          <footer className="grid grid-cols-1 items-end gap-2.5 pb-1 md:grid-cols-[1fr_auto_1fr] md:gap-4 md:pb-2">
            <motion.nav
              aria-label="Explore Destinations"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.14 }}
              className="pointer-events-auto order-2 flex justify-center md:order-1 md:justify-start"
            >
              <div className="glass-panel rounded-2xl border border-cyan-300/30 px-3 py-2 shadow-[0_10px_30px_rgba(4,18,66,0.4)] backdrop-blur-md">
                <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 text-amber-300" aria-hidden="true" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-100/85">
                      Explore Destinations
                    </span>
                  </div>
                  <span className="h-1 w-6 rounded-full bg-gradient-to-r from-amber-300/80 to-cyan-300/60" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DESTINATIONS.map((dest) => {
                    const isActive = activeDestId === dest.id;
                    const Icon = DEST_ICONS[dest.id] || MapPin;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => handleLandingDestinationClick(dest)}
                        className={`group inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 cursor-pointer ${
                          isActive
                            ? 'border-amber-300/80 bg-gradient-to-r from-amber-400/20 to-cyan-400/20 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.28)]'
                            : 'border-cyan-300/20 bg-blue-950/45 text-sky-100/90 hover:-translate-y-0.5 hover:border-cyan-300/60 hover:bg-blue-900/60 hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-3 w-3 transition-colors ${
                            isActive
                              ? 'text-amber-300'
                              : 'text-cyan-300/85 group-hover:text-amber-200'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{dest.subtitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.nav>

            <div className="order-1 flex flex-col items-center justify-end md:order-2">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <motion.button
                  type="button"
                  onClick={handleExploreWorld}
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.5, delay: 0.15 }}
                  className="pointer-events-auto btn-gold flex items-center gap-2.5 rounded-full px-7 py-3.5 text-xs font-extrabold uppercase tracking-widest shadow-2xl cursor-pointer sm:px-8 sm:py-4 sm:text-sm"
                >
                  <span>EXPLORE MY WORLD</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </motion.button>

                <motion.button
                  type="button"
                  onClick={handleEnterAboutMe}
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  className="pointer-events-auto glass-panel flex items-center gap-2 rounded-full border border-cyan-300/45 px-5 py-3 text-xs font-bold uppercase tracking-wider text-cyan-100 shadow-xl transition hover:border-amber-300/70 hover:text-white cursor-pointer sm:py-3.5"
                >
                  <MapPin className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>About Me Island</span>
                </motion.button>
              </div>

              <p className="mt-2 hidden text-[11px] font-medium tracking-wide text-sky-100/80 drop-shadow sm:block">
                Drag to rotate Earth · Scroll or pinch to zoom
              </p>
            </div>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18 }}
              className="pointer-events-auto order-3 flex justify-center md:justify-end"
            >
              <div className="glass-panel-light w-full max-w-[320px] rounded-2xl border border-cyan-300/25 px-3 py-1.5 backdrop-blur-md sm:w-auto sm:max-w-[265px] sm:px-3.5 sm:py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-100/75">
                    Selected Ride
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-cyan-200">
                    <span className="relative flex h-2 w-2">
                      {!reducedMotion && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-75" />
                      )}
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
                    </span>
                    Active
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={selectedTransport.id}
                    initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className="mt-1"
                  >
                    <p className="text-xs font-bold text-white">
                      {selectedTransport.name}{' '}
                      <span className="font-medium text-amber-300">
                        · {selectedTransport.modeLabel}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-sky-100/85">
                      {TRANSPORT_BLURBS[selectedTransport.id]}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </footer>
        </div>
      )}

      {/* ── PHASE 2: Airplane Flight HUD ── */}
      {(worldMode === 'airplane' || (worldMode === 'airplane-island' && !airplaneLanded)) && (
        <AirplaneHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── PHASE 3: Helicopter Flight HUD ── */}
      {(worldMode === 'helicopter' || worldMode === 'helicopter-island') && (
        <HelicopterHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          onSkipTravel={() => setSkipSignal((s) => s + 1)}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── PHASE 4: Car Driving HUD ── */}
      {worldMode === 'car' && (
        <CarHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          onSkipTravel={() => setSkipSignal((s) => s + 1)}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── PHASE 5: Bus Journey HUD ── */}
      {worldMode === 'bus' && (
        <BusHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          onSkipTravel={() => setSkipSignal((s) => s + 1)}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── PHASE 6: Train Journey HUD ── */}
      {worldMode === 'train' && (
        <TrainHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          onSkipTravel={() => setSkipSignal((s) => s + 1)}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── PHASE 7: Ship Ocean Voyage HUD ── */}
      {worldMode === 'ship' && (
        <ShipHud
          flightMode={flightMode}
          onToggleFlightMode={setFlightMode}
          cameraView={cameraView}
          onSelectCameraView={handleSelectCameraView}
          autoCycleCamera={autoCycleCamera}
          onToggleAutoCycle={() => setAutoCycleCamera((prev) => !prev)}
          telemetry={telemetry}
          targetDestination={targetDestination}
          onSelectDestination={handleSelectFlightDestination}
          onSkipTravel={() => setSkipSignal((s) => s + 1)}
          arrivedDestination={arrivedDestination}
          onCloseDestinationPanel={() => setArrivedDestination(null)}
          onReturnToEarth={handleReturnToEarth}
          touchControlsRef={touchControlsRef}
          reducedMotion={reducedMotion}
        />
      )}

      {/* ── STAGE E: Native Three.js About Me World HUD ── */}
      {(worldMode === 'about-me' || (worldMode === 'airplane-island' && airplaneLanded)) && (
        <AboutMeHud
          isInfoOpen={isAboutMeInfoOpen}
          activeZone={aboutMeZone}
          activeDistrict={aboutMeDistrict}
          onSelectDistrict={(view) => {
            setAboutMeDistrict(view.id);
            aboutMeControllerRef.current?.flyToDistrict(view);
          }}
          onFocusAboutMe={() => {
            setAboutMeDistrict('landmark');
            aboutMeControllerRef.current?.focusPavilion();
            setIsAboutMeInfoOpen(true);
          }}
          onExploreFreely={() => {
            setIsAboutMeInfoOpen(false);
            aboutMeControllerRef.current?.setExploreMode();
          }}
          onQuickTravel={() => setIsAboutMeInfoOpen((prev) => !prev)}
          onSelectDestination={(dest) => {
            if (dest.id === 'origin') {
              aboutMeControllerRef.current?.focusPavilion();
            } else {
              setIsAboutMeInfoOpen(false);
              enterTravelWorld(selectedTransport.id, dest);
            }
          }}
          onCloseInfo={() => setIsAboutMeInfoOpen(false)}
          onReturnToEarth={handleReturnToEarth}
          onJoystickMove={(x, y) => {
            aboutMeControllerRef.current?.setJoystickInput(x, y);
          }}
          reducedMotion={reducedMotion}
        />
      )}

      {(worldMode === 'about-me' || worldMode === 'airplane-island') && arrivedDestination && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-4">
          <div className="pointer-events-auto w-full max-w-[460px]">
            <DestinationPanel
              destination={arrivedDestination}
              selectedTransport={selectedTransport}
              travelMode={selectedTransport.id}
              onSelectDestination={(destination) => {
                setTargetDestination(destination);
                setActiveDestId(destination.id);
                setArrivedDestination(destination);
              }}
              onTransitToDestination={(destination) => {
                enterTravelWorld(selectedTransport.id, destination);
              }}
              onClose={() => setArrivedDestination(null)}
              reducedMotion={reducedMotion}
            />
          </div>
        </div>
      )}

      {/* ── Native Three.js Projects World HUD ── */}
      {worldMode === 'projects' && (
        <ProjectsHud
          isInfoOpen={isProjectsInfoOpen}
          activeZone={projectsZone}
          activeDistrict={projectsDistrict}
          onSelectDistrict={(view) => {
            setProjectsDistrict(view.id);
            projectsControllerRef.current?.flyToDistrict(view);
          }}
          onFocusExhibition={() => {
            setProjectsDistrict('exhibition');
            projectsControllerRef.current?.focusExhibition();
            setIsProjectsInfoOpen(true);
          }}
          onExploreFreely={() => {
            setIsProjectsInfoOpen(false);
            projectsControllerRef.current?.setExploreMode();
          }}
          onQuickTravel={() => setIsProjectsInfoOpen((prev) => !prev)}
          onSelectDestination={(dest) => {
            if (dest.id === 'innovation-island') {
              projectsControllerRef.current?.focusExhibition();
            } else {
              setIsProjectsInfoOpen(false);
              enterTravelWorld(selectedTransport.id, dest);
            }
          }}
          onCloseInfo={() => setIsProjectsInfoOpen(false)}
          onReturnToEarth={handleReturnToEarth}
          onJoystickMove={(x, y) => {
            projectsControllerRef.current?.setJoystickInput(x, y);
          }}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Minimal Toast for Phase 1 Notices */}
      <AnimatePresence>
        {phaseNotice && worldMode === 'landing' && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="pointer-events-auto fixed bottom-32 left-1/2 z-30 w-[90%] max-w-md -translate-x-1/2 md:bottom-28"
          >
            <div className="glass-panel flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-sky-50 shadow-2xl">
              <p className="leading-relaxed">{phaseNotice}</p>
              <button
                type="button"
                onClick={() => setPhaseNotice(null)}
                aria-label="Dismiss notice"
                className="shrink-0 rounded-full p-1 text-sky-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
