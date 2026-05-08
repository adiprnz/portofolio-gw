import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate, useLocation } from 'react-router-dom';

/* =========================================================================
   MAGNETIC
   ========================================================================= */
import Magnetic from './common/Magnetic';

/* =========================================================================
   TEXT SCRAMBLE HOOK — hanya trigger manual (hover), tidak otomatis
   ========================================================================= */
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%';

function useScramble(target: string) {
    const [display, setDisplay] = useState(target);
    const iterRef = useRef<any>(null);

    const scramble = useCallback(() => {
        let frame = 0;
        const totalFrames = target.length * 4;
        clearInterval(iterRef.current);
        iterRef.current = setInterval(() => {
            setDisplay(
                target.split('').map((char, i) => {
                    if (char === ' ') return ' ';
                    if (i < frame / 4) return target[i];
                    return CHARS[Math.floor(Math.random() * CHARS.length)];
                }).join('')
            );
            frame++;
            if (frame > totalFrames) {
                clearInterval(iterRef.current);
                setDisplay(target);
            }
        }, 40);
    }, [target]);

    useEffect(() => () => clearInterval(iterRef.current), []);

    return { display, scramble };
}

/* =========================================================================
   HELPERS — detect color under navbar
   ========================================================================= */
function getEffectiveBgColor(el: Element | null): string {
    let cur = el;
    while (cur && cur !== document.body) {
        const bg = window.getComputedStyle(cur as HTMLElement).backgroundColor;
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
        cur = cur.parentElement;
    }
    return window.getComputedStyle(document.body).backgroundColor || 'rgb(255,255,255)';
}
function getLuminance(rgb: string): number {
    const m = rgb.match(/\d+/g);
    if (!m) return 1;
    const [r, g, b] = m.map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/* =========================================================================
   NAVBAR
   ========================================================================= */
const Navbar = () => {
    const [visible, setVisible] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const [isDark, setIsDark] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const lastScrollY = useRef(0);
    const navRef = useRef<HTMLDivElement>(null);
    const rafRef = useRef<number>(0);

    const { display: line1, scramble: scramble1 } = useScramble('CODE BY');
    const { display: line2, scramble: scramble2 } = useScramble('ADIPRANA');

    const detectColor = useCallback(() => {
        const xs = [window.innerWidth * 0.1, window.innerWidth * 0.5, window.innerWidth * 0.9];
        let total = 0, count = 0;
        xs.forEach((x) => {
            const els = document.elementsFromPoint(x, 10);
            // Cari elemen asli (bukan Navbar, bukan Preloader, bukan PageTransition SVG)
            const targetEl = els.find(e =>
                !navRef.current?.contains(e) &&
                !e.closest('.preloader-overlay') &&
                e.tagName.toLowerCase() !== 'svg'
            );
            if (targetEl) {
                total += getLuminance(getEffectiveBgColor(targetEl));
                count++;
            }
        });
        if (count > 0) setIsDark(total / count < 0.5);
    }, []);

    useEffect(() => {
        const onScroll = () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = requestAnimationFrame(() => {
                const current = window.scrollY;
                const diff = current - lastScrollY.current;
                if (current < 80) setVisible(true);
                else if (diff > 6) { setVisible(false); setMenuOpen(false); }
                else if (diff < -6) setVisible(true);
                lastScrollY.current = current;
                detectColor();
            });
        };

        // Initial detection
        detectColor();
        // Fallbacks in case elements load dynamically
        const timeouts = [300, 1500, 2500, 3500].map(t => setTimeout(detectColor, t));

        window.addEventListener('scroll', onScroll, { passive: true });
        // Custom event triggered from App.tsx/Preloader
        window.addEventListener('navbar-detect', detectColor);

        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('navbar-detect', detectColor);
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            timeouts.forEach(clearTimeout);
        };
    }, [detectColor]);

    useEffect(() => {
        document.body.style.overflow = menuOpen ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [menuOpen]);

    const scrollToWork = () => {
        const el = document.querySelector('#work');
        // @ts-ignore
        if (window.lenis) window.lenis.scrollTo(el ?? '#work', { duration: 1.5, offset: 0 });
        else el?.scrollIntoView({ behavior: 'smooth' });
    };

    const navLinks = ['Work', 'About', 'Contact'];
    const handleNav = (label: string) => {
        setMenuOpen(false);

        if (label === 'About') {
            navigate('/about');
            window.scrollTo(0, 0);
            return;
        }

        if (label === 'Contact') {
            navigate('/contact');
            window.scrollTo(0, 0);
            return;
        }

        // Work — scroll to #work
        if (location.pathname !== '/') {
            navigate('/', { state: { skipTransition: true } });
            setTimeout(scrollToWork, 350);
        } else {
            scrollToWork();
        }
    };


    const color = isDark ? '#ffffff' : '#0f0f0f';
    const borderColor = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.25)';

    return (
        <>
            <motion.nav
                initial={{ y: -40, opacity: 0 }}
                animate={{ y: visible ? 0 : -100, opacity: visible ? 1 : 0 }}
                transition={{ duration: 1, ease: [0.33, 1, 0.68, 1] }}
                className="fixed top-0 left-0 w-full z-100 pointer-events-none"
            >
                <div ref={navRef} className="max-w-[1800px] mx-auto flex justify-between items-center px-8 md:px-14 py-7 md:py-9">

                    {/* ---- LOGO ---- */}
                    <motion.div
                        className="pointer-events-auto"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 0.3, ease: [0.33, 1, 0.68, 1] }}
                    >
                        <Magnetic>
                            <Link
                                to="/"
                                onClick={(e) => {
                                    if (location.pathname === '/') {
                                        e.preventDefault();
                                        // @ts-ignore
                                        if (window.lenis) window.lenis.scrollTo(0, { duration: 1.2 });
                                        else window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }
                                }}
                                onMouseEnter={() => { scramble1(); scramble2(); }}
                                className="flex items-center gap-2 cursor-pointer select-none"
                                style={{ color, transition: 'color 0.4s ease' }}
                            >
                                {/* © — static, no animation */}
                                <span className="text-base font-bold leading-none">©</span>

                                {/* Scramble text — only on hover */}
                                <div className="flex flex-col leading-none gap-[2px]">
                                    <span
                                        className="text-[0.62rem] font-bold tracking-[0.2em] uppercase"
                                        style={{ fontVariantNumeric: 'tabular-nums', minWidth: '4.5rem' }}
                                    >
                                        {line1}
                                    </span>
                                    <span
                                        className="text-[0.62rem] font-bold tracking-[0.2em] uppercase"
                                        style={{ fontVariantNumeric: 'tabular-nums', minWidth: '4.5rem' }}
                                    >
                                        {line2}
                                    </span>
                                </div>
                            </Link>
                        </Magnetic>
                    </motion.div>

                    {/* ---- DESKTOP NAV LINKS ---- */}
                    <div className="hidden md:flex items-center gap-1 pointer-events-auto">
                        {navLinks.map((link, i) => (
                            <motion.div
                                key={link}
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.8, delay: 0.4 + i * 0.1, ease: [0.33, 1, 0.68, 1] }}
                            >
                                <Magnetic strength={0.15}>
                                    <button
                                        onClick={() => handleNav(link)}
                                        className="relative px-5 py-2 text-[0.72rem] font-semibold uppercase tracking-[0.2em] group overflow-hidden"
                                        style={{ color, transition: 'color 0.4s ease' }}
                                    >
                                        <span
                                            className="absolute bottom-[5px] left-5 right-5 h-px origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-[cubic-bezier(0.76,0,0.24,1)]"
                                            style={{ backgroundColor: color }}
                                        />
                                        {link}
                                    </button>
                                </Magnetic>
                            </motion.div>
                        ))}

                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.8, delay: 0.7, ease: [0.33, 1, 0.68, 1] }}
                        >
                            <Magnetic strength={0.15}>
                                <a
                                    href="mailto:adipranacahya@gmail.com"
                                    className="ml-4 px-6 py-2 rounded-full text-[0.72rem] font-semibold uppercase tracking-[0.15em]"
                                    style={{ color, border: `1px solid ${borderColor}`, transition: 'color 0.4s ease, border-color 0.4s ease, background-color 0.25s ease' }}
                                    onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.backgroundColor = color; el.style.color = isDark ? '#0f0f0f' : '#ffffff'; }}
                                    onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.backgroundColor = 'transparent'; el.style.color = color; }}
                                >
                                    Hire me
                                </a>
                            </Magnetic>
                        </motion.div>
                    </div>

                    {/* ---- MOBILE HAMBURGER ---- */}
                    <button
                        aria-label="Toggle menu"
                        onClick={() => setMenuOpen((p) => !p)}
                        className="md:hidden pointer-events-auto relative z-110 w-10 h-10 flex flex-col justify-center items-end gap-[5px]"
                    >
                        {([
                            menuOpen ? { rotate: 45, y: 8.5, width: '100%' } : { rotate: 0, y: 0, width: '100%' },
                            menuOpen ? { opacity: 0, x: 8 } : { opacity: 1, x: 0 },
                            menuOpen ? { rotate: -45, y: -8.5, width: '100%' } : { rotate: 0, y: 0, width: '85%' },
                        ] as const).map((anim, i) => (
                            <motion.span
                                key={i}
                                animate={anim as any}
                                transition={{ duration: 0.35, ease: [0.33, 1, 0.68, 1] }}
                                className="block h-[1.5px] rounded-full"
                                style={{ backgroundColor: color, transition: 'background-color 0.4s ease', width: i === 1 ? '70%' : '100%' }}
                            />
                        ))}
                    </button>

                </div>
            </motion.nav>

            {/* ---- MOBILE FULL-SCREEN MENU ---- */}
            <AnimatePresence>
                {menuOpen && (
                    <motion.div
                        key="mobile-menu"
                        initial={{ clipPath: 'circle(0% at calc(100% - 52px) 52px)' }}
                        animate={{ clipPath: 'circle(150% at calc(100% - 52px) 52px)' }}
                        exit={{ clipPath: 'circle(0% at calc(100% - 52px) 52px)' }}
                        transition={{ duration: 0.65, ease: [0.33, 1, 0.68, 1] }}
                        className="fixed inset-0 z-105 bg-[#0f0f0f] flex flex-col justify-between px-8 pt-24 pb-10"
                    >
                        <nav className="flex flex-col gap-2">
                            {navLinks.map((link, i) => (
                                <motion.div
                                    key={link}
                                    initial={{ x: -40, opacity: 0 }}
                                    animate={{ x: 0, opacity: 1 }}
                                    exit={{ x: -40, opacity: 0 }}
                                    transition={{ delay: 0.1 + i * 0.07, duration: 0.5, ease: [0.33, 1, 0.68, 1] }}
                                    className="border-b border-white/10 overflow-hidden"
                                >
                                    <button
                                        onClick={() => handleNav(link)}
                                        className="flex items-end justify-between py-7 text-white group w-full text-left"
                                    >
                                        <span className="text-5xl font-bold tracking-tighter leading-none group-hover:translate-x-3 transition-transform duration-300">{link}</span>
                                        <span className="text-xs uppercase tracking-widest text-white/30 mb-1">0{i + 1}</span>
                                    </button>
                                </motion.div>
                            ))}
                        </nav>
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ delay: 0.38, duration: 0.5 }}
                            className="flex flex-col gap-6"
                        >
                            <a href="mailto:adipranacahya@gmail.com" className="self-start px-7 py-3 rounded-full border border-white/30 text-white text-sm uppercase tracking-widest hover:bg-white hover:text-black transition-colors duration-300">
                                Hire me
                            </a>
                            <div className="flex gap-8 text-xs uppercase tracking-widest text-white/30">
                                {[
                                    { label: 'GitHub', href: 'https://github.com/adiprnz' },
                                    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/adiprana-c-a6b0bb31b?utm_source=share_via&utm_content=profile&utm_medium=member_android' },
                                    { label: 'Instagram', href: 'https://www.instagram.com/ad1.pr4na?igsh=MTlldGZyYTdrbWpidQ==' }
                                ].map((s) => (
                                    <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">{s.label}</a>
                                ))}
                            </div>
                            <p className="text-xs text-white/20 tracking-wider">© 2026 Adiprana</p>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default Navbar;