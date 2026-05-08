import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import Lenis from '@studio-freight/lenis';
import { ArrowDownRight } from 'lucide-react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import AboutPage from './components/sections/About';
import ContactPage from './components/sections/Contact';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Magnetic from './components/common/Magnetic';
import Footer from './components/Footer';
import PageTransition from './components/common/PageTransition';
import Preloader from './components/Preloader';
import raftImg from './assets/raft-preview.png';
import aiVisionImg from './assets/ai-vision.png';
import alatPeminjamanImg from './assets/alat-peminjaman.png';
import araxusImg from './assets/araxus.png';

gsap.registerPlugin(ScrollTrigger);

/* =========================================================================
   GSAP ANIMATE ON SCROLL WRAPPER
   ========================================================================= */
export const AnimateOnScroll = ({ children, className = "" }: { children: React.ReactNode, className?: string }) => {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const el = ref.current;
    if (!el) return;

    gsap.fromTo(el,
      { opacity: 0, y: 50 },
      {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          toggleActions: "restart none none reverse"
        }
      }
    );
  }, { scope: ref });

  return (
    <div ref={ref} className={`w-full ${className}`}>
      {children}
    </div>
  );
};

/* =========================================================================
   SCROLL PROGRESS BAR
   ========================================================================= */
const ScrollProgressBar = () => {
  const barRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const update = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? scrollTop / docHeight : 0;
      bar.style.transform = `scaleX(${progress})`;
    };

    // Reset immediately on route change, then listen for scrolls
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [location.pathname]);

  return <div ref={barRef} className="scroll-progress-bar" />;
};


/* =========================================================================
   TEXT SCRAMBLE HOOK  (GSAP-driven, no extra re-renders)
   ========================================================================= */
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';

function useTextScramble(target: string) {
  const [display, setDisplay] = useState(target);
  const rafRef = useRef<number>(0);
  const prevTarget = useRef(target);

  useEffect(() => {
    if (prevTarget.current === target) return;
    prevTarget.current = target;

    let frame = 0;
    const totalFrames = 18;
    cancelAnimationFrame(rafRef.current);

    const animate = () => {
      frame++;
      const progress = frame / totalFrames;
      const revealCount = Math.floor(progress * target.length);

      setDisplay(
        target
          .split('')
          .map((char, i) => {
            if (char === ' ') return ' ';
            if (i < revealCount) return char;
            return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          })
          .join('')
      );

      if (frame < totalFrames) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setDisplay(target);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target]);

  return display;
}

/* =========================================================================
   HERO COMPONENT
   ========================================================================= */
const HeroLine = ({ line, delay, className = "" }: { line: string; delay: number; className?: string }) => {
  const lineRef = useRef<HTMLHeadingElement>(null);

  useGSAP(() => {
    if (!lineRef.current) return;

    const chars = lineRef.current.textContent?.split('') || [];
    lineRef.current.innerHTML = chars
      .map(char => `<span class="inline-block opacity-0 translate-y-full transition-none">${char === ' ' ? '&nbsp;' : char}</span>`)
      .join('');

    gsap.to(lineRef.current.querySelectorAll('span'), {
      opacity: 1,
      y: 0,
      duration: 1,
      stagger: 0.02,
      delay,
      ease: 'power4.out',
    });
  }, { scope: lineRef });

  return (
    <div className="overflow-hidden pt-1 pb-3 md:pb-5 leading-none">
      <h1
        ref={lineRef}
        className={`text-[13vw] md:text-[7vw] font-bold m-0 leading-[0.9] tracking-tighter kinetic-line ${className}`}
      >
        {line}
      </h1>
    </div>
  );
};

const Hero = () => {
  const roles = ['Web Developer', 'UI/UX Designer', 'Graphic Designer'];
  const [roleIndex, setRoleIndex] = useState(0);
  const safeRoleIndex = roleIndex >= roles.length ? 0 : roleIndex;
  const scrambledRole = useTextScramble(roles[safeRoleIndex]);

  const messiImages = ['/messi.png', '/messi_2.png', '/messi_3.png'];
  const [messiIndex, setMessiIndex] = useState(0);

  // Kinetic parallax refs
  const heroRef = useRef<HTMLElement>(null);
  const line1Ref = useRef<HTMLDivElement>(null);
  const line2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setRoleIndex((p) => (p + 1) % roles.length), 3000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setMessiIndex((p) => (p + 1) % messiImages.length), 4500);
    return () => clearInterval(timer);
  }, []);

  // Kinetic parallax — driven by GSAP scrub for smoothness
  useGSAP(() => {
    if (!heroRef.current || !line1Ref.current || !line2Ref.current) return;
    gsap.to(line1Ref.current, {
      x: -40,
      ease: 'none',
      scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 1.2 },
    });
    gsap.to(line2Ref.current, {
      x: 40,
      ease: 'none',
      scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 1.2 },
    });
  }, { scope: heroRef });

  return (
    <section ref={heroRef} className="relative h-screen flex flex-col justify-center px-8 md:px-16 overflow-hidden">

      <motion.div
        className="absolute bottom-0 right-[4%] md:right-[6%] w-screen md:w-[60vw] h-[82%] z-10 pointer-events-none select-none overflow-visible"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 1.3, delay: 0.5, ease: [0.33, 1, 0.68, 1] }}
      >
        <AnimatePresence>
          <motion.img
            key={messiImages[messiIndex]}
            src={messiImages[messiIndex]}
            alt="model"
            className="absolute right-0 bottom-0 h-full w-auto max-w-none object-contain object-bottom origin-bottom-right"
            draggable={false}
            initial={{ opacity: 0, filter: 'blur(8px)', y: 20 }}
            animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
            exit={{ opacity: 0, filter: 'blur(8px)', y: -20 }}
            transition={{ duration: 1.2, ease: [0.33, 1, 0.68, 1] }}
          />
        </AnimatePresence>
        <div
          className="absolute bottom-0 left-0 right-0 h-40 pointer-events-none z-20"
          style={{ background: 'linear-gradient(to top, var(--color-background) 0%, transparent 100%)' }}
        />
      </motion.div>

      <div className="relative z-30 mt-16 flex flex-col gap-[-4px] md:gap-[-10px] mix-blend-difference pointer-events-none">
        {/* Kinetic parallax wrappers */}
        <div ref={line1Ref} className="kinetic-line">
          <HeroLine line="Hai I'm" delay={0.1} className="text-white" />
        </div>
        <div ref={line2Ref} className="kinetic-line">
          <HeroLine line="Adiprana" delay={0.3} className="text-white" />
        </div>

        {/* Text Scramble Role */}
        <div className="overflow-hidden pt-1 pb-4 md:pb-6">
          <AnimatePresence mode="wait">
            <motion.h1
              key={roles[safeRoleIndex]}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '-100%' }}
              transition={{ duration: 0.6, ease: [0.33, 1, 0.68, 1] }}
              className="text-[13vw] md:text-[7vw] font-bold text-white m-0 leading-[0.9] tracking-tighter"
            >
              {scrambledRole}
            </motion.h1>
          </AnimatePresence>
        </div>
      </div>

      <motion.div
        className="relative z-20 mt-6 flex items-center gap-2"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.75 }}
      >
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-medium">
          Still jobless
        </span>
      </motion.div>

      <motion.div
        className="absolute bottom-16 right-24 md:right-36 z-30"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.9, ease: [0.33, 1, 0.68, 1] }}
      >
        <Magnetic strength={0.4}>
          <a
            href="#work"
            onClick={(e: React.MouseEvent) => {
              e.preventDefault();
              // @ts-ignore
              if (window.lenis) {
                // @ts-ignore
                window.lenis.scrollTo('#work', {
                  duration: 1.5,
                  easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
                });
              } else {
                document.querySelector('#work')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="w-24 h-24 md:w-32 md:h-32 bg-dark text-background rounded-full flex flex-col items-center justify-center relative overflow-hidden group shadow-lg"
          >
            <div className="absolute inset-0 bg-accent transform translate-y-full rounded-full transition-transform duration-500 ease-out group-hover:translate-y-0 z-0" />
            <div className="relative z-10 flex flex-col items-center gap-1">
              <span className="text-sm font-medium">See My Work</span>
              <ArrowDownRight
                size={20}
                className="group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-transform duration-300"
              />
            </div>
          </a>
        </Magnetic>
      </motion.div>

      <motion.div
        className="absolute bottom-8 left-8 md:left-16 z-20 flex items-center gap-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.8 }}
      >
        <div className="w-10 h-px bg-gray-300" />
        <span className="text-[10px] uppercase tracking-[0.2em] text-gray-400">Scroll</span>
      </motion.div>

    </section>
  );
};

/* =========================================================================
   MARQUEE COMPONENT  —  upgraded
   ─────────────────────────────────────────────────────────────────────────
   3 baris dengan arah bergantian:
     Row 1  →  outline text,  bergerak ke kiri  (lambat)
     Row 2  →  filled  text,  bergerak ke kanan (sedang) — jadi focal point
     Row 3  →  outline text,  bergerak ke kiri  (cepat)

   Fitur tambahan:
   • Mouse hover → semua baris melambat drastis (0.3× kecepatan normal)
   • Scroll parallax: rows bergeser berlawanan arah
   • Separator per item: bintang ✦, diamond ◆, lingkaran ○ bergantian
   • Border atas-bawah section untuk framing
   ========================================================================= */

/* Separator icons yang bervariasi */
const SEPS = ['✦', '◆', '○'];

/* Satu item dalam track */
const MarqueeItem = ({ text, idx }: { text: string; idx: number }) => (
  <span className="inline-flex items-center gap-5 md:gap-8 shrink-0 pr-5 md:pr-8">
    <span className="inline-block">{text}</span>
    <span
      className="inline-block text-[0.4em] opacity-30 shrink-0"
      aria-hidden="true"
    >
      {SEPS[idx % SEPS.length]}
    </span>
  </span>
);

/* Single marquee row */
interface MarqueeRowProps {
  items: string[];
  filled: boolean;
  parallaxX: any;
}

const MarqueeRow: React.FC<MarqueeRowProps> = ({
  items, filled, parallaxX,
}) => {
  const textClass = filled
    ? "text-[9vw] md:text-[7.5vw] font-bold uppercase tracking-tighter text-white leading-none"
    : "text-[9vw] md:text-[7.5vw] font-bold uppercase tracking-tighter leading-none text-transparent";

  const textStyle = filled
    ? {}
    : { WebkitTextStroke: '1px rgba(255,255,255,0.22)' };

  return (
    <motion.div
      className="overflow-visible"
      style={{ x: parallaxX }}
    >
      <div
        className="flex whitespace-nowrap will-change-transform"
        style={{ width: 'max-content' }}
      >
        {/* Duplicate items × 4 so there's always content filling the screen */}
        {[...Array(4)].map((_, gi) =>
          items.map((item, i) => (
            <span
              key={`${gi}-${i}`}
              className={textClass}
              style={textStyle}
            >
              <MarqueeItem text={item} idx={(gi * items.length + i)} />
            </span>
          ))
        )}
      </div>
    </motion.div>
  );
};

const Marquee = () => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: scrollRef,
    offset: ['start end', 'end start'],
  });

  /* Parallax murni (Scroll-driven), perlebar valuenya */
  const xA = useTransform(scrollYProgress, [0, 1], ['0%', '-45%']);
  const xB = useTransform(scrollYProgress, [0, 1], ['-45%', '0%']);
  const xC = useTransform(scrollYProgress, [0, 1], ['-10%', '-55%']);

  const rowItems = [
    'React', 'React', 'Tailwind CSS', 'GSAP',
    'Figma', 'Flutter', 'C Programming', 'GSAP',
  ];

  return (
    <section
      ref={scrollRef}
      className="py-20 md:py-36 overflow-hidden bg-dark text-background relative flex flex-col gap-0 select-none border-t border-b border-white/6"
    >
      {/* Subtle top label */}
      <div className="absolute top-6 left-8 md:left-14 flex items-center gap-3 pointer-events-none">
        <span className="w-4 h-px bg-white/20" />
        <span className="text-[9px] uppercase tracking-[0.35em] text-white/20 font-medium">
          Stack
        </span>
      </div>

      {/* Row 1 — outline, left */}
      <div className="py-2">
        <MarqueeRow items={rowItems} filled={false} parallaxX={xA} />
      </div>

      {/* Row 2 — FILLED (focal point), right */}
      <div className="py-3 border-t border-b border-white/6">
        <MarqueeRow items={rowItems} filled={true} parallaxX={xB} />
      </div>

      {/* Row 3 — outline, left, fast */}
      <div className="py-2">
        <MarqueeRow items={rowItems} filled={false} parallaxX={xC} />
      </div>

      {/* Bottom label */}
      <div className="absolute bottom-6 right-8 md:right-14 flex items-center gap-3 pointer-events-none">
        <span className="text-[9px] uppercase tracking-[0.35em] text-white/20 font-medium">
          & more
        </span>
        <span className="w-4 h-px bg-white/20" />
      </div>
    </section>
  );
};

/* =========================================================================
   SELECTED WORKS COMPONENT
   ========================================================================= */
const worksData = [
  { id: 1, title: 'Alat Peminjaman', category: 'Logic Driven Development', img: alatPeminjamanImg },
  { id: 2, title: 'RAFT', category: 'Branding & Design', img: raftImg },
  { id: 3, title: 'AI Vision', category: 'Interaction & Research', img: aiVisionImg },
  { id: 4, title: 'Araxus', category: 'UI/UX', img: araxusImg },
];

const WorkItem = React.memo(({ work, index, onMouseEnter, onMouseLeave }: {
  work: typeof worksData[0];
  index: number;
  onMouseEnter: (i: number) => void;
  onMouseLeave: () => void;
}) => {
  return (
    <AnimateOnScroll>
      <div
        onMouseEnter={() => onMouseEnter(index)}
        onMouseLeave={onMouseLeave}
        className="w-full py-10 md:py-16 border-t border-gray-300 relative flex flex-col md:flex-row items-start md:items-center justify-between transition-all duration-500 hover:px-8 hover:bg-white/50 last:border-b group/row"
      >
        <h2 className="text-4xl md:text-7xl font-bold tracking-tighter m-0 transition-transform duration-500 group-hover/row:-translate-x-2">
          {work.title}
        </h2>
        <div className="mt-4 md:mt-0 text-sm md:text-base font-medium">
          <span className="uppercase tracking-widest text-gray-500">{work.category}</span>
        </div>
      </div>
    </AnimateOnScroll>
  );
});

const SelectedWorks = () => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const handleMouseEnter = useCallback((index: number) => setHoveredIndex(index), []);
  const handleMouseLeave = useCallback(() => setHoveredIndex(null), []);

  const sectionRef = useRef<HTMLElement>(null);
  const modalContainerRef = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!modalContainerRef.current) return;

    const xMoveCursor = gsap.quickTo(modalContainerRef.current, 'left', { duration: 0.5, ease: 'power3' });
    const yMoveCursor = gsap.quickTo(modalContainerRef.current, 'top', { duration: 0.5, ease: 'power3' });

    const handleMouseMove = (e: MouseEvent) => {
      xMoveCursor(e.clientX);
      yMoveCursor(e.clientY);
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <section ref={sectionRef} className="pt-32 pb-0 md:pt-48 md:pb-0 px-4 md:px-16 cursor-default relative bg-background text-dark" id="work">
      <div className="mb-20">
        <AnimateOnScroll>
          <h3 className="text-sm uppercase tracking-widest text-gray-500 mb-8 pb-8 border-b border-gray-300">
            Selected Works
          </h3>
        </AnimateOnScroll>
      </div>

      <div className="w-full flex flex-col group">
        {worksData.map((work, index) => (
          <WorkItem
            key={work.id}
            work={work}
            index={index}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          />
        ))}
      </div>

      {/* Hover image modal that follows cursor */}
      <div
        ref={modalContainerRef}
        className="fixed top-0 left-0 pointer-events-none z-50 flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2"
      >
        <AnimatePresence>
          {hoveredIndex !== null && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.4, ease: [0.33, 1, 0.68, 1] }}
              className="w-[280px] md:w-[350px] h-[200px] md:h-[260px] overflow-hidden relative shadow-2xl"
            >
              <div
                className="w-full absolute top-0 left-0 transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)]"
                style={{
                  height: `${worksData.length * 100}%`,
                  transform: `translateY(-${hoveredIndex * (100 / worksData.length)}%)`
                }}
              >
                {worksData.map((work) => (
                  <div
                    key={work.id}
                    className="w-full bg-cover bg-center"
                    style={{
                      height: `${100 / worksData.length}%`,
                      backgroundImage: `url(${work.img})`
                    }}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {hoveredIndex !== null && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.4, delay: 0.05, ease: [0.33, 1, 0.68, 1] }}
              className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[70px] h-[70px] md:w-[90px] md:h-[90px] rounded-full bg-[#0000006d] text-white flex items-center justify-center shadow-lg"
            >
              <span className="text-sm md:text-base font-medium pointer-events-none">View</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
};





/* =========================================================================
   SECTION LABEL  —  fixed vertical label that changes per section
   ========================================================================= */
const sectionLabels: { id: string; label: string; dark: boolean }[] = [
  { id: 'hero-section', label: '§ 00 Hero', dark: false },
  { id: 'work', label: '§ 01 Works', dark: false },
  { id: 'contact', label: '§ 02 Contact', dark: true },
];

const SectionLabel = () => {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const [active, setActive] = useState(sectionLabels[0]);

  // Reset label to first item whenever we leave the home page
  useEffect(() => {
    if (!isHome) setActive(sectionLabels[0]);
  }, [isHome]);

  useEffect(() => {
    if (!isHome) return; // don't observe on non-home pages
    const observers: IntersectionObserver[] = [];

    sectionLabels.forEach((s) => {
      const el = document.getElementById(s.id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActive(s); },
        { threshold: 0.3 }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, [isHome]);

  // Hide entirely when not on home page
  if (!isHome) return null;

  return (
    <div
      className={`section-label hidden md:flex items-center gap-2 ${active.dark ? 'dark' : ''}`}
    >
      {active.label}
    </div>
  );
};

/* =========================================================================
   HOME PAGE
   ========================================================================= */
const Home = () => {
  return (
    <>
      <section id="hero-section" style={{ display: 'contents' }}>
        <Hero />
      </section>
      <Marquee />
      <SelectedWorks />
      <Footer />
    </>
  );
};

/* =========================================================================
   VOICE COMMAND
   ─────────────────────────────────────────────────────────────────────────
   Uses Web Speech API (SpeechRecognition) to handle navigation commands.
   Commands: "home" → /   "about" → /about   "contact" → /contact
             "work" / "projects" → scroll to #work on home page
   ========================================================================= */
/* ─── helper: lenis-aware smooth scroll to element ─── */
const lenisScrollTo = (target: string | number, duration = 1.5) => {
  // @ts-ignore
  if (window.lenis) window.lenis.scrollTo(target, { duration });
  else if (typeof target === 'string') document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
  else window.scrollTo({ top: target as number, behavior: 'smooth' });
};

const VOICE_COMMANDS: { phrases: string[]; label: string; action: (nav: ReturnType<typeof useNavigate>) => void }[] = [
  /* ── Navigation ── */
  {
    phrases: ['home', 'go home', 'back home', 'main', 'main page', 'halaman utama', 'kembali'],
    label: '→ Home',
    action: (nav) => nav('/'),
  },
  {
    phrases: ['about', 'about me', 'about page', 'who are you', 'tentang', 'tentang aku'],
    label: '→ About',
    action: (nav) => nav('/about'),
  },
  {
    phrases: ['contact', 'contact me', 'contact page', 'reach out', 'hubungi', 'kontak'],
    label: '→ Contact',
    action: (nav) => nav('/contact'),
  },
  {
    phrases: ['work', 'projects', 'portfolio', 'see work', 'show work', 'karya', 'project'],
    label: '→ Work section',
    action: (nav) => {
      nav('/');
      setTimeout(() => lenisScrollTo('#work'), 350);
    },
  },

  /* ── Page jumps ── */
  {
    phrases: ['top', 'go to top', 'scroll to top', 'back to top', 'ke atas', 'paling atas'],
    label: '⬆ Jump to top',
    action: () => lenisScrollTo(0, 1.2),
  },
  {
    phrases: ['bottom', 'go to bottom', 'scroll to bottom', 'footer', 'end', 'paling bawah', 'bawah'],
    label: '⬇ Jump to bottom',
    action: () => lenisScrollTo(document.documentElement.scrollHeight, 1.5),
  },

  /* ── Scroll speed ── */
  {
    phrases: ['faster', 'speed up', 'lebih cepat', 'cepat'],
    label: '⚡ Speed up',
    action: () => {
      // Handled inside VoiceCommand via ref — no-op here, handled by fullCommands override
    },
  },
  {
    phrases: ['slower', 'slow down', 'lebih lambat', 'lambat', 'pelan'],
    label: '🐢 Slow down',
    action: () => { },
  },

  /* ── Social links ── */
  {
    phrases: ['github', 'git hub', 'open github', 'code', 'repository'],
    label: '🔗 Opening GitHub',
    action: () => window.open('https://github.com/adiprnz', '_blank'),
  },
  {
    phrases: ['linkedin', 'linked in', 'open linkedin', 'professional'],
    label: '🔗 Opening LinkedIn',
    action: () => window.open('https://www.linkedin.com/in/adiprana-c-a6b0bb31b', '_blank'),
  },
  {
    phrases: ['instagram', 'insta', 'open instagram', 'ig', 'social'],
    label: '🔗 Opening Instagram',
    action: () => window.open('https://www.instagram.com/ad1.pr4na', '_blank'),
  },

  /* ── Contact / Hire ── */
  {
    phrases: ['email', 'send email', 'mail', 'hire', 'hire me', 'hire you', 'collaborate', 'kerja sama'],
    label: '✉ Opening email',
    action: () => window.open('mailto:adipranacahya@gmail.com', '_blank'),
  },

  /* ── Terminal ── */
  {
    phrases: ['terminal', 'open terminal', 'command line', 'buka terminal', 'console'],
    label: '> Opening terminal',
    action: (nav) => {
      nav('/about');
      // The terminal is in the Vision panel (panel 04)
      setTimeout(() => {
        const termInput = document.querySelector<HTMLInputElement>('input[placeholder*="command"]');
        termInput?.focus();
      }, 1200);
    },
  },

  /* ── UI helpers ── */
  {
    phrases: ['refresh', 'reload', 'restart'],
    label: '🔄 Reloading page',
    action: () => setTimeout(() => window.location.reload(), 500),
  },
  {
    phrases: ['fullscreen', 'full screen', 'layar penuh'],
    label: '⛶ Fullscreen',
    action: () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { });
      else document.exitFullscreen().catch(() => { });
    },
  },

  /* ── Fun Easter egg ── */
  {
    phrases: ['hello', 'hi', 'hey', 'halo', 'hai', 'greetings'],
    label: '👋 Hello!',
    action: () => { }, // toast is shown by default with the label
  },
  {
    phrases: ['help', 'commands', 'what can you do', 'bantuan', 'command list'],
    label: '❓ Help',
    action: () => { }, // handled specially in VoiceCommand to show help panel
  },
];

type ToastState = { text: string; ok: boolean } | null;

const VoiceCommand = () => {
  const navigate = useNavigate();
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [toast, setToast] = useState<ToastState>(null);
  const [supported, setSupported] = useState(true);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const recogRef = useRef<any>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRafRef = useRef<number>(0);
  const scrollDirRef = useRef<1 | -1>(1); // 1 = down, -1 = up
  const scrollSpeedRef = useRef(1.8); // px per frame

  // ── Auto-scroll engine ──
  const stopAutoScroll = React.useCallback(() => {
    cancelAnimationFrame(scrollRafRef.current);
    setAutoScrolling(false);
  }, []);

  const startAutoScroll = React.useCallback((dir: 1 | -1 = 1) => {
    cancelAnimationFrame(scrollRafRef.current);
    scrollDirRef.current = dir;
    setAutoScrolling(true);
    const tick = () => {
      // Use lenis if available for ultra-smooth scroll, else native
      // @ts-ignore
      if (window.lenis) {
        // @ts-ignore
        window.lenis.scrollTo(window.scrollY + scrollSpeedRef.current * dir, { immediate: true });
      } else {
        window.scrollBy(0, scrollSpeedRef.current * dir);
      }
      // Stop automatically if we hit top or bottom
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const atTop = window.scrollY <= 0;
      if ((dir === 1 && atBottom) || (dir === -1 && atTop)) {
        setAutoScrolling(false);
        return;
      }
      scrollRafRef.current = requestAnimationFrame(tick);
    };
    scrollRafRef.current = requestAnimationFrame(tick);
  }, []);

  // cleanup on unmount
  useEffect(() => () => cancelAnimationFrame(scrollRafRef.current), []);

  // Extend VOICE_COMMANDS with scroll commands (need refs to the functions)
  const fullCommands = React.useMemo(() => [
    ...VOICE_COMMANDS,
    {
      phrases: ['scroll', 'scroll down', 'auto scroll', 'automatic', 'otomatis', 'start scroll'],
      label: '⏳ Auto-scroll ON',
      action: (_nav: ReturnType<typeof useNavigate>) => startAutoScroll(1),
    },
    {
      phrases: ['scroll up', 'go up', 'scroll back'],
      label: '⏳ Scroll UP',
      action: (_nav: ReturnType<typeof useNavigate>) => startAutoScroll(-1),
    },
    {
      phrases: ['stop', 'stop scroll', 'pause', 'halt', 'berhenti'],
      label: '⏹ Scroll stopped',
      action: (_nav: ReturnType<typeof useNavigate>) => stopAutoScroll(),
    },
  ], [startAutoScroll, stopAutoScroll]);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setSupported(false); return; }
    const r = new SR();
    r.continuous = false;
    r.interimResults = true;
    r.lang = 'en-US';

    r.onresult = (e: any) => {
      const text = Array.from(e.results as any[])
        .map((res: any) => res[0].transcript)
        .join('')
        .toLowerCase()
        .trim();
      setTranscript(text);

      if (e.results[e.results.length - 1].isFinal) {
        const matched = fullCommands.find(cmd =>
          cmd.phrases.some(p => text.includes(p))
        );
        if (matched) {
          showToast(matched.label, true);
          setTimeout(() => matched.action(navigate), 200);
        } else {
          showToast(`"${text}" — not recognized`, false);
        }
        setTranscript('');
        setListening(false);
      }
    };

    r.onend = () => setListening(false);
    r.onerror = () => { setListening(false); showToast('Mic error — try again', false); };
    recogRef.current = r;
  }, [navigate, fullCommands]);

  const showToast = (text: string, ok: boolean) => {
    setToast({ text, ok });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const toggleListen = () => {
    if (!recogRef.current) return;
    if (listening) {
      recogRef.current.stop();
      setListening(false);
    } else {
      setTranscript('');
      recogRef.current.start();
      setListening(true);
    }
  };

  if (!supported) return null;

  return (
    <>
      <style>{`
        @keyframes vcPulse {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes vcScrollBadge {
          0%, 100% { opacity: 1; } 50% { opacity: 0.5; }
        }
      `}</style>

      {/* ── Auto-scroll active badge ── */}
      <AnimatePresence>
        {autoScrolling && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            style={{
              position: 'fixed',
              bottom: 100,
              left: 28,
              background: 'rgba(69,92,233,0.92)',
              color: '#fff',
              fontSize: 11,
              letterSpacing: '0.08em',
              padding: '6px 14px',
              borderRadius: 8,
              zIndex: 9999,
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 500,
              animation: 'vcScrollBadge 1.5s ease-in-out infinite',
              cursor: 'pointer',
            }}
            onClick={stopAutoScroll}
            title="Click or say &lsquo;stop&rsquo; to halt"
          >
            <span style={{ fontSize: 14 }}>{scrollDirRef.current === 1 ? '⏷' : '⏶'}</span>
            Auto-scrolling
            <span style={{ opacity: 0.7, fontSize: 10 }}>say &quot;stop&quot;</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Transcript preview above mic ── */}
      <AnimatePresence>
        {transcript && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            style={{
              position: 'fixed',
              bottom: 100,
              left: 28,
              background: 'rgba(28,29,32,0.88)',
              color: 'rgba(255,255,255,0.85)',
              fontSize: 12,
              fontFamily: 'monospace',
              letterSpacing: '0.05em',
              padding: '6px 14px',
              borderRadius: 8,
              zIndex: 9998,
              maxWidth: 260,
              backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.1)',
              pointerEvents: 'none',
            }}
          >
            <span style={{ color: '#4ade80', marginRight: 6 }}>▶</span>
            {transcript}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Toast result ── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.text}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3 }}
            style={{
              position: 'fixed',
              bottom: 100,
              left: 28,
              background: toast.ok ? 'rgba(22,163,74,0.92)' : 'rgba(220,38,38,0.88)',
              color: '#fff',
              fontSize: 12,
              letterSpacing: '0.05em',
              padding: '7px 16px',
              borderRadius: 8,
              zIndex: 9998,
              pointerEvents: 'none',
              backdropFilter: 'blur(8px)',
              fontWeight: 500,
            }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mic button ── */}
      <button
        onClick={toggleListen}
        title={listening ? 'Stop listening' : 'Voice command'}
        style={{
          position: 'fixed',
          bottom: 36,
          left: 28,
          zIndex: 9999,
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: listening ? '#16a34a' : 'rgba(28,29,32,0.85)',
          boxShadow: listening
            ? '0 0 0 0 rgba(74,222,128,0.5)'
            : '0 4px 20px rgba(0,0,0,0.18)',
          transition: 'background 0.3s ease, box-shadow 0.3s ease',
          backdropFilter: 'blur(8px)',
        }}
      >
        {/* Pulse ring when listening */}
        {listening && (
          <span style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid #4ade80',
            animation: 'vcPulse 1.2s ease-out infinite',
            pointerEvents: 'none',
          }} />
        )}
        {/* Mic SVG icon */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="2" width="6" height="11" rx="3" />
          <path d="M19 10a7 7 0 01-14 0" />
          <line x1="12" y1="19" x2="12" y2="23" />
          <line x1="8" y1="23" x2="16" y2="23" />
        </svg>
      </button>

      {/* ── Command hint (shows once on first hover) ── */}
      <div
        style={{
          position: 'fixed',
          bottom: 38,
          left: 84,
          zIndex: 9997,
          fontSize: 9,
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          color: 'rgba(28,29,32,0.3)',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {listening ? 'Listening...' : 'Voice cmd'}
      </div>
    </>
  );
};

/* =========================================================================
   MAIN APP CONTENT
   ========================================================================= */
function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  const [preloaderDone, setPreloaderDone] = useState(false);
  /* Selalu tampil saat halaman direfresh atau browser baru dibuka */
  const [showPreloader] = useState(true);

  // Paksa kembali ke halaman Home ("/") jika mendeteksi adanya hard refresh
  useEffect(() => {
    if (location.pathname !== '/') {
      navigate('/', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });

    // @ts-ignore
    window.lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const ticker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(ticker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(ticker);
      lenis.destroy();
    };
  }, [location.pathname]);

  return (
    <>
      {/* Preloader — hanya muncul sekali per session (fresh open / hard refresh) */}
      <AnimatePresence>
        {showPreloader && !preloaderDone && (
          <Preloader onComplete={() => {
            setPreloaderDone(true);
            setTimeout(() => window.dispatchEvent(new Event('navbar-detect')), 50);
          }} />
        )}
      </AnimatePresence>

      <div
        className="bg-background min-h-screen text-dark selection:bg-dark selection:text-background tracking-tighter"
        style={{
          /* Konten tidak terlihat sampai preloader selesai */
          visibility: showPreloader && !preloaderDone ? 'hidden' : 'visible',
        }}
      >
        {/* ↓ Curve wipe transition — lives outside Routes so it persists across all pages */}
        <PageTransition />
        <ScrollProgressBar />
        <SectionLabel />

        <Navbar />
        <VoiceCommand />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
        </Routes>
      </div>
    </>
  );
}

/* =========================================================================
   ROOT
   ========================================================================= */
function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;