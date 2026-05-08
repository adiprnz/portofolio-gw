import { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import * as THREE from 'three';
import Footer from '../Footer';

gsap.registerPlugin(ScrollTrigger);

/* =========================================================================
   TYPES
   ========================================================================= */
interface Skill {
    category: string;
    items: string[];
}

/* =========================================================================
   DATA
   ========================================================================= */
const skills: Skill[] = [
    { category: 'Frontend', items: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Framer Motion'] },
    { category: 'Design', items: ['Figma', 'UI/UX Design', 'Prototyping', 'Design Systems', 'Mobile Development'] },
    { category: 'Tools', items: ['GSAP', 'Git Hub', 'Vite', 'Vercel', 'Figma'] },
    { category: 'Backend', items: ['PHP', 'Laravel', 'MySQL', 'Firebase'] },
];

/* =========================================================================
   GLSL SHADERS
   ─────────────────────────────────────────────────────────────────────────
   Vertex   : passes UV coords to fragment stage
   Fragment : samples VideoTexture with liquid displacement math
              - Radial ripple rings from cursor (sin wave field)
              - Directional push along mouse delta vector
              - Organic turbulence (sin x cos noise, time-driven)
   ========================================================================= */
const VERT_SHADER = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG_SHADER = /* glsl */`
  precision highp float;

  uniform sampler2D uTexture;
  uniform vec2      uMouse;
  uniform vec2      uPrevMouse;
  uniform float     uTime;
  uniform float     uVelocity;
  uniform float     uStrength;
  uniform vec2      uRes;
  varying vec2      vUv;

  void main() {
    vec2 uv = vUv;

    vec2 aspect  = vec2(uRes.x / uRes.y, 1.0);
    vec2 toMouse = (uv - uMouse) * aspect;
    float dist   = length(toMouse);

    float ripple = smoothstep(0.45, 0.0, dist);
    float wave   = sin(dist * 18.0 - uTime * 4.5) * 0.5 + 0.5;
    float mask   = ripple * wave * uVelocity * uStrength;

    vec2 delta = uMouse - uPrevMouse;
    vec2 dir   = normalize(toMouse + 0.0001);

    float turb = sin(uv.x * 14.0 + uTime * 1.3)
               * cos(uv.y * 11.0 - uTime * 1.7)
               * 0.011 * uStrength;

    vec2 displaced = uv
      - dir   * mask  * 0.07
      + delta * ripple * 0.5
      + vec2(turb, turb * 0.65);

    gl_FragColor = texture2D(uTexture, displaced);
  }
`;

/* =========================================================================
   LiquidVideoCanvas
   ─────────────────────────────────────────────────────────────────────────
   Creates a hidden <video> element, feeds it into THREE.VideoTexture,
   then runs the liquid distort shader on top of the live video frames.
   ========================================================================= */
interface LiquidVideoCanvasProps {
    videoSrc: string;
}

const LiquidVideoCanvas: React.FC<LiquidVideoCanvasProps> = ({ videoSrc }) => {
    const mountRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mount = mountRef.current;
        if (!mount) return;

        /* ── Hidden <video> ── */
        const video = document.createElement('video');
        video.src = videoSrc;
        video.loop = true;
        video.muted = true;       // required for autoplay
        video.playsInline = true;       // required on iOS
        video.autoplay = true;
        video.crossOrigin = 'anonymous';
        video.style.display = 'none';
        document.body.appendChild(video);

        video.play().catch(() => {
            const resume = () => { video.play(); document.removeEventListener('click', resume); };
            document.addEventListener('click', resume);
        });

        /* ── Renderer ── */
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(mount.clientWidth, mount.clientHeight);
        renderer.setClearColor(0x000000, 0);
        mount.appendChild(renderer.domElement);

        /* ── Scene / Camera ── */
        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
        camera.position.z = 1;

        /* ── VideoTexture ── */
        const texture = new THREE.VideoTexture(video);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.format = THREE.RGBAFormat;

        /* ── Cover-fit (runs after video metadata loads) ── */
        const fitTexture = () => {
            if (!video.videoWidth || !video.videoHeight) return;
            const vidAspect = video.videoWidth / video.videoHeight;
            const canvasAspect = mount!.clientWidth / mount!.clientHeight;
            let sx = 1, sy = 1;
            if (canvasAspect > vidAspect) { sy = vidAspect / canvasAspect; }
            else { sx = canvasAspect / vidAspect; }
            texture.repeat.set(sx, sy);
            texture.offset.set((1 - sx) / 2, (1 - sy) / 2);
        };
        video.addEventListener('loadedmetadata', fitTexture);

        /* ── Uniforms ── */
        const uniforms = {
            uTexture: { value: texture },
            uMouse: { value: new THREE.Vector2(0.5, 0.5) },
            uPrevMouse: { value: new THREE.Vector2(0.5, 0.5) },
            uTime: { value: 0 },
            uVelocity: { value: 0 },
            uStrength: { value: 1.0 },
            uRes: { value: new THREE.Vector2(mount.clientWidth, mount.clientHeight) },
        };

        /* ── Plane + ShaderMaterial ── */
        const geo = new THREE.PlaneGeometry(1, 1);
        const mat = new THREE.ShaderMaterial({
            vertexShader: VERT_SHADER,
            fragmentShader: FRAG_SHADER,
            uniforms,
            transparent: true,
        });
        scene.add(new THREE.Mesh(geo, mat));

        /* ── Mouse tracking ── */
        let mouse = new THREE.Vector2(0.5, 0.5);
        let velocity = 0;
        let targetVel = 0;

        const onMove = (e: MouseEvent) => {
            const rect = mount!.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width;
            const ny = 1 - (e.clientY - rect.top) / rect.height;
            const dx = nx - mouse.x;
            const dy = ny - mouse.y;
            targetVel = Math.min(Math.sqrt(dx * dx + dy * dy) * 80, 1.0);
            mouse.set(nx, ny);
        };
        const onLeave = () => { targetVel = 0; };

        mount.addEventListener('mousemove', onMove);
        mount.addEventListener('mouseleave', onLeave);

        /* ── Resize ── */
        const onResize = () => {
            renderer.setSize(mount.clientWidth, mount.clientHeight);
            uniforms.uRes.value.set(mount.clientWidth, mount.clientHeight);
            fitTexture();
        };
        window.addEventListener('resize', onResize);

        /* ── Animation loop ── */
        let rafId: number;
        const clock = new THREE.Clock();

        const animate = () => {
            rafId = requestAnimationFrame(animate);

            // Upload the latest decoded video frame to the GPU
            texture.needsUpdate = true;

            const t = clock.getElapsedTime();
            velocity += (targetVel - velocity) * 0.07;
            targetVel *= 0.90;

            uniforms.uTime.value = t;
            uniforms.uVelocity.value = velocity;
            uniforms.uPrevMouse.value.lerp(uniforms.uMouse.value, 0.14);
            uniforms.uMouse.value.lerp(mouse, 0.10);

            renderer.render(scene, camera);
        };
        animate();

        /* ── Cleanup ── */
        return () => {
            cancelAnimationFrame(rafId);
            mount.removeEventListener('mousemove', onMove);
            mount.removeEventListener('mouseleave', onLeave);
            window.removeEventListener('resize', onResize);
            video.removeEventListener('loadedmetadata', fitTexture);
            video.pause();
            if (document.body.contains(video)) document.body.removeChild(video);
            renderer.dispose();
            mat.dispose();
            geo.dispose();
            texture.dispose();
            if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
        };
    }, [videoSrc]);

    return (
        <div
            ref={mountRef}
            className="absolute inset-0 w-full h-full cursor-none"
            style={{ zIndex: 0 }}
        />
    );
};

/* =========================================================================
   CUSTOM LIQUID CURSOR
   ========================================================================= */
const LiquidCursor: React.FC<{ containerRef: React.RefObject<HTMLElement | null> }> = ({ containerRef }) => {
    const dotRef = useRef<HTMLDivElement>(null);
    const ringRef = useRef<HTMLDivElement>(null);
    const hintRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = containerRef.current;
        const dot = dotRef.current;
        const ring = ringRef.current;
        const hint = hintRef.current;
        if (!el || !dot || !ring || !hint) return;

        let mx = -200, my = -200, rx = -200, ry = -200, raf: number;

        const onMove = (e: MouseEvent) => {
            const r = el.getBoundingClientRect();
            mx = e.clientX - r.left;
            my = e.clientY - r.top;
            dot.style.opacity = ring.style.opacity = hint.style.opacity = '1';
        };
        const hide = () => { dot.style.opacity = ring.style.opacity = hint.style.opacity = '0'; };

        el.addEventListener('mousemove', onMove);
        el.addEventListener('mouseleave', hide);

        const loop = () => {
            raf = requestAnimationFrame(loop);
            rx += (mx - rx) * 0.11;
            ry += (my - ry) * 0.11;
            dot.style.transform = `translate(${mx - 3}px, ${my - 3}px)`;
            ring.style.transform = `translate(${rx - 22}px, ${ry - 22}px)`;
            hint.style.transform = `translate(${rx - 36}px, ${ry + 28}px)`;
        };
        loop();

        return () => {
            cancelAnimationFrame(raf);
            el.removeEventListener('mousemove', onMove);
            el.removeEventListener('mouseleave', hide);
        };
    }, [containerRef]);

    return (
        <>
            <div ref={dotRef} className="pointer-events-none absolute w-1.5 h-1.5 rounded-full bg-white opacity-0 transition-opacity duration-150"
                style={{ zIndex: 200, top: 0, left: 0, mixBlendMode: 'difference' }} />
            <div ref={ringRef} className="pointer-events-none absolute w-11 h-11 rounded-full border border-white opacity-0 transition-opacity duration-150"
                style={{ zIndex: 200, top: 0, left: 0, mixBlendMode: 'difference' }} />
            <div ref={hintRef} className="pointer-events-none absolute opacity-0 transition-opacity duration-150 whitespace-nowrap"
                style={{ zIndex: 200, top: 0, left: 0 }}>
                <span className="text-[8px] uppercase tracking-[0.25em] text-white/50">distort</span>
            </div>
        </>
    );
};

/* =========================================================================
   SECTION — HERO
   ========================================================================= */
const AboutHero = () => {
    const sectionRef = useRef<HTMLElement>(null);
    const pinWrapRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    const textRef = useRef<HTMLDivElement>(null);

    useGSAP(() => {
        const chars = textRef.current?.querySelectorAll('.about-hero-char');
        if (!chars?.length) return;
        gsap.set(chars, { y: '110%', opacity: 0 });
        gsap.to(chars, { y: 0, opacity: 1, duration: 1.2, stagger: 0.025, ease: 'power4.out', delay: 0.3 });
        gsap.fromTo('.about-hero-sub', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.95 });
        gsap.fromTo('.about-scroll-hint', { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 1.5, ease: 'power2.out' });
    }, { scope: textRef });

    useGSAP(() => {
        const pin = pinWrapRef.current;
        const inner = innerRef.current;
        if (!pin || !inner) return;

        // Perspective on the pin wrapper so 3-D child transforms look right
        gsap.set(pin, { perspective: 1200 });

        ScrollTrigger.create({
            trigger: pin,
            start: 'top top',
            end: '+=100%',
            pin: true,
            pinSpacing: true,
            scrub: 1.2,
            onUpdate: (self) => {
                const p = self.progress; // 0 → 1

                // Zoom out enough so the tilted card never clips the viewport.
                // scale 1 → 0.60 gives plenty of room for the 3-D rotation.
                const scale = 1 - p * 0.40;          // 1.00 → 0.60
                const rotateX = p * 18;                 // 0 → 18 deg  (tilt forward)
                const rotateY = p * -12;                // 0 → -12 deg (lean left)
                const rotateZ = p * 3;                  // 0 → 3 deg   (slight roll)
                const opacity = p < 0.45
                    ? 1
                    : 1 - (p - 0.45) * 1.82;           // hold full → fade in last 55%
                const borderR = p * 32;

                gsap.set(inner, {
                    scale,
                    rotateX,
                    rotateY,
                    rotateZ,
                    opacity: Math.max(0, opacity),
                    borderRadius: `${borderR}px`,
                    transformOrigin: 'center center',
                    transformPerspective: 1200,
                    overflow: 'hidden',
                });
            },
            onRefreshInit: () => {
                gsap.set(inner, { clearProps: 'all' });
            },
        });

        // Force a global refresh after a short delay to ensure all 
        // secondary sections have measured their positions correctly 
        // after the hero's pin-spacer is added.
        const timer = setTimeout(() => {
            ScrollTrigger.refresh();
        }, 100);

        return () => {
            clearTimeout(timer);
        };
    }, { scope: pinWrapRef });

    return (
        <div ref={pinWrapRef} className="relative w-full" style={{ height: '100vh' }}>
            <div ref={innerRef} className="absolute inset-0 will-change-transform">
                <section ref={sectionRef}
                    className="relative w-full h-full flex flex-col justify-end px-8 md:px-16 pb-12 md:pb-16 pt-32 overflow-hidden"
                    style={{ background: '#080808' }}
                >
                    {/* Video with WebGL Liquid Distort */}
                    <LiquidVideoCanvas videoSrc="/messi_vid.mp4" />

                    {/* Gradient vignette */}
                    <div className="absolute inset-0 pointer-events-none" style={{
                        background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.15) 45%, rgba(0,0,0,0.50) 100%)',
                        zIndex: 1,
                    }} />

                    <LiquidCursor containerRef={sectionRef} />

                    <span className="about-hero-sub absolute top-32 left-8 md:left-16 text-[10px] uppercase tracking-[0.3em] text-white/50 font-medium opacity-0"
                        style={{ zIndex: 10 }}>About — 01</span>

                    <div ref={textRef} className="relative" style={{ zIndex: 10 }}>
                        <div className="overflow-hidden py-1">
                            <h1 className="text-[14vw] md:text-[10vw] font-bold leading-[0.85] tracking-tighter text-white m-0">
                                {'About'.split('').map((char, i) => (
                                    <span key={i} className="about-hero-char inline-block opacity-0">{char}</span>
                                ))}
                            </h1>
                        </div>
                        <div className="overflow-hidden py-1">
                            <h1 className="text-[14vw] md:text-[11vw] font-bold leading-[0.85] tracking-tighter m-0 text-transparent"
                                style={{ WebkitTextStroke: '1.5px rgba(255,255,255,0.65)' }}>
                                {'Adiprana'.split('').map((char, i) => (
                                    <span key={i} className="about-hero-char inline-block opacity-0">{char}</span>
                                ))}
                            </h1>
                        </div>
                        <div className="about-hero-sub mt-10 flex flex-col md:flex-row gap-6 md:items-end justify-between opacity-0">
                            <p className="max-w-sm text-sm md:text-base text-white/55 leading-relaxed font-light">
                                A creative developer based in Bali, Indonesia — obsessed with building
                                digital things that feel as good as they look.
                            </p>
                            <span className="text-[10px] uppercase tracking-[0.25em] text-white/35">Web Developer & Designer</span>
                        </div>
                    </div>

                    <div className="about-scroll-hint opacity-0 absolute bottom-10 right-8 md:right-16 flex items-center gap-3" style={{ zIndex: 10 }}>
                        <span className="text-[10px] uppercase tracking-[0.25em] text-white/35">Scroll</span>
                        <div className="w-10 h-px bg-white/20" />
                    </div>
                    <div className="about-scroll-hint opacity-0 absolute bottom-10 left-8 md:left-16" style={{ zIndex: 10 }}>
                        <span className="text-[9px] uppercase tracking-[0.3em] text-white/25">Move cursor to distort ✦</span>
                    </div>
                </section>
            </div>
        </div>
    );
};

/* =========================================================================
   SECTION — PORTRAIT + INTRO TEXT
   ========================================================================= */
const AboutIntro = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start end', 'end start'] });
    const imageY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);

    useGSAP(() => {
        gsap.fromTo('.about-img-clip', { clipPath: 'inset(100% 0% 0% 0%)' },
            {
                clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'power4.inOut',
                scrollTrigger: { trigger: containerRef.current, start: 'top 70%', toggleActions: 'restart none none reverse' }
            });
        gsap.fromTo('.intro-line', { y: 60, opacity: 0 },
            {
                y: 0, opacity: 1, stagger: 0.12, duration: 0.9, ease: 'power3.out',
                scrollTrigger: { trigger: containerRef.current, start: 'top 65%', toggleActions: 'restart none none reverse' }
            });
        gsap.fromTo('.intro-tag', { y: 20, opacity: 0 },
            {
                y: 0, opacity: 1, stagger: 0.08, duration: 0.7, ease: 'power2.out', delay: 0.4,
                scrollTrigger: { trigger: containerRef.current, start: 'top 65%', toggleActions: 'restart none none reverse' }
            });
    }, { scope: containerRef });

    return (
        <section ref={containerRef} className="px-8 md:px-16 pt-12 pb-12 md:pt-20 md:pb-20 grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-24 items-start">
            <div className="relative">
                <div className="about-img-clip overflow-hidden rounded-sm" style={{ clipPath: 'inset(100% 0% 0% 0%)' }}>
                    <motion.div style={{ y: imageY }} ref={imageRef}>
                        <img src="/messi.png" alt="Adiprana"
                            className="w-full h-[70vh] object-cover object-top grayscale hover:grayscale-0 transition-all duration-700"
                            draggable={false} />
                    </motion.div>
                </div>
                <div className="intro-tag opacity-0 absolute -bottom-6 -right-4 bg-dark text-background text-[10px] uppercase tracking-[0.2em] px-5 py-3">
                    Est. 2026 · Bali, ID
                </div>
            </div>
            <div className="flex flex-col justify-end gap-8 pt-16 md:pt-32">
                <div className="overflow-hidden">
                    <p className="intro-line opacity-0 text-2xl md:text-3xl font-medium tracking-tight text-dark leading-[1.2]">
                        I'm a front-end developer<br />with an eye for design.
                    </p>
                </div>
                <div className="overflow-hidden">
                    <p className="intro-line opacity-0 text-base font-light text-gray-500 leading-relaxed max-w-sm">
                        I build interactive, performant websites that bridge the gap between beautiful
                        design and clean engineering. Every pixel, every animation, every interaction is intentional.
                    </p>
                </div>
                <div className="overflow-hidden">
                    <p className="intro-line opacity-0 text-base font-light text-gray-500 leading-relaxed max-w-sm">
                        When I'm not coding, I'm studying typography, studying motion design, or
                        convincing my friends that whitespace is not wasted space.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                    {['Good at team', 'Remote-friendly', 'Fast learner', 'Detail-oriented'].map((tag) => (
                        <span key={tag} className="intro-tag opacity-0 px-4 py-2 rounded-full border border-gray-200 text-[11px] uppercase tracking-[0.15em] text-gray-500">{tag}</span>
                    ))}
                </div>
            </div>
        </section>
    );
};

/* =========================================================================
   SECTION — SERVICES
   ========================================================================= */
const AboutServices = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const services = [
        { num: '01', title: 'Web Development', desc: 'Building fast, accessible, and scalable web applications with modern technologies.' },
        { num: '02', title: 'UI/UX Design', desc: 'Designing intuitive interfaces that guide users with clarity and delight.' },
        { num: '03', title: 'Graphic Design', desc: "Creating powerful visual identities and digital assets that communicate a brand's unique story." },
        { num: '04', title: 'Mobile Development', desc: 'Crafting cross-platform mobile experiences that feel native, performance-driven, and user-centric.' },
    ];
    useGSAP(() => {
        gsap.fromTo('.services-label', { opacity: 0, x: -20 },
            { opacity: 1, x: 0, duration: 0.8, ease: 'power2.out', scrollTrigger: { trigger: containerRef.current, start: 'top 75%', toggleActions: 'restart none none reverse' } });
        gsap.fromTo('.services-line', { scaleX: 0 },
            { scaleX: 1, duration: 1.2, ease: 'power3.inOut', transformOrigin: 'left center', scrollTrigger: { trigger: containerRef.current, start: 'top 72%', toggleActions: 'restart none none reverse' } });
        gsap.fromTo('.service-card', { y: 80, opacity: 0 },
            { y: 0, opacity: 1, stagger: 0.15, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.service-card', start: 'top 80%', toggleActions: 'restart none none reverse' } });
    }, { scope: containerRef });
    return (
        <section ref={containerRef} className="px-8 md:px-16 pt-12 pb-12 md:pt-20 md:pb-20">
            <div className="flex items-center gap-6 mb-16">
                <span className="services-label opacity-0 text-[10px] uppercase tracking-[0.3em] text-gray-400 font-medium whitespace-nowrap">What I Do — 02</span>
                <div className="services-line flex-1 h-px bg-gray-200 origin-left" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-gray-100">
                {services.map((s) => <ServiceCard key={s.num} {...s} />)}
            </div>
        </section>
    );
};

const ServiceCard = ({ num, title, desc }: { num: string; title: string; desc: string }) => {
    const [hovered, setHovered] = useState(false);
    return (
        <motion.div className="service-card opacity-0 bg-background p-8 md:p-10 flex flex-col gap-6 cursor-default group relative overflow-hidden"
            onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
            <motion.div className="absolute inset-0 bg-dark" initial={{ y: '100%' }}
                animate={{ y: hovered ? 0 : '100%' }} transition={{ duration: 0.5, ease: [0.33, 1, 0.68, 1] }} />
            <div className="relative z-10">
                <span className="text-[10px] uppercase tracking-[0.25em] font-medium transition-colors duration-500"
                    style={{ color: hovered ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)' }}>{num}</span>
            </div>
            <h3 className="relative z-10 text-xl md:text-2xl font-bold tracking-tight transition-colors duration-500"
                style={{ color: hovered ? '#ffffff' : '#0f0f0f' }}>{title}</h3>
            <p className="relative z-10 text-sm leading-relaxed transition-colors duration-500"
                style={{ color: hovered ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)' }}>{desc}</p>
            <div className="relative z-10 mt-auto">
                <motion.svg width="18" height="18" viewBox="0 0 18 18" fill="none"
                    animate={{ x: hovered ? 4 : 0, y: hovered ? -4 : 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
                    <path d="M2 16L16 2M16 2H6M16 2V12" stroke={hovered ? '#ffffff' : '#0f0f0f'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </motion.svg>
            </div>
        </motion.div>
    );
};

/* =========================================================================
   SECTION — SKILLS
   ========================================================================= */
const AboutSkills = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    useGSAP(() => {
        gsap.fromTo('.skills-label', { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.8, ease: 'power2.out', scrollTrigger: { trigger: containerRef.current, start: 'top 75%', toggleActions: 'restart none none reverse' } });
        gsap.fromTo('.skills-line', { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.inOut', transformOrigin: 'left center', scrollTrigger: { trigger: containerRef.current, start: 'top 72%', toggleActions: 'restart none none reverse' } });
        gsap.fromTo('.skill-group', { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.skill-group', start: 'top 80%', toggleActions: 'restart none none reverse' } });
        gsap.fromTo('.skill-tag', { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.04, duration: 0.5, ease: 'back.out(1.4)', scrollTrigger: { trigger: '.skill-tag', start: 'top 82%', toggleActions: 'restart none none reverse' } });
    }, { scope: containerRef });
    return (
        <section ref={containerRef} className="px-8 md:px-16 pt-12 pb-12 md:pt-20 md:pb-20 bg-[#f5f5f3]">
            <div className="flex items-center gap-6 mb-16">
                <span className="skills-label opacity-0 text-[10px] uppercase tracking-[0.3em] text-gray-400 font-medium whitespace-nowrap">Skills — 03</span>
                <div className="skills-line flex-1 h-px bg-gray-300 origin-left" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-10 md:gap-16">
                {skills.map((group) => (
                    <div key={group.category} className="skill-group opacity-0 flex flex-col gap-5">
                        <span className="text-[10px] uppercase tracking-[0.25em] text-gray-400 font-medium">{group.category}</span>
                        <div className="flex flex-col gap-2">
                            {group.items.map((item) => (
                                <span key={item} className="skill-tag opacity-0 text-sm font-medium text-dark py-2 border-b border-gray-200 flex items-center justify-between group cursor-default">
                                    {item}
                                    <span className="opacity-0 group-hover:opacity-100 transition-opacity text-blue-700 text-xs">✦</span>
                                </span>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
};

/* =========================================================================
   PANEL DECORATIVE ELEMENTS
   ========================================================================= */

// Panel 1 — Messi: sticky note photo (uploaded image)
const MessiDecor = ({ isDark }: { isDark: boolean }) => (
    <div className="absolute right-[5vw] md:right-[7vw] top-1/2 -translate-y-1/2 pointer-events-none z-10">
        <img
            src="/messi_argentina.png"
            alt="Messi"
            draggable={false}
            className="w-[220px] sm:w-[300px] md:w-[380px] h-auto opacity-20 md:opacity-100"
            style={{
                filter: `drop-shadow(0 20px 40px rgba(0,0,0,${isDark ? '0.6' : '0.25'}))`,
                animation: 'messiStickyFloat 4s ease-in-out infinite',
                transformOrigin: '20% 5%',
                userSelect: 'none',
            } as React.CSSProperties}
        />
        <style>{`
            @keyframes messiStickyFloat {
                0%, 100% { transform: rotate(-2deg); }
                50%       { transform: rotate(3deg); }
            }
        `}</style>
    </div>
);

// Panel 2 — Sepak Bola: full editorial sports layout with interactive ball physics
const FootballDecor = ({ isDark }: { isDark: boolean }) => {
    const ballRef = useRef<HTMLDivElement>(null);
    const shadowRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const rafRef = useRef<number | null>(null);

    const [isMobile, setIsMobile] = useState(false);
    useEffect(() => {
        const update = () => setIsMobile(window.innerWidth < 768);
        update(); window.addEventListener('resize', update);
        return () => window.removeEventListener('resize', update);
    }, []);

    const posRef = useRef({ x: 0, y: 0 });
    const velRef = useRef({ x: 0, y: 0 });
    const rotRef = useRef(0);
    const movingRef = useRef(false);
    const draggingRef = useRef(false);
    const lastMousePos = useRef({ x: 0, y: 0, time: 0 });

    const [kickCount, setKickCount] = useState(0);
    const [hint, setHint] = useState(true);
    const [particles, setParticles] = useState<{ id: number; x: number; y: number; tx: number; ty: number; e: string }[]>([]);

    const BALL_D = isMobile ? 100 : 160;   // diameter px
    const BALL_R = BALL_D / 2;
    const GRAVITY = 0.52;
    const BOUNCE = 0.65;
    const WALL_FRICTION = 0.98;
    const FLOOR_FRICTION = 0.992;
    const EMOJIS = ['⚡', '💨', '🌟', '🔥', '✨', '💫'];

    useEffect(() => {
        const panel = panelRef.current;
        if (!panel) return;
        const { width, height } = panel.getBoundingClientRect();
        // Start ball in the right half area
        posRef.current = { x: width * 0.72, y: height - BALL_R - 10 };
        applyTransform();
    }, []);

    const applyTransform = () => {
        if (ballRef.current) {
            ballRef.current.style.left = `${posRef.current.x - BALL_R}px`;
            ballRef.current.style.top = `${posRef.current.y - BALL_R}px`;
            ballRef.current.style.transform = `rotate(${rotRef.current}deg)`;
        }
        if (shadowRef.current) {
            const panel = panelRef.current;
            if (!panel) return;
            const floorY = panel.getBoundingClientRect().height - 10;
            const dist = floorY - posRef.current.y;
            const sc = Math.max(0.25, 1 - dist / floorY);
            shadowRef.current.style.left = `${posRef.current.x - 50}px`;
            shadowRef.current.style.opacity = String(sc * 0.3);
            shadowRef.current.style.transform = `scaleX(${sc})`;
        }
    };

    const loop = () => {
        const panel = panelRef.current;
        if (!panel) return;
        const { width, height } = panel.getBoundingClientRect();

        velRef.current.y += GRAVITY;
        posRef.current.x += velRef.current.x;
        posRef.current.y += velRef.current.y;
        rotRef.current += velRef.current.x * 1.8;

        if (posRef.current.x + BALL_R > width) { posRef.current.x = width - BALL_R; velRef.current.x *= -BOUNCE; velRef.current.y *= WALL_FRICTION; }
        if (posRef.current.x - BALL_R < 0) { posRef.current.x = BALL_R; velRef.current.x *= -BOUNCE; velRef.current.y *= WALL_FRICTION; }
        if (posRef.current.y - BALL_R < 0) { posRef.current.y = BALL_R; velRef.current.y *= -BOUNCE; }
        if (posRef.current.y + BALL_R > height - 10) { posRef.current.y = height - 10 - BALL_R; velRef.current.y *= -BOUNCE; velRef.current.x *= FLOOR_FRICTION; }

        applyTransform();

        const spd = Math.hypot(velRef.current.x, velRef.current.y);
        if (spd < 0.15) { velRef.current = { x: 0, y: 0 }; movingRef.current = false; return; }

        rafRef.current = requestAnimationFrame(loop);
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const startTime = performance.now();
        let hasMoved = false;
        draggingRef.current = true;
        setHint(false);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        movingRef.current = true;
        velRef.current = { x: 0, y: 0 };
        lastMousePos.current = { x: startX, y: startY, time: startTime };

        const onMove = (ev: PointerEvent) => {
            if (!draggingRef.current) return;
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (!hasMoved && Math.hypot(dx, dy) > 5) hasMoved = true;
            const panel = panelRef.current;
            if (!panel) return;
            const rect = panel.getBoundingClientRect();
            posRef.current.x = Math.max(BALL_R, Math.min(rect.width - BALL_R, ev.clientX - rect.left));
            posRef.current.y = Math.max(BALL_R, Math.min(rect.height - 10 - BALL_R, ev.clientY - rect.top));
            const now = performance.now();
            const dt = Math.max(1, now - lastMousePos.current.time);
            velRef.current.x = ((ev.clientX - lastMousePos.current.x) / dt) * 12;
            velRef.current.y = ((ev.clientY - lastMousePos.current.y) / dt) * 12;
            rotRef.current += velRef.current.x * 2;
            lastMousePos.current = { x: ev.clientX, y: ev.clientY, time: now };
            applyTransform();
        };

        const onUp = () => {
            draggingRef.current = false;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            const duration = performance.now() - startTime;
            if (!hasMoved && duration < 250) {
                setKickCount(c => c + 1);
                const angle = (Math.random() * 160 - 80) * (Math.PI / 180);
                const speed = 20 + Math.random() * 12;
                velRef.current.x = Math.sin(angle) * speed;
                velRef.current.y = -(Math.cos(angle) * speed);
                const ballEl = ballRef.current;
                if (ballEl) {
                    const r = ballEl.getBoundingClientRect();
                    const cx = r.left + r.width / 2;
                    const cy = r.top + r.height / 2;
                    const newP = Array.from({ length: 6 }, (_, i) => {
                        const a = (i / 6) * 360 + Math.random() * 40;
                        return { id: Date.now() + i, x: cx, y: cy, tx: Math.cos(a * Math.PI / 180) * 70, ty: Math.sin(a * Math.PI / 180) * 70 - 20, e: EMOJIS[i % EMOJIS.length] };
                    });
                    setParticles(prev => [...prev, ...newP]);
                    setTimeout(() => setParticles(prev => prev.filter(p => !newP.find(n => n.id === p.id))), 750);
                }
            } else {
                if (Math.abs(velRef.current.x) < 0.5 && Math.abs(velRef.current.y) < 0.5) velRef.current.y = -5;
            }
            rafRef.current = requestAnimationFrame(loop);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    };

    useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

    const c = isDark ? {
        sub: 'rgba(255,255,255,0.22)',
        accent: 'rgba(255,255,255,0.07)',
        accentStrong: 'rgba(255,255,255,0.13)',
        text: 'rgba(255,255,255,0.55)',
        divider: 'rgba(255,255,255,0.1)',
        statBg: 'rgba(255,255,255,0.05)',
        statBorder: 'rgba(255,255,255,0.12)',
        jerseyNum: 'rgba(255,255,255,0.04)',
        fieldLine: 'rgba(255,255,255,0.06)',
    } : {
        sub: 'rgba(28,29,32,0.3)',
        accent: 'rgba(28,29,32,0.04)',
        accentStrong: 'rgba(28,29,32,0.09)',
        text: 'rgba(28,29,32,0.5)',
        divider: 'rgba(28,29,32,0.1)',
        statBg: 'rgba(28,29,32,0.03)',
        statBorder: 'rgba(28,29,32,0.1)',
        jerseyNum: 'rgba(28,29,32,0.035)',
        fieldLine: 'rgba(28,29,32,0.055)',
    };

    // Player stats to show editorially
    const stats = [
        { label: 'Position', value: 'RW' },
        { label: 'Favorite Club', value: 'Barcelona' },
        { label: 'Number', value: '10' },
    ];

    return (
        <div
            ref={panelRef}
            style={{
                position: 'absolute', inset: 0,
                pointerEvents: 'none',
                overflow: 'hidden',
                zIndex: 2,
            }}
        >
            <style>{`
                @keyframes fbBallIdle {
                    0%,100% { transform:rotate(-2deg) translateY(0); }
                    50%     { transform:rotate(2deg)  translateY(-6px); }
                }
                @keyframes fbHint {
                    0%,100% { opacity:.4; transform:translateX(0); }
                    50%     { opacity:.85; transform:translateX(4px); }
                }
                @keyframes fbParticle {
                    0%   { opacity:1; transform:translate(0,0) scale(1.1); }
                    100% { opacity:0; transform:translate(var(--tx),var(--ty)) scale(.3); }
                }
                @keyframes fbCountPop {
                    0%  { transform:scale(1); }
                    40% { transform:scale(1.45); }
                    100%{ transform:scale(1); }
                }
                @keyframes fbRipple {
                    0%   { transform:scale(1);   opacity:.6; }
                    100% { transform:scale(2.4); opacity:0;  }
                }
                @keyframes fbStatSlide {
                    0%   { opacity:0; transform:translateY(12px); }
                    100% { opacity:1; transform:translateY(0); }
                }
                @keyframes fbPulse {
                    0%,100% { opacity:0.5; }
                    50%     { opacity:1; }
                }
                @keyframes fbArcDraw {
                    from { stroke-dashoffset: 400; }
                    to   { stroke-dashoffset: 0; }
                }
                @keyframes fbDotOrbit {
                    from { transform: rotate(0deg) translateX(140px) rotate(0deg); }
                    to   { transform: rotate(360deg) translateX(140px) rotate(-360deg); }
                }
            `}</style>

            {/* ── BACKGROUND: Field Arc (top-right quadrant) ── */}
            <svg
                style={{ position: 'absolute', top: 0, right: 0, width: '55%', height: '100%', pointerEvents: 'none' }}
                viewBox="0 0 500 600"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                preserveAspectRatio="xMaxYMid slice"
            >
                {/* Penalty arc */}
                <circle cx="500" cy="300" r="220" stroke={c.fieldLine} strokeWidth="1" fill="none" />
                <circle cx="500" cy="300" r="155" stroke={c.fieldLine} strokeWidth="0.8" fill="none" strokeDasharray="6 5" />
                {/* Centre line vertical */}
                <line x1="50" y1="0" x2="50" y2="600" stroke={c.fieldLine} strokeWidth="0.8" />
                {/* Goal mouth */}
                <rect x="400" y="220" width="100" height="160" stroke={c.fieldLine} strokeWidth="1" fill="none" />
                <rect x="450" y="260" width="60" height="80" stroke={c.fieldLine} strokeWidth="0.6" fill="none" />
                {/* Penalty spot */}
                <circle cx="380" cy="300" r="3" fill={c.fieldLine} />
                {/* Diagonal rule lines */}
                <line x1="100" y1="0" x2="500" y2="450" stroke={c.fieldLine} strokeWidth="0.5" strokeDasharray="3 8" />
                <line x1="0" y1="150" x2="500" y2="580" stroke={c.fieldLine} strokeWidth="0.5" strokeDasharray="3 8" />
            </svg>

            {/* ── Background Silhouette — giant man kicking ball ── */}
            <div
                className="absolute -right-[15vw] -bottom-[10vh] pointer-events-none select-none z-0 overflow-hidden"
                style={{ width: '60vw', maxWidth: 800, opacity: isDark ? 0.04 : 0.035 }}
            >
                <img
                    src="/man_kick_ball.png"
                    alt="Man Kick Ball"
                    style={{
                        width: '100%', height: 'auto',
                        filter: isDark ? 'invert(1)' : 'none',
                        display: 'block'
                    }}
                />
            </div>

            {/* ── Stats column — right side ── */}
            <div
                className="absolute right-[4vw] md:right-[6vw] top-1/2 -translate-y-1/2 opacity-10 md:opacity-100 scale-90 md:scale-100 z-10"
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 0,
                    width: 180,
                    animation: 'fbStatSlide 0.8s ease-out 0.3s both',
                }}>
                {/* Header label */}
                <div style={{
                    fontSize: 9,
                    letterSpacing: '0.35em',
                    textTransform: 'uppercase',
                    color: c.sub,
                    marginBottom: 16,
                    paddingBottom: 10,
                    borderBottom: `1px solid ${c.divider}`,
                }}>
                    Player Profile
                </div>

                {stats.map((s, idx) => (
                    <div key={idx} style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        padding: '12px 0',
                        borderBottom: `1px solid ${c.divider}`,
                    }}>
                        <span style={{
                            fontSize: 9,
                            letterSpacing: '0.3em',
                            textTransform: 'uppercase',
                            color: c.sub,
                        }}>{s.label}</span>
                        <span style={{
                            fontSize: 22,
                            fontWeight: 700,
                            letterSpacing: '-0.03em',
                            color: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(28,29,32,0.7)',
                            lineHeight: 1.2,
                        }}>{s.value}</span>
                    </div>
                ))}

                {/* Club crest placeholder — minimalist rings */}
                <div style={{
                    marginTop: 18,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                }}>
                    <div style={{
                        width: 28, height: 28,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <img
                            src="/fc_barcelona.svg"
                            alt="FC Barcelona"
                            style={{
                                width: 18, height: 'auto',
                                filter: isDark ? 'invert(1) opacity(0.35)' : 'opacity(0.4)'
                            }}
                        />
                    </div>
                    <span style={{
                        fontSize: 9,
                        letterSpacing: '0.2em',
                        textTransform: 'uppercase',
                        color: c.sub,
                    }}>F.C. Barcelona</span>
                </div>
            </div>

            {/* ── Horizontal rule + small caption bottom-left ── */}
            <div style={{
                position: 'absolute',
                left: '8vw',
                bottom: 36,
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                width: '38%',
            }}>
                <div style={{ height: 1, flex: 1, background: c.divider }} />
                <span style={{
                    fontSize: 9,
                    letterSpacing: '0.3em',
                    textTransform: 'uppercase',
                    color: c.sub,
                    whiteSpace: 'nowrap',
                }}>
                    kick the ball ⚽
                </span>
            </div>

            {/* ── Kick counter badge ── */}
            {kickCount > 0 && (
                <div style={{
                    position: 'absolute', top: 40, left: '8vw',
                    background: c.statBg,
                    border: `1px solid ${c.statBorder}`,
                    borderRadius: 4, padding: '5px 14px',
                    fontSize: 10, letterSpacing: '0.2em',
                    color: c.text, pointerEvents: 'none',
                    display: 'flex', alignItems: 'center', gap: 6,
                    animation: 'fbCountPop .3s ease-out',
                    textTransform: 'uppercase',
                }}>
                    <span>⚽</span>
                    <span>{kickCount} kicks</span>
                </div>
            )}

            {/* ── Floating hint ── */}
            {hint && (
                <div style={{
                    position: 'absolute', bottom: 110, right: '6vw',
                    fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
                    color: c.sub, pointerEvents: 'none',
                    display: 'flex', alignItems: 'center', gap: 6,
                    animation: 'fbHint 2s ease-in-out infinite',
                }}>
                    <span style={{ fontSize: 14 }}>👟</span> click / drag
                </div>
            )}

            {/* ── Shadow ── */}
            <div
                ref={shadowRef}
                style={{
                    position: 'absolute',
                    bottom: 6,
                    width: 100, height: 12,
                    background: 'radial-gradient(ellipse, rgba(0,0,0,0.35) 0%, transparent 70%)',
                    transformOrigin: 'center',
                    pointerEvents: 'none',
                    left: 0,
                }}
            />

            {/* ── Particles ── */}
            {particles.map(p => (
                <div key={p.id} style={{
                    position: 'fixed', left: p.x, top: p.y,
                    fontSize: 16, pointerEvents: 'none', zIndex: 9999,
                    ['--tx' as string]: `${p.tx}px`,
                    ['--ty' as string]: `${p.ty}px`,
                    animation: 'fbParticle .7s ease-out forwards',
                }}>{p.e}</div>
            ))}

            {/* ── THE BALL ── */}
            <div
                ref={ballRef}
                onPointerDown={handlePointerDown}
                style={{
                    position: 'absolute',
                    width: BALL_D, height: BALL_D,
                    cursor: 'inherit',
                    pointerEvents: 'auto',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    zIndex: 4,
                    animation: movingRef.current ? 'none' : 'fbBallIdle 2.8s ease-in-out infinite',
                    filter: isDark ? 'drop-shadow(0 12px 24px rgba(0,0,0,0.5))' : 'drop-shadow(0 12px 32px rgba(0,0,0,0.18))',
                }}
            >
                <img
                    src="/football.jpg"
                    alt="football"
                    draggable={false}
                    style={{
                        width: '100%', height: '100%',
                        objectFit: 'contain', display: 'block',
                        borderRadius: '50%', pointerEvents: 'none',
                    }}
                />
                <div key={kickCount} style={{
                    position: 'absolute', inset: -8,
                    borderRadius: '50%',
                    border: `2px solid ${isDark ? 'rgba(255,255,255,0.4)' : 'rgba(28,29,32,0.25)'}`,
                    animation: kickCount > 0 ? 'fbRipple .6s ease-out forwards' : 'none',
                    pointerEvents: 'none',
                }} />
            </div>
        </div>
    );
};

// Panel 3 — Sekolah RPL: code brackets + book + chip icon
const SchoolDecor = ({ isDark }: { isDark: boolean }) => {
    const c = isDark ? {
        sub: 'rgba(255,255,255,0.22)',
        text: 'rgba(255,255,255,0.55)',
        divider: 'rgba(255,255,255,0.1)',
        cardBg: 'rgba(255,255,255,0.04)',
        cardBorder: 'rgba(255,255,255,0.1)',
        codeBg: 'rgba(255,255,255,0.05)',
        codeText: 'rgba(96,165,250,0.7)',
        gridLine: 'rgba(255,255,255,0.04)',
        tagBg: 'rgba(96,165,250,0.08)',
        tagBorder: 'rgba(96,165,250,0.22)',
        tagText: 'rgba(96,165,250,0.75)',
    } : {
        sub: 'rgba(28,29,32,0.3)',
        text: 'rgba(28,29,32,0.5)',
        divider: 'rgba(28,29,32,0.1)',
        cardBg: 'rgba(28,29,32,0.03)',
        cardBorder: 'rgba(28,29,32,0.1)',
        codeBg: 'rgba(28,29,32,0.04)',
        codeText: 'rgba(37,99,235,0.65)',
        gridLine: 'rgba(28,29,32,0.05)',
        tagBg: 'rgba(37,99,235,0.06)',
        tagBorder: 'rgba(37,99,235,0.2)',
        tagText: 'rgba(37,99,235,0.7)',
    };


    return (
        <div
            style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 2 }}
        >
            <style>{`
                @keyframes scSlide {
                    0%   { opacity:0; transform:translateY(14px); }
                    100% { opacity:1; transform:translateY(0);    }
                }
                @keyframes scBarGrow {
                    from { width:0; }
                }
                @keyframes scFloatUp {
                    0%,100% { transform:translateY(0px);  }
                    50%     { transform:translateY(-7px); }
                }
                @keyframes scGridPulse {
                    0%,100% { opacity:0.5; }
                    50%     { opacity:1;   }
                }
                @keyframes scTypeCursor {
                    0%,49%  { opacity:1; }
                    50%,100%{ opacity:0; }
                }
                @keyframes scCodeBlink {
                    0%,100% { opacity:0.55; }
                    50%     { opacity:1;    }
                }
                @keyframes scOrbit {
                    from { transform: rotate(0deg) translateX(90px) rotate(0deg); }
                    to   { transform: rotate(360deg) translateX(90px) rotate(-360deg); }
                }
                @keyframes scPulseRing {
                    0%   { transform:scale(1);   opacity:0.4; }
                    100% { transform:scale(1.6); opacity:0;   }
                }
                @keyframes scFloatUp {
                    0%, 100% { transform: translateY(0); }
                    50%      { transform: translateY(-20px); }
                }
            `}</style>

            {/* ── Background: dot-grid pattern ── */}
            <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <pattern id="scGrid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                        <circle cx="1" cy="1" r="1" fill={c.gridLine} />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#scGrid)" style={{ animation: 'scGridPulse 6s ease-in-out infinite' }} />
                {/* diagonal accent lines */}
                <line x1="0" y1="0" x2="100%" y2="60%" stroke={c.gridLine} strokeWidth="0.5" strokeDasharray="6 12" />
                <line x1="100%" y1="100%" x2="30%" y2="0" stroke={c.gridLine} strokeWidth="0.5" strokeDasharray="4 10" />
            </svg>

            {/* ── Background student image ── */}
            <div
                className="absolute -right-[6vw] -bottom-[5vh] pointer-events-none select-none z-0"
                style={{
                    width: '55vw', maxWidth: 780, opacity: isDark ? 0.06 : 0.055,
                    animation: 'scFloatUp 6s ease-in-out infinite'
                }}
            >
                <img
                    src="/student.png"
                    alt="Student"
                    style={{
                        width: '100%', height: 'auto',
                        display: 'block',
                        filter: isDark ? 'invert(1) grayscale(1)' : 'grayscale(1)',
                    }}
                />
            </div>

            {/* ── Big faint bracket background ── */}
            <div style={{
                position: 'absolute', right: '6vw', top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 'clamp(180px, 25vw, 320px)',
                fontWeight: 100,
                fontFamily: 'monospace',
                lineHeight: 1,
                color: isDark ? 'rgba(96,165,250,0.04)' : 'rgba(37,99,235,0.035)',
                pointerEvents: 'none',
                userSelect: 'none',
                letterSpacing: -16,
                animation: 'scCodeBlink 6s ease-in-out infinite',
            }}>{'</>'}</div>

            {/* ── Orbiting dot around bracket ── */}
            <div style={{
                position: 'absolute',
                right: 'calc(6vw + clamp(90px,12vw,160px))',
                top: '50%',
                width: 0, height: 0,
                pointerEvents: 'none',
            }}>
                <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: isDark ? 'rgba(96,165,250,0.35)' : 'rgba(37,99,235,0.3)',
                    position: 'absolute',
                    animation: 'scOrbit 8s linear infinite',
                }} />
                {/* pulse ring at center */}
                <div style={{
                    width: 12, height: 12, borderRadius: '50%',
                    border: `1px solid ${isDark ? 'rgba(96,165,250,0.2)' : 'rgba(37,99,235,0.2)'}`,
                    position: 'absolute',
                    marginLeft: -6, marginTop: -6,
                    animation: 'scPulseRing 2.5s ease-out infinite',
                }} />
            </div>
        </div>
    );
};

// Panel 4 — Vision: interactive terminal
const TerminalDecor = ({ isDark }: { isDark: boolean }) => {
    const navigate = useNavigate();
    const inputRef = useRef<HTMLInputElement>(null);
    const outputRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [lines, setLines] = useState<{ text: string; type: 'cmd' | 'info' | 'success' | 'error' | 'menu' }[]>([
        { text: 'portfolio-os v1.0.0 — type \'help\' to begin', type: 'info' },
        { text: '──────────────────────────────────', type: 'info' },
    ]);
    const audioCtx = useRef<AudioContext | null>(null);

    // ── Sound effect: tiny mechanical click ──
    const playClick = useCallback(() => {
        try {
            if (!audioCtx.current) audioCtx.current = new AudioContext();
            const ctx = audioCtx.current;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.setValueAtTime(1200, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.03);
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + 0.07);
        } catch { /* ignore — some browsers block AudioContext */ }
    }, []);

    // ── GSAP stagger on new output lines ──
    const animateNewLines = useCallback((count: number) => {
        if (!outputRef.current) return;
        const all = Array.from(outputRef.current.querySelectorAll('.t-line'));
        const fresh = all.slice(-count);
        gsap.fromTo(fresh, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.25, stagger: 0.07, ease: 'power2.out' });
    }, []);

    // ── Push lines and animate ──
    const pushLines = useCallback((newLines: typeof lines) => {
        setLines(prev => {
            const next = [...prev, ...newLines];
            // Keep terminal from growing unbounded
            return next.slice(-60);
        });
        setTimeout(() => animateNewLines(newLines.length), 20);
    }, [animateNewLines]);

    // ── Command processor ──
    const MENU_ITEMS = [
        { cmd: '.h', desc: 'go to Home' },
        { cmd: '.a', desc: 'go to About' },
        { cmd: '.c', desc: 'go to Contact' },
        { cmd: '.m', desc: 'show this menu' },
        { cmd: '.clear', desc: 'clear terminal' },
        { cmd: '.voice', desc: 'voice cmds info' },
        { cmd: 'help', desc: 'show help' },
    ];

    const runCommand = useCallback((raw: string) => {
        const cmd = raw.trim().toLowerCase();
        const echo = [{ text: `$ ${raw}`, type: 'cmd' as const }];

        if (cmd === '') { pushLines(echo); return; }

        if (cmd === '.m') {
            pushLines([
                ...echo,
                { text: '┌─ navigation menu ───────────────┐', type: 'info' as const },
                ...MENU_ITEMS.map(m => ({ text: `│  ${m.cmd.padEnd(10)} → ${m.desc}`, type: 'menu' as const })),
                { text: '└─────────────────────────────────┘', type: 'info' as const },
            ]);
            return;
        }
        if (cmd === 'help') {
            pushLines([
                ...echo,
                { text: 'available commands:', type: 'info' as const },
                ...MENU_ITEMS.map(m => ({ text: `  ${m.cmd.padEnd(10)} ${m.desc}`, type: 'menu' as const })),
            ]);
            return;
        }
        if (cmd === '.clear') {
            setLines([{ text: 'terminal cleared.', type: 'info' }]);
            return;
        }
        if (cmd === '.h') {
            pushLines([...echo, { text: '→ navigating to Home...', type: 'success' as const }]);
            setTimeout(() => navigate('/'), 500);
            return;
        }
        if (cmd === '.a') {
            pushLines([...echo, { text: '→ navigating to About...', type: 'success' as const }]);
            setTimeout(() => navigate('/about'), 500);
            return;
        }
        if (cmd === '.voice') {
            pushLines([
                ...echo,
                { text: '🎤 Voice commands are active!', type: 'success' as const },
                { text: 'Try saying:', type: 'info' as const },
                { text: '  "home", "about", "contact"', type: 'menu' as const },
                { text: '  "scroll down", "go up"', type: 'menu' as const },
                { text: '(Click the mic icon bottom-left)', type: 'info' as const }
            ]);
            return;
        }
        if (cmd === '.c') {
            pushLines([...echo, { text: '→ navigating to Contact...', type: 'success' as const }]);
            setTimeout(() => navigate('/contact'), 500);
            return;
        }
        pushLines([...echo, { text: `command not found: ${raw}  (type 'help')`, type: 'error' as const }]);
    }, [pushLines, navigate]);

    const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            const val = inputRef.current?.value || '';
            runCommand(val);
            if (inputRef.current) inputRef.current.value = '';
            return;
        }
        playClick();
    };

    // ── Auto-scroll to bottom ──
    useEffect(() => {
        if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }, [lines]);

    const tc = {
        bg: isDark ? 'rgba(10,10,12,0.92)' : 'rgba(245,245,243,0.96)',
        border: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(28,29,32,0.12)',
        titlebar: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(28,29,32,0.05)',
        text: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(28,29,32,0.8)',
        prompt: isDark ? '#4ade80' : '#16a34a',
        info: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(28,29,32,0.4)',
        success: isDark ? '#4ade80' : '#16a34a',
        error: isDark ? '#f87171' : '#dc2626',
        menu: isDark ? '#60a5fa' : '#2563eb',
        inputBg: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(28,29,32,0.04)',
        cursor: isDark ? '#4ade80' : '#16a34a',
    };

    const colorOf = (type: string) => {
        if (type === 'cmd') return tc.text;
        if (type === 'success') return tc.success;
        if (type === 'error') return tc.error;
        if (type === 'menu') return tc.menu;
        return tc.info;
    };

    return (
        <div
            ref={containerRef}
            className="absolute right-[3vw] md:right-[5vw] top-1/2 -translate-y-1/2 z-20
                       w-[min(90vw,360px)] md:w-[380px]
                       opacity-30 md:opacity-100"
            onClick={() => inputRef.current?.focus()}
        >
            <style>{`
                @keyframes termCursor { 0%,49%{opacity:1} 50%,100%{opacity:0} }
                @keyframes termBoot { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
                .t-line { animation: termBoot 0.2s ease-out both; }
            `}</style>

            {/* ── Title bar ── */}
            <div style={{
                background: tc.titlebar,
                border: `1px solid ${tc.border}`,
                borderBottom: 'none',
                borderRadius: '10px 10px 0 0',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
            }}>
                {['#ef4444', '#f59e0b', '#22c55e'].map((c, i) => (
                    <div key={i} style={{ width: 10, height: 10, borderRadius: '50%', background: c, opacity: 0.75 }} />
                ))}
                <span style={{ marginLeft: 6, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: tc.info, fontFamily: 'monospace' }}>
                    portfolio-os
                </span>
            </div>

            {/* ── Output area ── */}
            <div
                ref={outputRef}
                style={{
                    background: tc.bg,
                    border: `1px solid ${tc.border}`,
                    borderBottom: 'none',
                    height: 180,
                    overflowY: 'auto',
                    padding: '12px 14px',
                    fontFamily: 'monospace',
                    fontSize: 11,
                    lineHeight: 1.65,
                    scrollbarWidth: 'none',
                }}
            >
                {lines.map((l, i) => (
                    <div key={i} className="t-line" style={{ color: colorOf(l.type), whiteSpace: 'pre' }}>
                        {l.text}
                    </div>
                ))}
            </div>

            {/* ── Input row ── */}
            <div style={{
                background: tc.bg,
                border: `1px solid ${tc.border}`,
                borderTop: `1px solid ${tc.border}`,
                borderRadius: '0 0 10px 10px',
                display: 'flex',
                alignItems: 'center',
                padding: '8px 14px',
                gap: 8,
            }}>
                <span style={{ color: tc.prompt, fontFamily: 'monospace', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>$</span>
                <input
                    ref={inputRef}
                    defaultValue=""
                    onKeyDown={handleKey}
                    placeholder="type a command…"
                    autoComplete="off"
                    spellCheck={false}
                    style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: tc.text,
                        fontFamily: 'monospace',
                        fontSize: 12,
                        caretColor: tc.cursor,
                    }}
                />
            </div>

            {/* Mobile tap hint */}
            <div style={{
                marginTop: 8,
                textAlign: 'center',
                fontSize: 9,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: tc.info,
                fontFamily: 'monospace',
            }}>
                tap to type · type .m for menu · 🎤 voice enabled
            </div>
        </div>
    );
};

/* =========================================================================
   SECTION — MANIFESTO  (GSAP Horizontal Scroll — ScrollTrigger Pin + xPercent)
   ─────────────────────────────────────────────────────────────────────────
   The outer wrapper is PINNED for the entire scroll distance.
   The inner strip (4 × 100vw wide) is tweened from xPercent 0 → -75
   so each panel snaps into view one by one as the user scrolls down.
   This is exactly the "horizontal panels" pattern from the GSAP forum demo.
   ========================================================================= */
const MANIFESTO_PANELS = [
    {
        num: '01',
        label: 'Idol',
        heading: ['Lionel', 'Messi'],
        sub: 'La Pulga — the greatest of all time. His dedication, creativity, and humility inspire everything I do. If Messi never gives up, neither will I.',
        accent: false,
        decorType: 'messi',
    },
    {
        num: '02',
        label: 'Hobbies',
        heading: ['Football', 'Life'],
        sub: 'On the pitch or on the screen — football has taught me hard work, teamwork, and resilience. Every match is a life lesson.',
        accent: false,
        decorType: 'football',
    },
    {
        num: '03',
        label: 'Education',
        heading: ['Software', 'Engineering'],
        sub: 'I am a student at SMK Negeri 1 Denpasar, currently majoring in Software Engineering (RPL) — learning coding, system design, and building applications from scratch.',
        accent: true,
        decorType: 'school',
    },
    {
        num: '04',
        label: 'Vision',
        heading: ['Web', 'Developer'],
        sub: 'My dream is to become a professional Web Developer — building beautiful, fast, and meaningful digital experiences for millions of people.',
        accent: false,
        isMeta: true,
        decorType: 'webdev',
    },
];

// bg colours per panel — alternating dark/light for visual rhythm
const PANEL_THEMES = [
    { bg: '#1c1d20', text: '#ffffff', sub: 'rgba(255,255,255,0.6)', num: 'rgba(255,255,255,0.15)', border: 'rgba(255,255,255,0.15)' },
    { bg: '#ffffff', text: '#1c1d20', sub: 'rgba(28,29,32,0.6)', num: 'rgba(28,29,32,0.1)', border: 'rgba(28,29,32,0.15)' },
    { bg: '#1c1d20', text: '#ffffff', sub: 'rgba(255,255,255,0.6)', num: 'rgba(255,255,255,0.15)', border: 'rgba(255,255,255,0.15)' },
    { bg: '#ffffff', text: '#1c1d20', sub: 'rgba(28,29,32,0.6)', num: 'rgba(28,29,32,0.1)', border: 'rgba(28,29,32,0.15)' },
];

const AboutManifesto = () => {
    const outerRef = useRef<HTMLDivElement>(null);   // pinned wrapper
    const stripRef = useRef<HTMLDivElement>(null);   // horizontal strip
    const totalPanels = MANIFESTO_PANELS.length;

    useGSAP(() => {
        const strip = stripRef.current;
        if (!strip) return;

        // ── 1. Pin the outer wrapper and tween the strip horizontally ──
        const tl = gsap.timeline({
            scrollTrigger: {
                trigger: outerRef.current,
                pin: true,
                scrub: 1,
                start: 'top top',
                // each panel needs one full viewport of scroll
                end: () => `+=${(totalPanels - 1) * window.innerWidth}`,
                snap: {
                    snapTo: 1 / (totalPanels - 1),
                    duration: { min: 0.3, max: 0.6 },
                    ease: 'power1.inOut',
                },

            },
        });

        // slide the whole strip leftward
        tl.to(strip, {
            xPercent: -(100 * (totalPanels - 1)) / totalPanels,
            ease: 'none',
        });

        // ── 2. Per-panel text reveal (triggered relative to the strip position) ──
        MANIFESTO_PANELS.forEach((_, i) => {
            const heading = strip.querySelectorAll<HTMLElement>(`.mp-heading-${i}`);
            const subEl = strip.querySelector<HTMLElement>(`.mp-sub-${i}`);

            gsap.fromTo(heading,
                { yPercent: 60, opacity: 0 },
                {
                    yPercent: 0, opacity: 1,
                    stagger: 0.12, duration: 1.1, ease: 'power4.out',
                    scrollTrigger: {
                        containerAnimation: tl,
                        trigger: strip.querySelectorAll<HTMLElement>(`.mp-panel-${i}`)[0],
                        start: 'left 75%',
                        toggleActions: 'play none none reverse',
                    },
                }
            );
            if (subEl) {
                gsap.fromTo(subEl,
                    { opacity: 0, y: 20 },
                    {
                        opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', delay: 0.25,
                        scrollTrigger: {
                            containerAnimation: tl,
                            trigger: strip.querySelectorAll<HTMLElement>(`.mp-panel-${i}`)[0],
                            start: 'left 70%',
                            toggleActions: 'play none none reverse',
                        },
                    }
                );
            }
        });

    }, { scope: outerRef });

    return (
        /* ── outer wrapper — this gets pinned ── */
        <div
            ref={outerRef}
            className="relative overflow-hidden"
            style={{ height: '100vh', width: '100%' }}
        >


            {/* scroll hint — only on first panel */}
            <div className="absolute bottom-10 right-8 md:right-16 flex items-center gap-3 z-50 pointer-events-none">
                <span style={{ fontSize: 10, letterSpacing: '0.25em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.25)' }}>
                    scroll
                </span>
                <div style={{ width: 32, height: 1, background: 'rgba(255,255,255,0.15)' }} />
            </div>

            {/* ── horizontal strip — 4 panels side-by-side ── */}
            <div
                ref={stripRef}
                style={{
                    display: 'flex',
                    width: `${totalPanels * 100}vw`,
                    height: '100%',
                    willChange: 'transform',
                }}
            >
                {MANIFESTO_PANELS.map((panel, i) => {
                    const theme = PANEL_THEMES[i];
                    const isFootballPanel = panel.decorType === 'football';
                    const encodedColor = encodeURIComponent(theme.text);
                    const shoeCursorUrl = `url("data:image/svg+xml,%3Csvg fill='${encodedColor}' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='40px' height='40px' viewBox='0 0 480.043 480.043' xml:space='preserve'%3E%3Cg%3E%3Cpath d='M432.7,341.222c-4-0.1-8-0.1-12.4-0.1c-6.5,0-12.199,0.1-17.8,0.4l5.7,31.299c0.2,1.301,1.4,2.201,2.7,2.201h27.7c1.3,0,2.399-0.9,2.699-2.201l6.5-31.6c-1.699,0-3.3,0-5,0C439.601,341.321,436.3,341.321,432.7,341.222z'/%3E%3Cpath d='M334.3,373.321c0.2,1.301,1.4,2.201,2.7,2.201h27.7c1.3,0,2.4-0.9,2.7-2.201l6.2-30.6c-12.301,0.5-27.601,1-44.5,1.5L334.3,373.321z'/%3E%3Cpath d='M119.4,377.622c0.2,1.3,1.4,2.199,2.7,2.199h27.7c1.3,0,2.4-0.899,2.7-2.199l5.8-28.5c-17.5,0.4-32.6,0.699-43.9,0.9L119.4,377.622z'/%3E%3Cpath d='M49.8,343.722l6.2,33.9c0.2,1.3,1.4,2.199,2.7,2.199h27.7c1.3,0,2.4-0.899,2.7-2.199l5.7-27.7c-14.8-0.7-30.2-3.601-44.4-8.3C49.9,342.321,49.7,343.022,49.8,343.722z'/%3E%3Cpath d='M437.7,145.422c-10.7,0-9.7,32.4-32.5,40.7c-11,4-21.6,5.6-30.9,5.6c-16.6,0-29.3-4.9-34-9.5c-7.399-7.2,59.801-29.9,45.4-49.4l-22-29.5c-1.5-2-3.8-3.1-6.1-3.1c-1.5,0-3,0.5-4.4,1.5l-73.8,54.2c0,0-28.2,0-33.1,16.5c0,0-0.801-0.1-2.201-0.1c-6.1,0-22.699,1.3-27.199,15.2c0,0-69.9,13.8-111.6,36.2c-41.6,22.301-105.3,21-105.3,56.5s56.4,59.2,101.1,59.2c44.7,0,269-6.8,300.4-8.601c6.7-0.399,13-0.5,18.9-0.5c8.399,0,15.899,0.201,22.5,0.201c23.8,0,36.1-3,36.5-30.301c0.6-40.199,5.5-102.4-25.101-141.3C446.4,149.222,441.3,145.422,437.7,145.422z M292.2,302.222h-37c-0.7,0-1.3-0.3-1.8-0.699l-80.3-73.5c-1.6-1.5-0.9-4.1,1.1-4.6l28-7.5c0.9-0.2,1.9,0,2.5,0.6l89.399,81C295.9,299.122,294.7,302.222,292.2,302.222z M366.9,302.122l-39-0.5c-0.7,0-1.3-0.301-1.8-0.7l-99.601-90.3c-1.6-1.5-1-4.1,1.1-4.7l27.9-7.5c0.9-0.2,1.801,0,2.5,0.6l110.8,98.299C370.601,299.022,369.4,302.122,366.9,302.122z'/%3E%3C/g%3E%3C/svg%3E") 4 4, auto`;
                    return (
                        <div
                            key={i}
                            className={`mp-panel-${i}`}
                            style={{
                                width: '100vw',
                                height: '100%',
                                background: theme.bg,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'center',
                                padding: '0 5vw',
                                position: 'relative',
                                flexShrink: 0,
                                borderRight: `1px solid ${theme.border}`,
                                ...(isFootballPanel && { cursor: shoeCursorUrl }),
                            }}
                        >
                            {/* panel number — faint top-right */}
                            <span style={{
                                position: 'absolute', top: 40, right: 48,
                                fontSize: 11, letterSpacing: '0.3em',
                                textTransform: 'uppercase',
                                color: theme.num, userSelect: 'none',
                            }}>
                                {panel.num} / 0{totalPanels}
                            </span>

                            {/* decorative element per panel */}
                            {panel.decorType === 'messi' && <MessiDecor isDark={i % 2 === 0} />}
                            {panel.decorType === 'football' && <FootballDecor isDark={i % 2 === 0} />}
                            {panel.decorType === 'school' && <SchoolDecor isDark={i % 2 === 0} />}
                            {panel.decorType === 'webdev' && <TerminalDecor isDark={i % 2 === 0} />}

                            {/* label chip */}
                            <span style={{
                                display: 'inline-block',
                                fontSize: 10, letterSpacing: '0.3em',
                                textTransform: 'uppercase',
                                color: theme.sub,
                                border: `1px solid ${theme.border}`,
                                borderRadius: 99, padding: '6px 16px',
                                marginBottom: 40, alignSelf: 'flex-start',
                            }}>
                                {panel.label}
                            </span>

                            {/* heading lines */}
                            <div style={{ overflow: 'hidden', marginBottom: 8 }}>
                                {panel.heading.map((line, li) => {
                                    const isAccentLine = panel.accent && li === 0;
                                    return (
                                        <div key={li} style={{ overflow: 'hidden', paddingBottom: 4 }}>
                                            <p
                                                className={`mp-heading-${i}`}
                                                style={{
                                                    margin: 0,
                                                    fontSize: 'clamp(2.5rem, 8vw, 7rem)',
                                                    fontWeight: 800,
                                                    letterSpacing: '-0.03em',
                                                    lineHeight: 1.0,
                                                    color: isAccentLine ? '#60a5fa' : theme.text,
                                                    opacity: 0,   // GSAP will animate this
                                                    willChange: 'transform, opacity',
                                                }}
                                            >
                                                {line}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* sub-text */}
                            <p
                                className={`mp-sub-${i}`}
                                style={{
                                    marginTop: 28, maxWidth: 480,
                                    fontSize: 'clamp(0.85rem, 1.2vw, 1.1rem)',
                                    fontWeight: 300, lineHeight: 1.7,
                                    color: theme.sub, opacity: 0,
                                    willChange: 'transform, opacity',
                                }}
                            >
                                {panel.sub}
                            </p>

                            {/* meta badges — only on last panel */}
                            {panel.isMeta && (
                                <div style={{ display: 'flex', gap: 12, marginTop: 40, flexWrap: 'wrap' }}>
                                    {['Frontend Dev', 'UI / UX',].map((tag) => (
                                        <span key={tag} style={{
                                            fontSize: 11, letterSpacing: '0.15em',
                                            textTransform: 'uppercase',
                                            color: theme.sub,
                                            border: `1px solid ${theme.border}`,
                                            borderRadius: 99, padding: '8px 18px',
                                        }}>
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Optional: Add custom ornaments here later if needed */}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

/* =========================================================================
   SECTION — CTA
   ========================================================================= */
const BTN_W = 200, BTN_H = 144, DETECT_RADIUS = 150, DODGE_STRENGTH = 200, EDGE_PAD = 24;

const AboutCTA = () => {
    const sectionRef = useRef<HTMLElement>(null);
    const [btnPos, setBtnPos] = useState<{ x: number; y: number } | null>(null);
    const [isNear, setIsNear] = useState(false);

    useEffect(() => {
        const s = sectionRef.current;
        if (!s) return;
        const { width, height } = s.getBoundingClientRect();
        setBtnPos({ x: width - BTN_W - 80, y: height - BTN_H - 48 });
    }, []);

    const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
        const s = sectionRef.current;
        if (!s || btnPos === null) return;
        const rect = s.getBoundingClientRect();
        const mx = e.clientX - rect.left, my = e.clientY - rect.top;
        const bx = btnPos.x + BTN_W / 2, by = btnPos.y + BTN_H / 2;
        const dx = mx - bx, dy = my - by;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < DETECT_RADIUS && dist > 0) {
            setIsNear(true);
            const f = (DETECT_RADIUS - dist) / DETECT_RADIUS;
            setBtnPos({ x: Math.max(EDGE_PAD, Math.min(rect.width - BTN_W - EDGE_PAD, btnPos.x - (dx / dist) * DODGE_STRENGTH * f)), y: Math.max(EDGE_PAD, Math.min(rect.height - BTN_H - EDGE_PAD, btnPos.y - (dy / dist) * DODGE_STRENGTH * f)) });
        } else { setIsNear(false); }
    };

    useGSAP(() => {
        gsap.fromTo('.cta-content', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: sectionRef.current, start: 'top 75%', toggleActions: 'restart none none reverse' } });
    }, { scope: sectionRef });

    return (
        <section ref={sectionRef} className="relative px-8 md:px-16 pt-20 pb-20 md:pt-32 md:pb-32 bg-background overflow-hidden"
            style={{ minHeight: 340 }} onMouseMove={handleMouseMove} onMouseLeave={() => setIsNear(false)}>
            <div className="cta-content opacity-0">
                <span className="text-[10px] uppercase tracking-[0.3em] text-gray-400 block mb-5">Let's ask questions — 04</span>
                <h2 className="text-[9vw] md:text-[5vw] font-bold tracking-tighter text-dark leading-[0.9]">Do you<br />have any questions?</h2>
            </div>
            <motion.span className="absolute bottom-8 right-8 text-[10px] uppercase tracking-[0.25em] text-gray-400 pointer-events-none select-none z-10"
                animate={{ opacity: isNear ? 1 : 0 }} transition={{ duration: 0.3 }}>awokawok*</motion.span>
            {btnPos !== null && (
                <motion.a href="mailto:adipranacahya@gmail.com" className="absolute flex items-center gap-4 cursor-pointer"
                    style={{ left: 0, top: 0 }} animate={{ x: btnPos.x, y: btnPos.y }}
                    transition={{ x: { type: 'spring', stiffness: 220, damping: 20, mass: 0.6 }, y: { type: 'spring', stiffness: 220, damping: 20, mass: 0.6 } }}
                    onClick={(e) => { if (isNear) e.preventDefault(); }}>
                    <div className="relative w-28 h-28 md:w-36 md:h-36 rounded-full border border-gray-300 flex items-center justify-center overflow-hidden select-none bg-white">
                        <span className="relative z-10 text-sm font-semibold uppercase tracking-[0.15em] text-dark">click here</span>
                    </div>
                    <motion.svg width="24" height="24" viewBox="0 0 24 24" fill="none" animate={{ rotate: isNear ? 135 : 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
                        <path d="M4 20L20 4M20 4H8M20 4V16" stroke="#0f0f0f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </motion.svg>
                </motion.a>
            )}
        </section>
    );
};

/* =========================================================================
   MAIN ABOUT PAGE
   ========================================================================= */
const AboutPage = () => (
    <div id="about" className="bg-background relative" style={{ minHeight: '100vh' }}>
        <AboutHero />
        <div className="mx-8 md:mx-16 h-px bg-gray-100" />
        <AboutIntro />
        <div className="mx-8 md:mx-16 h-px bg-gray-100" />
        <AboutServices />
        <AboutSkills />
        <AboutManifesto />
        <AboutCTA />
        <Footer />
    </div>
);

export default AboutPage;