import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { gsap } from 'gsap';

/* ============================================================
   SVG CURVE TRANSITION  —  inspired by dennissnellenberg.com
   
   HOW IT WORKS:
   - A full-screen overlay with a dark background sits on top.
   - The top/bottom edges are SVG <path> elements with a cubic
     bezier "belly" that gives the organic wipe effect.
   - On ENTER  → overlay slides down from top  (covering screen)
   - On LEAVE  → overlay slides up   off screen (revealing page)
   - The SVG path morphs from a convex arc → flat → concave arc
     as the panel sweeps, creating the "inflating / deflating"
     curve feel seen on Snellenberg's site.
   ============================================================ */

const CURVE_AMPLITUDE = 200; // px — how deep the curve belly dips

// Build a cubic-bezier SVG path for the top edge of the overlay panel.
// `progress` goes from 0 (flat) to 1 (max curve)
function buildPath(width: number, height: number, curveY: number): string {
    return `M0,0 L${width},0 L${width},${height} Q${width / 2},${height + curveY} 0,${height} L0,0 Z`;
}

export const PageTransition = () => {
    const location = useLocation();
    const overlayRef = useRef<HTMLDivElement>(null);
    const svgPathRef = useRef<SVGPathElement>(null);
    const isFirstRender = useRef(true);

    const W = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const H = typeof window !== 'undefined' ? window.innerHeight : 900;

    /* ---- animate OUT: reveal new page ---- */
    const animateOut = () => {
        const overlay = overlayRef.current;
        const path = svgPathRef.current;
        if (!overlay || !path) return;

        const tl = gsap.timeline();

        // Start: overlay covers screen, flat bottom edge
        gsap.set(overlay, { y: 0, display: 'block' });
        gsap.set(path, { attr: { d: buildPath(W, H, 0) } });

        tl
            // 1. Inflate the curve belly downward
            .to(path, {
                attr: { d: buildPath(W, H, CURVE_AMPLITUDE) },
                duration: 0.4,
                ease: 'power2.in',
            })
            // 2. Slide entire overlay UP off-screen while flattening curve back
            .to(overlay, {
                y: `-${H + CURVE_AMPLITUDE}px`,
                duration: 0.85,
                ease: 'power4.inOut',
            }, '-=0.15')
            .to(path, {
                attr: { d: buildPath(W, H, 0) },
                duration: 0.85,
                ease: 'power4.inOut',
            }, '<')
            .set(overlay, { display: 'none' });
    };

    /* ---- animate IN: cover screen before route change ---- */
    const animateIn = (onComplete: () => void) => {
        const overlay = overlayRef.current;
        const path = svgPathRef.current;
        if (!overlay || !path) { onComplete(); return; }

        const tl = gsap.timeline({ onComplete });

        // Start: overlay sits ABOVE viewport
        gsap.set(overlay, { y: `-${H + CURVE_AMPLITUDE}px`, display: 'block' });
        gsap.set(path, { attr: { d: buildPath(W, H, -CURVE_AMPLITUDE) } });

        tl
            // Slide overlay DOWN into view
            .to(overlay, {
                y: '0px',
                duration: 0.85,
                ease: 'power4.inOut',
            })
            // Simultaneously flatten the leading curve
            .to(path, {
                attr: { d: buildPath(W, H, 0) },
                duration: 0.85,
                ease: 'power4.inOut',
            }, '<');
    };

    /* ---- on route change: IN → (React renders new route) → OUT ---- */
    useEffect(() => {
        // @ts-ignore
        if (location.state?.skipTransition) {
            gsap.set(overlayRef.current, { display: 'none' });
            return;
        }

        if (isFirstRender.current) {
            // First load: just do the reveal
            isFirstRender.current = false;
            animateOut();
            return;
        }

        // Cover → let React paint → reveal
        animateIn(() => {
            // Small tick so the new page DOM has settled
            requestAnimationFrame(() => {
                window.scrollTo(0, 0);
                animateOut();
            });
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname, location.state]);

    return (
        <>
            {/* ---- Label shown while overlay is covering ---- */}
            <div
                ref={overlayRef}
                className="fixed inset-0 z-[200] pointer-events-none"
                style={{ display: 'none' }}
            >
                {/* Dark panel */}
                <div className="absolute inset-0 bg-[#0f0f0f]" />

                {/* Route label centered */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-white text-[0.65rem] uppercase tracking-[0.35em] font-semibold opacity-60">
                        {location.pathname === '/' ? 'Home' : location.pathname.replace('/', '')}
                    </span>
                </div>

                {/* SVG curved bottom edge — clips the panel with an organic curve */}
                <svg
                    className="absolute bottom-0 left-0 w-full"
                    style={{ height: `${CURVE_AMPLITUDE * 2}px`, transform: 'translateY(50%)' }}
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
        </>
    );
};

export default PageTransition;
