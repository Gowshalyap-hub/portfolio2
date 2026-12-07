import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Compass,
  Landmark,
  MapPin,
  X,
  Zap,
} from 'lucide-react';
import { DESTINATIONS } from '../../data/portfolioData';
import { ABOUT_ME_DISTRICT_VIEWS } from '../../worlds/aboutMeWorld/districtViews';
import DestinationPanel from './DestinationPanel';

const PROFILE_ROWS = [
  {
    label: 'WHO I AM',
    value: 'AI & ML learner passionate about building intelligent solutions.',
  },
  {
    label: 'EDUCATION',
    value: 'Sri Eshwar College of Engineering\nB.E. CSE (AI & ML) | 2nd Year | 4th Semester',
  },
  {
    label: 'INTERESTS',
    value: 'Machine Learning · Deep Learning · Computer Vision · NLP · Generative AI',
  },
  {
    label: 'CURRENTLY EXPLORING',
    value: 'Understanding the logic behind ML and DL, one concept at a time.',
  },
  {
    label: 'ASPIRATION',
    value: 'Growing into a skilled Machine Learning & Deep Learning Engineer.',
  },
  {
    label: 'BEYOND TECHNOLOGY',
    value: 'Sketching · Creative Crafting · Cooking · Driving',
  },
];

function MobileJoystick({ onMove }) {
  const padRef = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeRef = useRef(false);

  const updateFromPointer = (clientX, clientY) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove?.(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        activeRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeRef.current) updateFromPointer(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        activeRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove?.(0, 0);
      }}
      onPointerCancel={() => {
        activeRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove?.(0, 0);
      }}
      aria-label="Move explorer joystick"
      className="pointer-events-auto relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border border-sky-400/40 bg-slate-900/75 backdrop-blur-md shadow-[0_0_24px_rgba(56,189,248,0.2)]"
    >
      <span className="pointer-events-none absolute top-1.5 text-[9px] font-bold text-sky-300/70">▲</span>
      <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold text-sky-300/70">▼</span>
      <span className="pointer-events-none absolute left-2 text-[9px] font-bold text-sky-300/70">◀</span>
      <span className="pointer-events-none absolute right-2 text-[9px] font-bold text-sky-300/70">▶</span>
      <div
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        className="h-9 w-9 rounded-full border border-sky-300/80 bg-sky-400/80 shadow-[0_0_14px_rgba(56,189,248,0.65)] transition-transform duration-75"
      />
    </div>
  );
}

const INTERIOR_DISPLAY_DATA = {
  intro: {
    title: 'GOWSHALYA P. — BEYOND THE CODE',
    badge: '01 · PERSONAL INTRODUCTION',
    accent: 'text-sky-300 border-sky-400/40',
    lines: [
      'B.E. CSE (AI & ML) · Sri Eshwar College of Engineering · 2nd Year, 4th Semester',
      "I'm Gowshalya P., an AI & ML engineering student driven by curiosity, creativity, and a passion for understanding how intelligent systems learn, reason, and solve real-world problems.",
    ],
    sections: [
      {
        heading: 'A. MY JOURNEY',
        body: 'As a Computer Science (AI & ML) undergraduate at Sri Eshwar College of Engineering, my journey began with a deep curiosity about how data and algorithms can power intelligent decisions. I enjoy learning by building—turning theoretical concepts into practical, working applications.',
      },
      {
        heading: 'B. ENGINEERING MINDSET',
        body: 'Analytical thinking · Structured problem-solving · Continuous learning · Experimentation & innovation · Building practical, user-focused solutions.',
      },
      {
        heading: 'C. TECHNICAL INTERESTS',
        body: 'Machine Learning · Deep Learning · Computer Vision · Natural Language Processing · Generative AI.',
      },
      {
        heading: 'D. CURRENT EXPLORATION',
        body: 'Exploring neural network and model architectures, intelligent automation, real-world AI/IoT applications, and emerging technologies.',
      },
      {
        heading: 'E. BEYOND TECHNOLOGY',
        body: 'Sketching · Creative Crafting · Cooking · Driving — creative outlets that sharpen observation, patience, and fresh perspective.',
      },
      {
        heading: 'F. MY CAREER VISION',
        body: 'To grow into a skilled AI/ML Engineer who builds thoughtful, reliable, and impactful intelligent technology solutions.',
      },
    ],
    quote: '"Learn deeply. Build thoughtfully. Improve consistently."',
  },
  education: {
    title: 'MY LEARNING JOURNEY',
    badge: '02 · EDUCATION',
    accent: 'text-purple-300 border-purple-400/40',
    lines: [
      'Sri Eshwar College of Engineering',
      'B.E. Computer Science and Engineering (AI & ML)',
      '2nd Year | 4th Semester · CGPA: 9.1',
    ],
    quote: '"Building my foundation in computing while exploring Artificial Intelligence and Machine Learning."',
  },
  interests: {
    title: 'WHAT EXCITES ME',
    badge: '03 · TECHNICAL INTERESTS',
    accent: 'text-emerald-300 border-emerald-400/40',
    lines: [
      '• Machine Learning',
      '• Deep Learning',
      '• Computer Vision',
      '• Natural Language Processing',
      '• Generative AI',
    ],
    quote: '"I\'m fascinated by how machines learn, understand information and create intelligent solutions."',
  },
  goals: {
    title: "WHERE I'M HEADING",
    badge: '04 · CAREER GOALS',
    accent: 'text-amber-300 border-amber-400/40',
    lines: [
      'Aspiring Machine Learning & Deep Learning Engineer.',
      '• Strengthen ML and DL fundamentals.',
      '• Understand the logic behind algorithms.',
      '• Build meaningful AI projects.',
      '• Improve problem-solving and technical skills.',
    ],
    quote: '"Learn deeply. Build thoughtfully. Improve consistently."',
  },
  hobbies: {
    title: 'MY CREATIVE SIDE',
    badge: '05 · BEYOND TECHNOLOGY',
    accent: 'text-pink-300 border-pink-400/40',
    lines: [
      'Drawing — expressing creativity through art.',
      'Crafting — turning ideas into creations.',
      'Cooking — experimenting with creativity.',
      'Driving — enjoying the journey.',
    ],
    quote: '"Technology builds my thinking; creativity brings my personality to life."',
  },
};

const PROJECT_DISPLAY_DATA = {
  'learning-style': {
    name: 'Learning Style Prediction System',
    accent: 'text-sky-300 border-sky-400/40',
    overview:
      'A Machine Learning web application that predicts a student’s learning style (Visual, Auditory, Reading, Kinesthetic) using a trained Random Forest Classifier and provides insights for better learning.',
    problem:
      'Students often follow one-size-fits-all study methods without knowing their dominant learning style, making it harder to personalize learning.',
    solution:
      'Built a Flask and scikit-learn web app with user login/registration, an interactive quiz, Random Forest prediction (model.pkl), graph visualization, and chatbot integration.',
    technologies: ['Python', 'Flask', 'scikit-learn', 'Random Forest', 'SQLite', 'HTML/CSS', 'Render'],
    contribution:
      'Designed and built the full-stack ML web application, trained the Random Forest Classifier, and deployed the interactive prediction interface.',
    github: 'https://github.com/Gowshalyap-hub/learning_style_prediction_using_ML',
    demo: 'https://learning-style-prediction-using-ml-model.onrender.com',
  },
  gridguardian: {
    name: 'GridGuardian AI',
    accent: 'text-emerald-300 border-emerald-400/40',
    overview:
      'AI-powered Smart Grid Intelligence Platform that predicts electricity demand, forecasts solar generation, detects grid anomalies, and generates AI-driven recommendations through a futuristic dashboard.',
    problem:
      'Power grids face fluctuating electricity demand, variable solar generation, and sudden grid instabilities that are difficult to monitor and act on in real time.',
    solution:
      'Trained Random Forest, XGBoost, LightGBM, and Isolation Forest models across 4 energy/climate datasets, paired with a Flask + Chart.js dashboard featuring Demand Forecast, Solar Forecast, Anomaly Detection, Simulation Lab, Analytics, and Audit History.',
    technologies: ['Python 3.11', 'Flask 3', 'Random Forest', 'XGBoost', 'LightGBM', 'Isolation Forest', 'SQLite3', 'Chart.js', 'Bootstrap 5', 'Matplotlib'],
    contribution:
      'Built the end-to-end ML pipeline (train_model.py), multi-page Flask backend with SHA-256 auth, and interactive cyberpunk dashboard.',
    github: 'https://github.com/Gowshalyap-hub/GridGuardian-AI',
    demo: null,
  },
  'poultry-refine': {
    name: 'Poultry Refine – Smart Poultry Monitoring & Circular Agriculture',
    accent: 'text-amber-300 border-amber-400/40',
    overview:
      'An AI-powered smart poultry management system that monitors poultry health, detects abnormal bird activities with 98% accuracy, visualizes activity via Digital Twin and AR, and converts poultry waste into organic fertilizer.',
    problem:
      'Traditional poultry farming relies on manual observation, delaying abnormal behaviour detection and increasing labour, while improper poultry waste disposal creates environmental concerns.',
    solution:
      'Developed a YOLO-based computer vision and ML system to monitor poultry behaviour, integrated Digital Twin and AR visualization, a moving-string stimulation mechanism, and a circular agriculture waste-to-fertilizer module.',
    technologies: ['Python', 'Machine Learning', 'YOLO', 'Computer Vision', 'Object Detection', 'Digital Twin', 'Augmented Reality (AR)'],
    contribution:
      'Contributed to system design, YOLO-based poultry detection and activity monitoring, ML workflow for abnormal behaviour detection, Digital Twin/AR exploration, and the sustainable waste-to-fertilizer module.',
    github: null,
    demo: null,
  },
  mastiq: {
    name: 'MastiQ – Early Bovine Mastitis Risk Prediction System',
    accent: 'text-purple-300 border-purple-400/40',
    overview:
      'An AI and IoT-based early disease-risk prediction system that analyzes milk temperature, electrical conductivity, and milk yield to classify bovine mastitis risk as Low, Moderate, or High before visible symptoms appear.',
    problem:
      'Traditional mastitis detection depends on visible symptoms or manual inspection, delaying diagnosis and treatment in dairy farming.',
    solution:
      'Integrated ESP32 smart collar and milk-cup sensors with MQTT real-time transmission, a FastAPI backend running ML risk prediction, and a Flutter mobile app for live monitoring and risk alerts.',
    technologies: ['Python', 'Scikit-learn', 'FastAPI', 'Flutter', 'Dart', 'ESP32', 'MQTT', 'NumPy', 'Pandas'],
    contribution:
      'Developed the ML risk prediction pipeline, preprocessed sensor datasets, integrated ESP32 and MQTT data streams, and connected the FastAPI backend with the Flutter mobile app.',
    github: null,
    demo: null,
  },
};

const CONTACT_DISPLAY_DATA = {
  github: {
    title: 'GitHub Profile',
    accent: 'text-sky-300 border-sky-400/40',
    description: 'Explore my Machine Learning, Deep Learning, and AI/IoT repositories.',
    url: 'https://github.com/Gowshalyap-hub',
    urlLabel: 'Open GitHub Profile',
  },
  email: {
    title: 'Email Contact',
    accent: 'text-amber-300 border-amber-400/40',
    description: 'gowshalyaperumalsamy@gmail.com',
    url: 'mailto:gowshalyaperumalsamy@gmail.com',
    urlLabel: 'Send Email',
  },
  linkedin: {
    title: 'LinkedIn Profile',
    accent: 'text-purple-300 border-purple-400/40',
    description: 'Connect with me on LinkedIn (gowshalya-p-ml-engineer).',
    url: 'https://www.linkedin.com/in/gowshalya-p-ml-engineer/',
    urlLabel: 'Open LinkedIn Profile',
  },
  resume: {
    title: 'Resume / CV',
    accent: 'text-emerald-300 border-emerald-400/40',
    description:
      'Gowshalya P · B.E. CSE (AI & ML) · 9.1 CGPA · 250+ LeetCode · 1050+ SkillRack · Patent Filed · NPTEL Elite Silver (Python).',
    url: '/assets/Gowshalya_P_Resume.pdf',
    urlLabel: 'Download Resume',
    isDownload: true,
  },
};

const SKILL_ZONE_DATA = {
  programming: {
    title: '1. Programming & Web Development',
    status: 'Primary & Secondary Stack',
    accent: 'text-sky-300 border-sky-400/40',
    description: 'Primary: Python, C++ | Secondary: Java, C. Web & Backend: HTML, CSS, JavaScript, React, Flask, Node.js, FastAPI, REST APIs.',
    items: ['Python', 'C++', 'Java', 'C', 'HTML/CSS/JS', 'React', 'Flask', 'Node.js', 'FastAPI'],
  },
  ml: {
    title: '2. Machine Learning',
    status: 'Intermediate · Used in Projects',
    accent: 'text-emerald-300 border-emerald-400/40',
    description: 'Supervised, Unsupervised, Semi-Supervised & Reinforcement Learning. Algorithms: Linear/Logistic Regression, Decision Trees, Random Forest, SVM, XGBoost, LightGBM.',
    items: ['scikit-learn', 'NumPy', 'Pandas', 'Matplotlib', 'Seaborn', 'Random Forest', 'SVM', 'XGBoost', 'LightGBM'],
  },
  dl: {
    title: '3. Deep Learning',
    status: 'Beginner · Currently Learning',
    accent: 'text-purple-300 border-purple-400/40',
    description: 'Currently learning Deep Learning architectures and applying YOLO in Poultry Refine.',
    items: ['YOLO', 'Neural Networks', 'Deep Learning Foundations'],
  },
  cv: {
    title: '4. Computer Vision',
    status: 'Beginner · Currently Learning',
    accent: 'text-amber-300 border-amber-400/40',
    description: 'Object detection and image processing applied in Poultry Refine.',
    items: ['YOLO Object Detection', 'Image Processing', 'Computer Vision (CV)'],
  },
  nlp: {
    title: '5. Natural Language Processing',
    status: 'Beginner · Currently Learning',
    accent: 'text-pink-300 border-pink-400/40',
    description: 'Currently learning NLP concepts and chatbot integration.',
    items: ['NLP', 'Chatbot Integration', 'Text Processing'],
  },
  genai: {
    title: '6. Generative AI & Tools',
    status: 'Currently Learning & Tools',
    accent: 'text-cyan-300 border-cyan-400/40',
    description: 'Exploring Generative AI & LLMs alongside databases and developer tools.',
    items: ['Generative AI & LLMs', 'MySQL', 'MongoDB', 'Power BI', 'MLflow', 'Git & GitHub', 'VS Code', 'Canva', 'Figma'],
  },
};

const ACHIEVEMENT_DISPLAY_DATA = {
  'academic-milestone': {
    title: 'D. Academic & Learning Milestones',
    accent: 'text-sky-300 border-sky-400/40',
    description:
      'Consistent academic excellence and competitive programming foundations at Sri Eshwar College of Engineering.',
    items: [
      'B.E. Computer Science and Engineering (AI & ML) — Sri Eshwar College of Engineering (2025–2029)',
      'CGPA: 9.2 (2nd Year / 4th Semester) · 9.1 CGPA on Resume',
      'Academic Rank: 2nd Rank in 1st Semester & 2nd Rank in 2nd Semester',
      'Schooling: HSC 95.5% (2024–2025) & SSLC 94.5% (2022–2023) — Dr. V. Gengusamy Naidu Matric. Hr. Sec. School',
      'Problem Solving: 250+ LeetCode problems & 1050+ SkillRack problems solved',
    ],
  },
  'project-milestones': {
    title: 'E. Achievement Timeline & AI/ML Systems',
    accent: 'text-pink-300 border-pink-400/40',
    description:
      '2026 milestones across deployed Machine Learning web apps, smart grid forecasting, computer vision, and IoT healthcare.',
    items: [
      '2026 · Learning Style Prediction System — Random Forest Classifier + Flask web app (Live on Render)',
      '2026 · GridGuardian AI — Smart Grid Demand, Solar & Anomaly Intelligence (RF, XGBoost, LightGBM, Isolation Forest)',
      '2026 · Poultry Refine — YOLO Computer Vision (98% accuracy), Digital Twin & AR + Circular Agriculture',
      '2026 · MastiQ — Early Bovine Mastitis Risk Prediction (ESP32, MQTT, FastAPI, Flutter)',
    ],
  },
  'certificates-gallery': {
    title: 'A. Certificate Gallery',
    accent: 'text-emerald-300 border-emerald-400/40',
    description: 'All verified course certifications completed in Machine Learning, Programming, and Innovation.',
    items: [
      'NPTEL – Joy of Computing using Python (Elite Silver, 2026)',
      'NPTEL – Understanding Incubation and Entrepreneurship',
      'NPTEL – Design Thinking - A Primer',
      'Infosys Springboard – C Programming (2026)',
      'Udemy – Mastering Data Structures and Algorithms (2026)',
    ],
  },
  'hackathons-timeline': {
    title: 'B. Hackathons & Competitions',
    accent: 'text-purple-300 border-purple-400/40',
    description:
      'Competitive hackathon placements and college-level innovation selections.',
    items: [
      'SIH Internal Hackathon — Winner / College-Level Finalist from Top 50 Teams at Sri Eshwar College of Engineering',
      'Multiple Hackathons — Placed in Top 50 and Top 100 across competitive events',
    ],
  },
  'awards-recognition': {
    title: 'C. Awards, Grants & Intellectual Property',
    accent: 'text-amber-300 border-amber-400/40',
    description:
      'Recognitions, funding shortlists, and filed intellectual property.',
    items: [
      'GenAI Centre of Excellence (COE) — Selected in Top 15 among 300+ students at Sri Eshwar College of Engineering',
      'MSME — Project shortlisted and awaiting grant/funding at college level',
      'Patent Filed — Tri-Modal Sensor Fusion for Pre-Explosion Prediction in Fireworks Manufacturing (95%+ detection accuracy)',
    ],
  },
};

export default function AboutMeHud({
  isInfoOpen,
  activeZone,
  activeDistrict = 'aerial',
  onSelectDistrict,
  onFocusAboutMe,
  onExploreFreely,
  onQuickTravel,
  onSelectDestination,
  onCloseInfo,
  onReturnToEarth,
  onJoystickMove,
  reducedMotion,
}) {
  const aboutMeDest = DESTINATIONS.find((d) => d.id === 'origin') || DESTINATIONS[0];
  const [inPavilion, setInPavilion] = useState(false);
  const [activeDisplayId, setActiveDisplayId] = useState(null);
  const [inProjects, setInProjects] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [inContact, setInContact] = useState(false);
  const [activeContactId, setActiveContactId] = useState(null);
  const [inSkills, setInSkills] = useState(false);
  const [activeSkillId, setActiveSkillId] = useState(null);
  const [inAchievements, setInAchievements] = useState(false);
  const [activeAchievementId, setActiveAchievementId] = useState(null);

  useEffect(() => {
    const onEnter = () => setInPavilion(true);
    const onExit = () => {
      setInPavilion(false);
      setActiveDisplayId(null);
    };
    const onDisplay = (e) => {
      if (e?.detail?.id) {
        setInPavilion(true);
        setActiveDisplayId(e.detail.id);
      }
    };
    const onProjEnter = () => setInProjects(true);
    const onProjExit = () => {
      setInProjects(false);
      setActiveProjectId(null);
    };
    const onProjDisplay = (e) => {
      if (e?.detail?.id) {
        setInProjects(true);
        setActiveProjectId(e.detail.id);
      }
    };
    const onContactEnter = () => setInContact(true);
    const onContactExit = () => {
      setInContact(false);
      setActiveContactId(null);
    };
    const onContactDisplay = (e) => {
      if (e?.detail?.id) {
        setInContact(true);
        setActiveContactId(e.detail.id);
      }
    };
    const onSkillsEnter = () => setInSkills(true);
    const onSkillsExit = () => {
      setInSkills(false);
      setActiveSkillId(null);
    };
    const onSkillsDisplay = (e) => {
      if (e?.detail?.id) {
        setInSkills(true);
        setActiveSkillId(e.detail.id);
      }
    };
    const onAchEnter = () => setInAchievements(true);
    const onAchExit = () => {
      setInAchievements(false);
      setActiveAchievementId(null);
    };
    const onAchDisplay = (e) => {
      if (e?.detail?.id) {
        setInAchievements(true);
        setActiveAchievementId(e.detail.id);
      }
    };
    window.addEventListener('portfolio:pavilion-enter', onEnter);
    window.addEventListener('portfolio:pavilion-exit', onExit);
    window.addEventListener('portfolio:pavilion-display', onDisplay);
    window.addEventListener('portfolio:projects-enter', onProjEnter);
    window.addEventListener('portfolio:projects-exit', onProjExit);
    window.addEventListener('portfolio:projects-display', onProjDisplay);
    window.addEventListener('portfolio:contact-enter', onContactEnter);
    window.addEventListener('portfolio:contact-exit', onContactExit);
    window.addEventListener('portfolio:contact-display', onContactDisplay);
    window.addEventListener('portfolio:skills-enter', onSkillsEnter);
    window.addEventListener('portfolio:skills-exit', onSkillsExit);
    window.addEventListener('portfolio:skills-display', onSkillsDisplay);
    window.addEventListener('portfolio:achievements-enter', onAchEnter);
    window.addEventListener('portfolio:achievements-exit', onAchExit);
    window.addEventListener('portfolio:achievements-display', onAchDisplay);
    return () => {
      window.removeEventListener('portfolio:pavilion-enter', onEnter);
      window.removeEventListener('portfolio:pavilion-exit', onExit);
      window.removeEventListener('portfolio:pavilion-display', onDisplay);
      window.removeEventListener('portfolio:projects-enter', onProjEnter);
      window.removeEventListener('portfolio:projects-exit', onProjExit);
      window.removeEventListener('portfolio:projects-display', onProjDisplay);
      window.removeEventListener('portfolio:contact-enter', onContactEnter);
      window.removeEventListener('portfolio:contact-exit', onContactExit);
      window.removeEventListener('portfolio:contact-display', onContactDisplay);
      window.removeEventListener('portfolio:skills-enter', onSkillsEnter);
      window.removeEventListener('portfolio:skills-exit', onSkillsExit);
      window.removeEventListener('portfolio:skills-display', onSkillsDisplay);
      window.removeEventListener('portfolio:achievements-enter', onAchEnter);
      window.removeEventListener('portfolio:achievements-exit', onAchExit);
      window.removeEventListener('portfolio:achievements-display', onAchDisplay);
    };
  }, []);

  const activeDisplay = activeDisplayId ? INTERIOR_DISPLAY_DATA[activeDisplayId] : null;
  const activeProject = activeProjectId ? PROJECT_DISPLAY_DATA[activeProjectId] : null;
  const activeContact = activeContactId ? CONTACT_DISPLAY_DATA[activeContactId] : null;
  const activeSkill = activeSkillId ? SKILL_ZONE_DATA[activeSkillId] : null;
  const activeAchievement = activeAchievementId ? ACHIEVEMENT_DISPLAY_DATA[activeAchievementId] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Location Navigation Toolbar (Row 1) + Action Controls (Row 2) */}
      <div className="flex flex-col gap-2">
        {/* Row 1: Top Floating Location Navigation Toolbar */}
        <div className="flex flex-col items-start">
          <nav
            aria-label="About Me Districts"
            className="pointer-events-auto flex w-full max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-slate-900/75 px-2.5 py-1.5 backdrop-blur-md shadow-lg sm:w-auto sm:flex-wrap sm:overflow-visible"
          >
            {ABOUT_ME_DISTRICT_VIEWS.map((view) => {
              const isActive = activeDistrict === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => onSelectDistrict?.(view)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition shadow-lg backdrop-blur-md cursor-pointer ${
                    isActive
                      ? 'border-amber-300 bg-amber-400 font-bold text-slate-950'
                      : 'border-cyan-400/25 bg-slate-900/85 text-cyan-100 hover:border-cyan-300/60 hover:text-white'
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Row 2: Preserved Navigation & Top-Right Action Controls */}
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onReturnToEarth}
              className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-sky-100 transition hover:border-amber-300/60 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
              <span>Back to Earth</span>
            </button>

            <button
              type="button"
              onClick={onFocusAboutMe}
              className={`glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                isInfoOpen
                  ? 'border-amber-300/70 text-amber-200'
                  : 'text-white hover:border-cyan-300/60'
              }`}
            >
              <Landmark className="h-3.5 w-3.5 text-amber-300" />
              <span>About Me</span>
            </button>

            {(inPavilion || inProjects || inContact || inSkills || inAchievements) && (
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent(
                      inAchievements
                        ? 'portfolio:achievements-request-exit'
                        : inSkills
                        ? 'portfolio:skills-request-exit'
                        : inContact
                        ? 'portfolio:contact-request-exit'
                        : inProjects
                        ? 'portfolio:projects-request-exit'
                        : 'portfolio:pavilion-request-exit'
                    )
                  )
                }
                className="glass-panel flex items-center gap-1.5 rounded-full border-amber-400/60 px-3.5 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Exit to Island</span>
              </button>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onExploreFreely}
              className="glass-panel flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-sky-100 transition hover:border-cyan-300/60 hover:text-white cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-300" />
              <span>Explore Freely</span>
            </button>

            <button
              type="button"
              onClick={onQuickTravel}
              className="btn-gold flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-lg cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Quick Travel</span>
            </button>
          </div>
        </header>
      </div>

      {/* Floating Translucent Glass Info Panel for Pavilion Interior Displays */}
      {activeDisplayId === 'portrait' ? (
        <div
          onClick={() => setActiveDisplayId(null)}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-md overflow-hidden rounded-2xl border border-amber-400/50 bg-slate-900/95 p-4 text-slate-100 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">DIGITAL IDENTITY</div>
                <h3 className="text-sm font-bold text-white">Gowshalya P. · AI & ML Enthusiast</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDisplayId(null)}
                aria-label="Close portrait viewer"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-white/10">
              <img
                src="/assets/gowshalya-portrait.jpg"
                alt="Gowshalya P."
                className="h-[58vh] w-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      ) : activeDisplay && (
        <div
          onClick={() => setActiveDisplayId(null)}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/35 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border bg-slate-900/95 p-6 text-slate-100 shadow-2xl ${activeDisplay.accent}`}
          >
            <div className="mb-3 flex items-start justify-between border-b border-white/10 pb-2.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {activeDisplay.badge}
                </div>
                <h3 className="mt-0.5 text-base font-bold tracking-wide">{activeDisplay.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDisplayId(null)}
                aria-label="Close panel"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {activeDisplay.lines.map((line) => (
                <p key={line} className="rounded-xl bg-white/5 px-3.5 py-2 text-xs leading-relaxed text-white">
                  {line}
                </p>
              ))}
              {activeDisplay.sections?.map((sec) => (
                <div key={sec.heading} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300">
                    {sec.heading}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-100">{sec.body}</p>
                </div>
              ))}
            </div>
            {activeDisplay.quote && (
              <p className="mt-3 border-t border-white/10 pt-2.5 text-xs italic text-slate-300">
                {activeDisplay.quote}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Floating Translucent Glass Info Panel for Projects Exhibition */}
      {activeProject && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]">
          <div
            className={`max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border bg-slate-900/85 p-5 text-slate-100 shadow-2xl backdrop-blur-xl ${activeProject.accent}`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-bold tracking-wide">{activeProject.name}</h3>
              <button
                type="button"
                onClick={() => setActiveProjectId(null)}
                aria-label="Close project panel"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Overview</div>
                <p className="mt-1 text-slate-100">{activeProject.overview}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Problem Statement</div>
                <p className="mt-1 text-slate-100">{activeProject.problem}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Solution</div>
                <p className="mt-1 text-slate-100">{activeProject.solution}</p>
              </div>
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Technologies Used</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {activeProject.technologies.map((tech) => (
                    <span key={tech} className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 px-3.5 py-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">My Contribution</div>
                <p className="mt-1 text-slate-100">{activeProject.contribution}</p>
              </div>
              {(activeProject.github || activeProject.demo) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {activeProject.github && (
                    <a
                      href={activeProject.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-sky-400/50 bg-sky-500/20 px-4 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/35"
                    >
                      GitHub Repository
                    </a>
                  )}
                  {activeProject.demo && (
                    <a
                      href={activeProject.demo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/35"
                    >
                      Live Demo
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Translucent Glass Info Panel for Contact Connect Hub */}
      {activeContact && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]">
          <div
            className={`w-full max-w-md rounded-2xl border bg-slate-900/85 p-5 text-slate-100 shadow-2xl backdrop-blur-xl ${activeContact.accent}`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-bold tracking-wide">{activeContact.title}</h3>
              <button
                type="button"
                onClick={() => setActiveContactId(null)}
                aria-label="Close contact panel"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{activeContact.description}</p>
            {activeContact.url && (
              <div className="mt-4">
                <a
                  href={activeContact.url}
                  download={activeContact.isDownload ? 'Gowshalya_P_Resume.pdf' : undefined}
                  target={activeContact.isDownload ? undefined : '_blank'}
                  rel={activeContact.isDownload ? undefined : 'noopener noreferrer'}
                  className="inline-block rounded-full border border-emerald-400/50 bg-emerald-500/20 px-4 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/35"
                >
                  {activeContact.urlLabel}
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Translucent Glass Info Panel for Skills Research Centre */}
      {activeSkill && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]">
          <div
            className={`w-full max-w-md rounded-2xl border bg-slate-900/85 p-5 text-slate-100 shadow-2xl backdrop-blur-xl ${activeSkill.accent}`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <h3 className="text-base font-bold tracking-wide">{activeSkill.title}</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {activeSkill.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSkillId(null)}
                aria-label="Close skill panel"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{activeSkill.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeSkill.items.map((item) => (
                <span key={item} className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Translucent Glass Info Panel for Achievements Museum */}
      {activeAchievement && (
        <div
          onClick={() => setActiveAchievementId(null)}
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/30 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border bg-slate-900/95 p-6 text-slate-100 shadow-2xl ${activeAchievement.accent}`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-base font-bold tracking-wide">{activeAchievement.title}</h3>
              <button
                type="button"
                onClick={() => setActiveAchievementId(null)}
                aria-label="Close achievement panel"
                className="rounded-full p-1 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{activeAchievement.description}</p>
            {activeAchievement.items.length > 0 && (
              <ul className="mt-3.5 space-y-2">
                {activeAchievement.items.map((item) => (
                  <li key={item} className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs leading-relaxed text-white">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Bottom Controls: Mobile Joystick + Discovery Zone + Exploration Guidance */}
      <footer className="flex items-end justify-between gap-2">
        <div className="flex items-end gap-2">
          <MobileJoystick onMove={onJoystickMove} />
        </div>

        <div className="flex items-center gap-2">
          {(inProjects || inContact || inSkills || inAchievements || activeZone) && (
            <span className="glass-panel flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-amber-200">
              <MapPin className="h-3 w-3" />
              {inAchievements
                ? 'Achievements Museum'
                : inSkills
                ? 'Skills AI Research Centre'
                : inContact
                ? 'Contact Connect Hub'
                : inProjects
                ? 'Projects Innovation Exhibition'
                : activeZone.label}
            </span>
          )}
          <p className="glass-panel rounded-full px-3.5 py-1.5 text-[10px] font-medium text-sky-100/90 sm:text-[11px]">
            Drag to Rotate · Scroll / Pinch to Zoom · WASD / Arrows to Explore · Click Landmark to Focus
          </p>
        </div>
      </footer>
    </div>
  );
}
