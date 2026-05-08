import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

/* =========================================================================
   NUMBERED QUESTION ROW
   ─────────────────────────────────────────────────────────────────────────
   Perubahan dari versi sebelumnya:
   1. `activeQuestion` prop — saat row ini aktif, teks pertanyaan jadi putih
   2. onActivate callback — memberi tahu parent row mana yang sedang focused
   3. Tiap row punya ref sendiri untuk ScrollTrigger individual
   ========================================================================= */
interface QuestionRowProps {
    num: string;
    question: string;
    placeholder: string;
    name: string;
    type?: string;
    multiline?: boolean;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    isLast?: boolean;
    isActive: boolean;
    onActivate: () => void;
    onDeactivate: () => void;
}

const QuestionRow: React.FC<QuestionRowProps> = ({
    num, question, placeholder, name, type = 'text',
    multiline = false, value, onChange, isLast = false,
    isActive, onActivate, onDeactivate,
}) => {
    const rowRef = useRef<HTMLDivElement>(null);

    /* Per-row ScrollTrigger — slide up dari bawah saat masuk viewport */
    useEffect(() => {
        const el = rowRef.current;
        if (!el) return;

        gsap.fromTo(el,
            { y: 50, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 0.85,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: el,
                    start: 'top 88%',
                    toggleActions: 'play none none none',
                },
            }
        );
    }, []);

    return (
        <div
            ref={rowRef}
            className={`
                flex items-start gap-6 md:gap-10 py-8 md:py-10
                ${!isLast ? 'border-b border-white/[0.08]' : ''}
                transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)]
                group
            `}
            style={{ opacity: 0 }}
        >
            {/* Number */}
            <span
                className="text-[11px] font-medium tracking-[0.15em] mt-1 shrink-0 w-6 tabular-nums transition-colors duration-400"
                style={{ color: isActive ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.2)' }}
            >
                {num}
            </span>

            {/* Question + input */}
            <div className="flex-1 flex flex-col gap-3">
                {/* ── Teks pertanyaan: putih saat aktif, redup saat tidak ── */}
                <span
                    className="text-sm md:text-base font-light leading-snug transition-colors duration-400 ease-[cubic-bezier(0.76,0,0.24,1)]"
                    style={{ color: isActive ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.35)' }}
                >
                    {question}
                </span>

                <div className="relative">
                    {multiline ? (
                        <textarea
                            name={name}
                            value={value}
                            onChange={onChange}
                            onFocus={onActivate}
                            onBlur={onDeactivate}
                            placeholder={placeholder}
                            rows={4}
                            className="w-full bg-transparent text-white/80 text-base md:text-lg font-light outline-none resize-none leading-relaxed"
                            style={{ caretColor: 'rgba(255,255,255,0.8)' }}
                            placeholder-style="color: rgba(255,255,255,0.12)"
                        />
                    ) : (
                        <input
                            type={type}
                            name={name}
                            value={value}
                            onChange={onChange}
                            onFocus={onActivate}
                            onBlur={onDeactivate}
                            placeholder={placeholder}
                            className="w-full bg-transparent text-white/80 text-base md:text-lg font-light outline-none"
                            style={{ caretColor: 'rgba(255,255,255,0.8)' }}
                        />
                    )}

                    {/* Focus underline — grow dari kiri */}
                    <span
                        className="absolute -bottom-1 left-0 h-px bg-white/55 transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)]"
                        style={{ width: isActive ? '100%' : '0%' }}
                    />
                </div>
            </div>
        </div>
    );
};

/* =========================================================================
   SERVICE PILL
   Hover: border terang + bg subtle + teks terang
   Selected: solid border + bg + teks putih
   ========================================================================= */
interface ServicePillProps {
    label: string;
    selected: boolean;
    onClick: () => void;
}

const ServicePill: React.FC<ServicePillProps> = ({ label, selected, onClick }) => {
    const [hovered, setHovered] = useState(false);

    return (
        <motion.button
            type="button"
            onClick={onClick}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="service-pill relative px-5 py-2.5 rounded-full border text-[11px] uppercase tracking-[0.18em] font-medium overflow-hidden cursor-pointer"
            style={{
                borderColor: selected
                    ? 'rgba(255,255,255,0.75)'
                    : hovered
                        ? 'rgba(255,255,255,0.35)'
                        : 'rgba(255,255,255,0.1)',
                color: selected
                    ? 'rgba(255,255,255,0.95)'
                    : hovered
                        ? 'rgba(255,255,255,0.75)'
                        : 'rgba(255,255,255,0.28)',
                transition: 'all 0.3s cubic-bezier(0.76,0,0.24,1)',
            }}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 350, damping: 22 }}
        >
            {/* Background fill */}
            <motion.span
                className="absolute inset-0 rounded-full"
                animate={{
                    backgroundColor: selected
                        ? 'rgba(255,255,255,0.07)'
                        : hovered
                            ? 'rgba(255,255,255,0.04)'
                            : 'rgba(255,255,255,0)',
                }}
                transition={{ duration: 0.25 }}
            />
            <span className="relative z-10">{label}</span>

            {/* Selected dot indicator */}
            {selected && (
                <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/60"
                />
            )}
        </motion.button>
    );
};

/* =========================================================================
   SEND BUTTON
   ========================================================================= */
const SendButton: React.FC<{ loading: boolean; sent: boolean }> = ({ loading, sent }) => {
    const [hovered, setHovered] = useState(false);

    return (
        <motion.button
            type="submit"
            disabled={loading || sent}
            className="send-btn relative overflow-hidden rounded-full border border-white/20 px-10 py-4 md:px-12 md:py-5 cursor-pointer w-full md:w-auto"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            style={{ opacity: 0 }} /* GSAP akan reveal-kan */
        >
            <motion.span
                className="absolute inset-0 bg-white rounded-full"
                initial={{ scale: 0, opacity: 0 }}
                animate={hovered ? { scale: 1.15, opacity: 1 } : { scale: 0, opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.76, 0, 0.24, 1] }}
            />
            <span className="relative z-10 flex items-center justify-center gap-3">
                <AnimatePresence mode="wait">
                    {sent ? (
                        <motion.span key="sent"
                            initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}
                            className="text-[11px] uppercase tracking-[0.3em] font-semibold text-green-400">
                            Sent ✓
                        </motion.span>
                    ) : loading ? (
                        <motion.span key="loading"
                            initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}
                            className="text-[11px] uppercase tracking-[0.3em] font-semibold"
                            style={{ color: hovered ? '#0f0f0f' : 'rgba(255,255,255,0.5)' }}>
                            Sending…
                        </motion.span>
                    ) : (
                        <motion.span key="idle"
                            initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}
                            className="flex items-center gap-3">
                            <span className="text-[11px] uppercase tracking-[0.3em] font-semibold transition-colors duration-300"
                                style={{ color: hovered ? '#0f0f0f' : 'rgba(255,255,255,0.65)' }}>
                                Send message
                            </span>
                            <motion.svg width="14" height="14" viewBox="0 0 14 14" fill="none"
                                animate={hovered ? { x: 3, y: -3 } : { x: 0, y: 0 }}
                                transition={{ duration: 0.3 }}>
                                <path d="M1.5 12.5L12.5 1.5M12.5 1.5H4.5M12.5 1.5V9.5"
                                    stroke={hovered ? '#0f0f0f' : 'rgba(255,255,255,0.65)'}
                                    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </motion.svg>
                        </motion.span>
                    )}
                </AnimatePresence>
            </span>
        </motion.button>
    );
};

/* =========================================================================
   BLOOMING AVATAR — Monochrome Elegant Edition
   Perbaikan:
   1. Warna ikon → hitam/putih elegan (bukan warna brand)
   2. Safe hover zone → invisible circle yang menghubungkan avatar ke icons,
      sehingga mouse tidak "jatuh" saat berpindah ke icon
   3. Label kecil di bawah ikon untuk kejelasan
   4. Delay close 180ms agar mouse sempat berpindah ke icon
   ========================================================================= */

const SOCIAL_LINKS = [
    {
        label: 'Gmail',
        href: 'mailto:adipranacahya@gmail.com',
        tx: -65, ty: 0,
        icon: (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M20 4H4C2.9 4 2 4.9 2 6v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" fill="currentColor" />
            </svg>
        ),
    },
    {
        label: 'WhatsApp',
        href: 'https://wa.me/6289523874591',
        tx: -50, ty: 50,
        icon: (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" fill="currentColor" />
                <path d="M12 2C6.477 2 2 6.477 2 12c0 1.937.551 3.744 1.506 5.273L2 22l4.835-1.493A9.957 9.957 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18c-1.74 0-3.36-.5-4.727-1.362L4 20l1.388-3.178A7.944 7.944 0 014 12c0-4.418 3.582-8 8-8s8 3.582 8 8-3.582 8-8 8z" fill="currentColor" />
            </svg>
        ),
    },
    {
        label: 'Instagram',
        href: 'https://www.instagram.com/ad1.pr4na?igsh=MTlldGZyYTdrbWpidQ==',
        tx: -50, ty: -50,
        icon: (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" fill="currentColor" />
            </svg>
        ),
    },
];

const BloomingAvatar: React.FC = () => {
    const [hovered, setHovered] = useState(false);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    /* Delay close supaya mouse bisa berpindah dari avatar ke icon */
    const scheduleClose = () => {
        closeTimer.current = setTimeout(() => setHovered(false), 180);
    };
    const cancelClose = () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
    };

    return (
        <div
            className="hero-aside relative flex items-center justify-center"
            style={{ width: 84, height: 84, opacity: 0, overflow: 'visible' }}
            onMouseEnter={() => { cancelClose(); setHovered(true); }}
            onMouseLeave={scheduleClose}
        >
            {/* Blooming social icons */}
            {SOCIAL_LINKS.map((social, i) => (
                <motion.a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    /* Terima mouse events agar onMouseEnter/Leave icon bisa cancel close */
                    onMouseEnter={cancelClose}
                    onMouseLeave={scheduleClose}
                    className="absolute flex flex-col items-center justify-center rounded-full"
                    style={{
                        width: 44,
                        height: 44,
                        top: '50%',
                        left: '50%',
                        marginTop: -22,
                        marginLeft: -22,
                        /* Monochrome: bg gelap transparan + border putih tipis */
                        background: 'rgba(20,20,20,0.92)',
                        border: '1px solid rgba(255,255,255,0.18)',
                        backdropFilter: 'blur(10px)',
                        color: 'rgba(255,255,255,0.75)',
                        zIndex: 20,
                        pointerEvents: hovered ? 'auto' : 'none',
                        gap: 2,
                    }}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                    animate={
                        hovered
                            ? { x: social.tx, y: social.ty, scale: 1, opacity: 1 }
                            : { x: 0, y: 0, scale: 0, opacity: 0 }
                    }
                    transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 22,
                        delay: hovered ? i * 0.06 : (SOCIAL_LINKS.length - 1 - i) * 0.04,
                    }}
                    whileHover={{
                        scale: 1.18,
                        background: 'rgba(255,255,255,0.96)',
                        borderColor: 'rgba(255,255,255,0.9)',
                        color: '#141414',
                        transition: { duration: 0.18 },
                    }}
                >
                    {social.icon}
                </motion.a>
            ))}

            {/* Central avatar */}
            <motion.div
                className="relative w-20 h-20 rounded-full overflow-hidden cursor-pointer"
                style={{ zIndex: 10 }}
                animate={{
                    boxShadow: hovered
                        ? '0 0 0 2px rgba(255,255,255,0.35), 0 0 28px rgba(255,255,255,0.12)'
                        : '0 0 0 1px rgba(255,255,255,0.1)',
                }}
                transition={{ duration: 0.35, ease: [0.76, 0, 0.24, 1] }}
            >
                <img
                    src="/messi.png"
                    alt="Adiprana"
                    className="w-full h-full object-cover object-top grayscale"
                />
                <motion.div
                    className="absolute inset-0 rounded-full"
                    animate={{ backgroundColor: hovered ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0)' }}
                    transition={{ duration: 0.3 }}
                />
            </motion.div>
        </div>
    );
};

/* =========================================================================
   CONTACT PAGE
   ========================================================================= */
const ContactPage = () => {
    const pageRef = useRef<HTMLDivElement>(null);
    const heroRef = useRef<HTMLDivElement>(null);
    const formRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    /* Active question — mana yang sedang difocus */
    const [activeQuestion, setActiveQuestion] = useState<string | null>(null);

    /* Live local time WITA */
    const [localTime, setLocalTime] = useState('');
    useEffect(() => {
        const tick = () => {
            const wita = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Asia/Makassar',
                hour: '2-digit', minute: '2-digit', second: '2-digit',
                hour12: false,
            }).format(new Date());
            setLocalTime(wita + ' WITA');
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, []);

    const [form, setForm] = useState({
        name: '', contact_info: '', interest: '', topic: '', message: '',
    });
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!form.name || !form.contact_info || !form.message) {
            alert('Please fill out the required fields: Name, Contact, and Message.');
            return;
        }

        setLoading(true);

        try {
            const response = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    access_key: '696360da-f719-412a-a955-33b0056e49a9',
                    name: form.name,
                    contact_info: form.contact_info,
                    email: form.contact_info, // Duplicate for web3forms reply-to
                    interest: form.interest || 'Not specified',
                    topic: form.topic || 'No specific topic',
                    message: form.message,
                    subject: `New Contact Request from ${form.name}`
                })
            });

            const result = await response.json();

            if (result.success) {
                setSent(true);
                setForm({ name: '', contact_info: '', interest: '', topic: '', message: '' });
                setTimeout(() => setSent(false), 5000);
            } else {
                alert('Something went wrong: ' + result.message);
            }
        } catch (error) {
            console.error('Error submitting form:', error);
            alert('A network error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    /* ── Hero: char reveal + divider + aside ── */
    useGSAP(() => {
        if (!heroRef.current) return;

        gsap.fromTo('.hero-divider',
            { scaleX: 0 },
            { scaleX: 1, duration: 1.8, ease: 'power3.inOut', transformOrigin: 'left center', delay: 0.05 }
        );

        const chars = heroRef.current.querySelectorAll('.hero-char');
        gsap.set(chars, { y: '110%', opacity: 0 });
        gsap.to(chars, {
            y: 0, opacity: 1, duration: 1.1,
            stagger: 0.02, ease: 'power4.out', delay: 0.25,
        });

        gsap.fromTo('.hero-aside',
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, stagger: 0.1, duration: 0.85, ease: 'power3.out', delay: 0.7 }
        );
    }, { scope: heroRef });

    /* ── Service row + send button ScrollTrigger ── */
    useGSAP(() => {
        if (!formRef.current) return;

        /* Service row */
        gsap.fromTo('.service-row',
            { y: 50, opacity: 0 },
            {
                y: 0, opacity: 1, duration: 0.85, ease: 'power3.out',
                scrollTrigger: {
                    trigger: '.service-row',
                    start: 'top 88%',
                    toggleActions: 'play none none none',
                },
            }
        );

        /* Service pills stagger */
        gsap.fromTo('.service-pill',
            { scale: 0.85, opacity: 0 },
            {
                scale: 1, opacity: 1, stagger: 0.07, duration: 0.55, ease: 'back.out(1.6)',
                scrollTrigger: {
                    trigger: '.service-pill',
                    start: 'top 88%',
                    toggleActions: 'play none none none',
                },
            }
        );

        /* Submit row */
        gsap.fromTo('.submit-row',
            { y: 40, opacity: 0 },
            {
                y: 0, opacity: 1, duration: 0.85, ease: 'power3.out',
                scrollTrigger: {
                    trigger: '.submit-row',
                    start: 'top 92%',
                    toggleActions: 'play none none none',
                },
            }
        );

        /* Send button */
        gsap.fromTo('.send-btn',
            { scale: 0.8, opacity: 0 },
            {
                scale: 1, opacity: 1, duration: 0.9, ease: 'back.out(1.7)',
                scrollTrigger: {
                    trigger: '.send-btn',
                    start: 'top 95%',
                    toggleActions: 'play none none none',
                },
            }
        );

        /* Info column items */
        gsap.fromTo('.info-item',
            { opacity: 0, y: 20 },
            {
                opacity: 1, y: 0, stagger: 0.09, duration: 0.75, ease: 'power2.out',
                scrollTrigger: {
                    trigger: '.info-item',
                    start: 'top 85%',
                    toggleActions: 'play none none none',
                },
            }
        );
    }, { scope: formRef });

    /* ── Bottom bar ── */
    useGSAP(() => {
        if (!bottomRef.current) return;
        gsap.fromTo('.bottom-item',
            { opacity: 0, y: 14 },
            {
                opacity: 1, y: 0, stagger: 0.08, duration: 0.7, ease: 'power2.out',
                scrollTrigger: {
                    trigger: bottomRef.current,
                    start: 'top 96%',
                    toggleActions: 'play none none none',
                },
            }
        );
    }, { scope: bottomRef });

    const interests = ['Design', 'Code', 'Gaming', 'Just Saying Hi!'];

    const questions: Array<{
        num: string;
        question: string;
        placeholder: string;
        name: keyof typeof form;
        type: string;
        multiline?: boolean;
        isLast?: boolean;
    }> = [
            { num: '01', question: "What's your name?", placeholder: 'Adiprana here, and you? *', name: 'name', type: 'text' },
            { num: '02', question: "Your social media or email?", placeholder: 'Where can I find you? (IG/Email/GitHub) *', name: 'contact_info', type: 'text' },
        ];

    /* Service row active saat ada interest dipilih atau mouse hover */
    const [serviceRowActive, setServiceRowActive] = useState(false);

    return (
        <div
            ref={pageRef}
            id="contact"
            className="min-h-screen bg-[#141414] text-white"
        >
            {/* placeholder styling untuk textarea & input */}
            <style>{`
                #contact input::placeholder,
                #contact textarea::placeholder {
                    color: rgba(255,255,255,0.12);
                }
                #contact input:-webkit-autofill,
                #contact input:-webkit-autofill:focus {
                    -webkit-box-shadow: 0 0 0 1000px #141414 inset;
                    -webkit-text-fill-color: rgba(255,255,255,0.8);
                    transition: background-color 9999s ease;
                }
            `}</style>

            {/* ============================================================
                HERO
            ============================================================ */}
            <div ref={heroRef} className="px-8 md:px-14 pt-32 md:pt-36 pb-0">

                <div className="hero-divider w-full h-px bg-white/[0.08] origin-left mb-10 md:mb-14 scale-x-0" />

                <div className="flex items-start justify-between gap-12">
                    {/* Heading */}
                    <div className="flex-1">
                        <div className="overflow-hidden pb-3 leading-[0.88]">
                            <h1 className="text-[10vw] md:text-[6.5vw] font-semibold tracking-tight text-white m-0 leading-[0.88]">
                                {"Let's start a".split('').map((char, i) => (
                                    <span key={i} className="hero-char inline-block opacity-0">
                                        {char === ' ' ? '\u00A0' : char}
                                    </span>
                                ))}
                            </h1>
                        </div>
                        <div className="overflow-hidden pb-5 leading-[0.88] mt-1">
                            <h1 className="text-[10vw] md:text-[6.5vw] font-semibold tracking-tight text-white m-0 leading-[0.88]">
                                {"conversation".split('').map((char, i) => (
                                    <span key={i} className="hero-char inline-block opacity-0">
                                        {char === ' ' ? '\u00A0' : char}
                                    </span>
                                ))}
                            </h1>
                        </div>
                    </div>

                    {/* Avatar + arrow desktop only — avatar = BloomingAvatar */}
                    <div className="hidden md:flex flex-col items-end gap-6 pt-2 shrink-0">
                        <BloomingAvatar />
                        <div className="hero-aside opacity-0">
                            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                                <path d="M2 20L20 2M20 2H6M20 2V16"
                                    stroke="rgba(255,255,255,0.28)" strokeWidth="1.5"
                                    strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </div>
                    </div>
                </div>
            </div>

            {/* ============================================================
                MAIN: form + info
            ============================================================ */}
            <div ref={formRef} className="px-8 md:px-14 mt-12 md:mt-16">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_280px] lg:grid-cols-[1fr_320px] gap-0 md:gap-16 lg:gap-24">

                    {/* ── LEFT: form bernomor ── */}
                    <div>
                        <div className="w-full h-px bg-white/[0.08]" />

                        <form onSubmit={handleSubmit}>

                            {/* Questions 01-03 */}
                            {questions.map((q) => (
                                <QuestionRow
                                    key={q.name}
                                    num={q.num}
                                    question={q.question}
                                    placeholder={q.placeholder}
                                    name={q.name}
                                    type={q.type}
                                    value={form[q.name]}
                                    onChange={handleChange}
                                    isActive={activeQuestion === q.name}
                                    onActivate={() => setActiveQuestion(q.name)}
                                    onDeactivate={() => setActiveQuestion(null)}
                                />
                            ))}

                            {/* Question 03: Interest selector */}
                            <div
                                className={`
                                    service-row flex items-start gap-6 md:gap-10
                                    py-8 md:py-10 border-b border-white/[0.08]
                                    transition-all duration-500
                                `}
                                style={{ opacity: 0 }}
                                onMouseEnter={() => setServiceRowActive(true)}
                                onMouseLeave={() => setServiceRowActive(false)}
                            >
                                <span
                                    className="text-[11px] font-medium tracking-[0.15em] mt-1 shrink-0 w-6 tabular-nums transition-colors duration-400"
                                    style={{ color: (serviceRowActive || form.interest) ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.2)' }}
                                >
                                    03
                                </span>

                                <div className="flex-1 flex flex-col gap-4">
                                    {/* Question text */}
                                    <span
                                        className="text-sm md:text-base font-light leading-snug transition-colors duration-400"
                                        style={{ color: (serviceRowActive || form.interest) ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.35)' }}
                                    >
                                        What's your interest?
                                    </span>

                                    {/* Pill grid */}
                                    <div className="flex flex-wrap gap-2.5">
                                        {interests.map((s) => (
                                            <ServicePill
                                                key={s}
                                                label={s}
                                                selected={form.interest === s}
                                                onClick={() => setForm(p => ({ ...p, interest: p.interest === s ? '' : s }))}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Question 04: topic */}
                            <QuestionRow
                                num="04"
                                question="Any specific topic?"
                                placeholder="Example: Mobile Legends, Business, or Football."
                                name="topic"
                                value={form.topic}
                                onChange={handleChange}
                                isActive={activeQuestion === 'topic'}
                                onActivate={() => setActiveQuestion('topic')}
                                onDeactivate={() => setActiveQuestion(null)}
                            />

                            {/* Question 05: message */}
                            <QuestionRow
                                num="05"
                                question="Your message"
                                placeholder="Write something cool here..."
                                name="message"
                                multiline
                                value={form.message}
                                onChange={handleChange}
                                isLast
                                isActive={activeQuestion === 'message'}
                                onActivate={() => setActiveQuestion('message')}
                                onDeactivate={() => setActiveQuestion(null)}
                            />

                            {/* Submit row */}
                            <div
                                className="submit-row flex items-center gap-6 md:gap-10 pt-10 pb-4"
                                style={{ opacity: 0 }}
                            >
                                <span className="shrink-0 w-6" />
                                <div className="flex-1 flex items-center justify-between gap-6 flex-wrap">
                                    <p className="text-[11px] text-white/18 leading-relaxed font-light max-w-[200px]">
                                        I'll get back to you within 24 hours. No spam, promise.
                                    </p>
                                    <SendButton loading={loading} sent={sent} />
                                </div>
                            </div>
                        </form>
                    </div>

                    {/* ── RIGHT: info column ── */}
                    <div className="hidden md:flex flex-col gap-10 border-l border-white/[0.06] pl-10 lg:pl-14">

                        <div className="info-item opacity-0 flex flex-col gap-3">
                            <span className="text-[9px] uppercase tracking-[0.35em] text-white/18 font-semibold mb-1">
                                Contact Details
                            </span>
                            <a href="mailto:adipranacahya@gmail.com"
                                className="text-sm text-white/40 hover:text-white/75 transition-colors duration-300 font-light">
                                adipranacahya@gmail.com
                            </a>
                            <a href="https://wa.me/6289523877675" target="_blank" rel="noopener noreferrer"
                                className="text-sm text-white/40 hover:text-white/75 transition-colors duration-300 font-light">
                                +62 895 2387 7675
                            </a>
                        </div>

                        <div className="info-item opacity-0 flex flex-col gap-2">
                            <span className="text-[9px] uppercase tracking-[0.35em] text-white/18 font-semibold mb-1">
                                Details
                            </span>
                            <span className="text-sm text-white/40 font-light">Adiprana Cahya</span>
                            <span className="text-sm text-white/25 font-light">Freelance Developer</span>
                            <span className="text-sm text-white/25 font-light">Bali, Indonesia</span>
                        </div>

                        <div className="info-item opacity-0 flex flex-col gap-3">
                            <span className="text-[9px] uppercase tracking-[0.35em] text-white/18 font-semibold mb-1">
                                Socials
                            </span>
                            {[
                                { label: 'GitHub', href: 'https://github.com/adiprnz' },
                                { label: 'Instagram', href: 'https://www.instagram.com/ad1.pr4na?igsh=MTlldGZyYTdrbWpidQ==' },
                                { label: 'LinkedIn', href: 'https://www.linkedin.com/in/adiprana-c-a6b0bb31b?utm_source=share_via&utm_content=profile&utm_medium=member_android' },
                                { label: 'Discord', href: 'https://discord.gg/9NcDxsMa' },
                            ].map(({ label, href }) => (
                                <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                                    className="text-sm text-white/40 hover:text-white/75 transition-colors duration-300 font-light w-fit group flex items-center gap-2.5">
                                    <span className="w-0 h-px bg-white/45 group-hover:w-4 transition-all duration-350" />
                                    {label}
                                </a>
                            ))}
                        </div>


                    </div>
                </div>
            </div>

            {/* ============================================================
                BOTTOM BAR — menggantikan Footer
            ============================================================ */}
            <div
                ref={bottomRef}
                className="px-8 md:px-14 mt-20 md:mt-28 pb-10 md:pb-12 border-t border-white/[0.06]"
            >
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pt-8">

                    <div className="bottom-item opacity-0 flex flex-col gap-1">
                        <span className="text-[9px] uppercase tracking-[0.35em] text-white/15 font-medium">Version</span>
                        <span className="text-[11px] text-white/28 font-light tracking-wide">2026 © Edition</span>
                    </div>

                    <div className="bottom-item opacity-0 flex flex-col gap-1">
                        <span className="text-[9px] uppercase tracking-[0.35em] text-white/15 font-medium">Local Time</span>
                        <span className="text-[11px] text-white/28 font-light tracking-wide tabular-nums">
                            {localTime || '—'}
                        </span>
                    </div>

                    {/* Mobile socials */}
                    <div className="bottom-item opacity-0 flex flex-col gap-2 md:hidden">
                        <span className="text-[9px] uppercase tracking-[0.35em] text-white/15 font-medium">Socials</span>
                        <div className="flex gap-5">
                            {[
                                { label: 'GitHub', href: 'https://github.com/adiprnz' },
                                { label: 'LinkedIn', href: 'https://www.linkedin.com/in/adiprana-c-a6b0bb31b?utm_source=share_via&utm_content=profile&utm_medium=member_android' },
                                { label: 'Instagram', href: 'https://www.instagram.com/ad1.pr4na?igsh=MTlldGZyYTdrbWpidQ==' }
                            ].map(s => (
                                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer"
                                    className="text-[11px] text-white/28 hover:text-white/60 transition-colors tracking-wide">
                                    {s.label}
                                </a>
                            ))}
                        </div>
                    </div>

                    <div className="bottom-item opacity-0 hidden md:flex flex-col gap-1 items-end">
                        <span className="text-[9px] uppercase tracking-[0.35em] text-white/15 font-medium">Built by</span>
                        <span className="text-[11px] text-white/28 font-light tracking-wide">
                            Adiprana — Web Developer & Designer
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ContactPage;