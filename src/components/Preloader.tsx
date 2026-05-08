import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

/* =========================================================================
   PRELOADER  —  terinspirasi dennissnellenberg.com
   ─────────────────────────────────────────────────────────────────────────
   Urutan animasi:

   1. MOUNT  (0ms)
      - Panel hitam menutupi seluruh viewport
      - Counter mulai dari 0

   2. COUNTING  (0 → 1800ms)
      - Angka naik dari 0% ke 100% dengan easing eksponensial
      - Nama "ADIPRANA" reveal huruf per huruf dari bawah

   3. HOLD  (1800 → 2200ms)
      - Counter tahan di 100%
      - Brief pause sebelum exit

   4. EXIT  (2200ms → 3000ms)
      - Counter + nama fade out ke atas
      - Panel slide UP off-screen dengan kurva SVG di bawahnya
        (kurva menggelembung → flatten, sama persis dengan PageTransition)
      - onComplete dipanggil → AppContent menjadi visible

   ========================================================================= */

const CURVE = 180; // px — dalam kurva SVG saat panel slide keluar

function buildPath(w: number, h: number, curve: number): string {
    return `M0,0 L${w},0 L${w},${h} Q${w / 2},${h + curve} 0,${h} Z`;
}

interface PreloaderProps {
    onComplete: () => void;
}

const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
    const overlayRef = useRef<HTMLDivElement>(null);
    const svgPathRef = useRef<SVGPathElement>(null);
    const counterRef = useRef<HTMLDivElement>(null);
    const nameRef = useRef<HTMLDivElement>(null);
    const [count, setCount] = useState(0);

    const words = ['Hello', 'Hola', 'Bonjour', 'Konnichiwa', 'Nǐ hǎo', 'Olá', 'Ni Aloha', 'Privet', 'Halo'];
    const [wordIndex, setWordIndex] = useState(0);

    // Swap kata setiap beberapa ms
    useEffect(() => {
        if (wordIndex === words.length - 1) return;
        const timeout = setTimeout(() => {
            setWordIndex(p => p + 1);
        }, wordIndex === 0 ? 500 : 150); // Tahan kata "Hello" agak lama, sisanya cepat
        return () => clearTimeout(timeout);
    }, [wordIndex, words.length]);

    const W = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const H = typeof window !== 'undefined' ? window.innerHeight : 900;

    useEffect(() => {
        const overlay = overlayRef.current;
        const path = svgPathRef.current;
        const counter = counterRef.current;
        const name = nameRef.current;
        if (!overlay || !path || !counter || !name) return;

        /* ── Lock scroll selama preloader aktif ── */
        document.body.style.overflow = 'hidden';

        /* ── 1. Animasi counter 0 → 100 ── */
        const obj = { val: 0 };
        const countTween = gsap.to(obj, {
            val: 100,
            duration: 1.8,
            ease: 'power2.inOut',
            onUpdate: () => {
                setCount(Math.round(obj.val));
            },
        });

        /* ── 2. Greetings reveal — slide up utuh ── */
        gsap.fromTo(name,
            { y: 50, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 0.8,
                ease: 'power3.out',
                delay: 0.2,
            }
        );

        /* ── 3. Exit sequence setelah counting selesai ── */
        const exitTl = gsap.timeline({
            delay: 2.1,
            onComplete: () => {
                document.body.style.overflow = '';
                onComplete();
            },
        });

        // a. Counter + nama fade ke atas
        exitTl.to([counter, name], {
            y: -28,
            opacity: 0,
            duration: 0.55,
            ease: 'power3.in',
            stagger: 0.05,
        });

        // b. Kurva menggelembung ke bawah
        exitTl.to(path, {
            attr: { d: buildPath(W, H, CURVE) },
            duration: 0.42,
            ease: 'power2.in',
        }, '-=0.25');

        // c. Slide panel ke atas off-screen + flatten kurva
        exitTl.to(overlay, {
            y: -(H + CURVE),
            duration: 0.9,
            ease: 'power4.inOut',
        }, '-=0.1');

        exitTl.to(path, {
            attr: { d: buildPath(W, H, 0) },
            duration: 0.9,
            ease: 'power4.inOut',
        }, '<');

        return () => {
            countTween.kill();
            exitTl.kill();
            document.body.style.overflow = '';
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const name = 'ADIPRANA';

    return (
        <div
            ref={overlayRef}
            className="preloader-overlay fixed inset-0 z-[500] bg-[#0f0f0f] flex flex-col"
            style={{ willChange: 'transform' }}
        >
            {/* ── Grain texture overlay ── */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.035]"
                style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                    backgroundSize: '200px 200px',
                }}
            />

            {/* ── Top-left: label ── */}
            <div className="absolute top-8 left-8 md:top-10 md:left-12">
                <span className="text-[9px] uppercase tracking-[0.4em] text-white/20 font-medium">
                    Portfolio
                </span>
            </div>

            {/* ── Top-right: year ── */}
            <div className="absolute top-8 right-8 md:top-10 md:right-12">
                <span className="text-[9px] uppercase tracking-[0.4em] text-white/20 font-medium tabular-nums">
                    2026
                </span>
            </div>

            {/* ── Center: greetings sequence (Snellenberg style) ── */}
            <div className="flex-1 flex items-center justify-center px-8">
                <div
                    ref={nameRef}
                    className="flex items-center gap-4 md:gap-5 overflow-hidden"
                >
                    <span className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 rounded-full bg-white shrink-0 mt-1 md:mt-1.5" />
                    <h1 className="flex m-0 text-[10vw] md:text-[4vw] font-medium tracking-tight text-white leading-none select-none">
                        {words[wordIndex]}
                    </h1>
                </div>
            </div>

            {/* ── Bottom row: counter + tagline ── */}
            <div className="px-8 md:px-12 pb-10 md:pb-12 flex items-end justify-between">

                {/* Counter */}
                <div ref={counterRef} className="flex items-baseline gap-1">
                    <span
                        className="text-[11vw] md:text-[7vw] font-bold text-white leading-none tabular-nums"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                        {String(count).padStart(2, '0')}
                    </span>
                    <span className="text-[3vw] md:text-[2vw] font-light text-white/30 mb-1">
                        %
                    </span>
                </div>

                {/* Tagline */}
                <div className="hidden md:flex flex-col items-end gap-1">
                    <span className="text-[9px] uppercase tracking-[0.35em] text-white/20 font-medium">
                        Web Developer & Designer
                    </span>
                    <span className="text-[9px] uppercase tracking-[0.35em] text-white/15 font-medium">
                        Based in Bali, ID
                    </span>
                </div>
            </div>

            {/* ── SVG kurva di bawah panel (exit animation) ── */}
            <svg
                className="absolute bottom-0 left-0 w-full pointer-events-none"
                style={{
                    height: `${CURVE * 2}px`,
                    transform: 'translateY(50%)',
                }}
                preserveAspectRatio="none"
                viewBox={`0 0 ${W} ${H}`}
                xmlns="http://www.w3.org/2000/svg"
            >
                <path
                    ref={svgPathRef}
                    d={buildPath(W, H, 0)}
                    fill="#0f0f0f"
                />
            </svg>
        </div>
    );
};

export default Preloader;
