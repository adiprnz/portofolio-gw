import { useRef } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import { ArrowDownRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Magnetic from './common/Magnetic';

gsap.registerPlugin(ScrollTrigger);

const Footer = () => {
    const footerRef = useRef<HTMLElement>(null);
    const getInTouchRef = useRef<HTMLDivElement>(null);

    useGSAP(() => {
        if (!footerRef.current) return;

        // Reveal animations for footer elements
        const headings = footerRef.current.querySelectorAll('.footer-heading');
        gsap.fromTo(
            headings,
            { y: 100, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 1,
                stagger: 0.1,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: footerRef.current,
                    start: 'top 80%',
                    toggleActions: 'play none none reverse',
                },
            }
        );

        const line = footerRef.current.querySelector('.footer-line');
        gsap.fromTo(
            line,
            { scaleX: 0 },
            {
                scaleX: 1,
                duration: 1.5,
                ease: 'power3.inOut',
                transformOrigin: 'left center',
                scrollTrigger: {
                    trigger: footerRef.current,
                    start: 'top 85%',
                    toggleActions: 'play none none reverse',
                },
            }
        );

        const btns = footerRef.current.querySelectorAll('.footer-btn');
        gsap.fromTo(
            btns,
            { scale: 0.8, opacity: 0 },
            {
                scale: 1,
                opacity: 1,
                duration: 0.8,
                stagger: 0.1,
                ease: 'back.out(1.7)',
                scrollTrigger: {
                    trigger: footerRef.current,
                    start: 'top 85%',
                    toggleActions: 'play none none reverse',
                },
            }
        );

        // Scroll-driven horizontal slide animation for "Get in touch" button
        if (getInTouchRef.current) {
            gsap.to(getInTouchRef.current, {
                right: '2%',
                ease: 'power1.inOut',
                scrollTrigger: {
                    trigger: footerRef.current,
                    start: 'top 80%',
                    end: 'bottom bottom',
                    scrub: 2.5,
                },
            });
        }

        const meta = footerRef.current.querySelectorAll('.footer-meta > div');
        gsap.fromTo(
            meta,
            { y: 20, opacity: 0 },
            {
                y: 0,
                opacity: 1,
                duration: 0.8,
                stagger: 0.1,
                ease: 'power2.out',
                scrollTrigger: {
                    trigger: footerRef.current,
                    start: 'top 90%',
                    toggleActions: 'play none none reverse',
                },
            }
        );
    }, { scope: footerRef });

    return (
        <footer
            id="contact"
            ref={footerRef}
            className="w-full bg-dark text-background px-8 md:px-14 pt-24 pb-12 md:pt-32 md:pb-16 relative z-20"
        >
            <div className="max-w-[1800px] mx-auto">
                <div className="flex flex-col gap-0">
                    <div className="flex items-center text-[13vw] md:text-[8vw] font-medium leading-none tracking-tighter overflow-hidden">
                        <div className="footer-avatar w-[12vw] h-[12vw] md:w-[6vw] md:h-[6vw] rounded-full overflow-hidden mr-6 shrink-0">
                            <img src="https://img.a.transfermarkt.technology/portrait/big/28003-1771694720.jpg?lm=1" alt="Avatar" className="w-full h-full object-cover grayscale" />
                        </div>
                        <div className="footer-heading opacity-0">Let's stay</div>
                    </div>
                    <div className="flex items-baseline justify-between text-[13vw] md:text-[8vw] font-medium leading-none tracking-tighter overflow-hidden">
                        <div className="footer-heading opacity-0">in touch</div>
                        <motion.div
                            className="footer-heading hidden md:block opacity-0"
                            whileHover={{ x: 10, y: -10 }}
                            transition={{ type: "spring", stiffness: 200 }}
                        >
                            <ArrowDownRight size={56} className="rotate-180 font-light" />
                        </motion.div>
                    </div>
                </div>

                {/* Divider Line & Magnetic Action Button */}
                <div className="relative w-full my-12 md:my-16">
                    <div className="footer-line w-full h-px bg-gray-700 origin-left scale-x-0"></div>

                    <div
                        ref={getInTouchRef}
                        className="absolute top-1/2 -translate-y-1/2 z-20"
                        style={{ right: '90%' }}
                    >
                        <Magnetic strength={0.4}>
                            <Link
                                to="/contact"
                                onClick={() => window.scrollTo(0, 0)}
                                className="footer-btn opacity-0 w-32 h-32 md:w-44 md:h-44 bg-[#455CE9] text-white rounded-full flex flex-col items-center justify-center relative overflow-hidden group shadow-[0_0_40px_rgba(69,92,233,0.3)] transition-transform duration-500 hover:scale-[1.05] cursor-pointer"
                            >
                                {/* Expanding background on hover */}
                                <div className="absolute inset-0 bg-[#28389c] transform translate-y-full rounded-[50%] transition-transform duration-500 ease-[cubic-bezier(0.33,1,0.68,1)] group-hover:translate-y-0 group-hover:rounded-none z-0"></div>
                                <span className="relative z-10 font-medium text-sm md:text-base transition-transform duration-500 group-hover:-translate-y-1">
                                    Get in touch
                                </span>
                            </Link>
                        </Magnetic>
                    </div>
                </div>

                {/* Contact Pills */}
                <div className="flex flex-col md:flex-row gap-4 mb-20 md:mb-24">
                    <Magnetic strength={0.1}>
                        <a href="mailto:adipranacahya@gmail.com" className="footer-btn opacity-0 inline-block px-8 py-4 rounded-full border border-gray-700 hover:bg-white hover:text-black transition-colors w-fit text-sm">
                            adipranacahya@gmail.com
                        </a>
                    </Magnetic>
                    <Magnetic strength={0.1}>
                        <a href="https://wa.me/6289523877675" target="_blank" rel="noopener noreferrer" className="footer-btn opacity-0 inline-block px-8 py-4 rounded-full border border-gray-700 hover:bg-white hover:text-black transition-colors w-fit text-sm">
                            +62 895 2387 7675
                        </a>
                    </Magnetic>
                </div>

                {/* Bottom Meta */}
                <div className="footer-meta flex flex-col md:flex-row justify-between items-start md:items-end text-xs uppercase tracking-widest text-gray-400 gap-8">
                    <div className="flex flex-col gap-2 opacity-0">
                        <span className="text-gray-600">VERSION</span>
                        <span className="text-gray-300">2026 © Edition</span>
                    </div>

                    <div className="flex flex-col gap-2 opacity-0">
                        <span className="text-gray-600">LOCAL TIME</span>
                        <span className="text-gray-300">04:17 AM GMT+2</span>
                    </div>

                    <div className="flex flex-col gap-2 ml-0 md:ml-auto opacity-0">
                        <span className="text-gray-600">SOCIALS</span>
                        <div className="flex gap-6 text-gray-300">
                            <SocialLink
                                href="https://github.com/adiprnz"
                                name="GitHub"
                                icon={
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
                                    </svg>
                                }
                            />
                            <SocialLink
                                href="https://www.instagram.com/ad1.pr4na?igsh=MTlldGZyYTdrbWpidQ=="
                                name="Instagram"
                                icon={
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                                        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                                    </svg>
                                }
                            />
                            <SocialLink
                                href="https://discord.gg/9NcDxsMa"
                                name="Discord"
                                icon={
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.003-.092-.041-.109a13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.108c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                                    </svg>
                                }
                            />
                            <SocialLink
                                href="https://www.linkedin.com/in/adiprana-c-a6b0bb31b?utm_source=share_via&utm_content=profile&utm_medium=member_android"
                                name="LinkedIn"
                                icon={
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                                    </svg>
                                }
                            />
                        </div>
                    </div>
                </div>
            </div>
        </footer>
    );
};

// Custom interactive link component for social media
const SocialLink = ({ href, name, icon }: { href: string, name: string, icon: React.ReactNode }) => {
    return (
        <Magnetic>
            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="relative flex items-center justify-center overflow-hidden group h-6 cursor-pointer hover:text-white"
            >
                {/* Text that slides up and fades out */}
                <span className="block transform transition-all duration-500 ease-[cubic-bezier(0.33,1,0.68,1)] group-hover:-translate-y-[150%] opacity-100 group-hover:opacity-0 origin-bottom">
                    {name}
                </span>
                {/* Logo that slides up from bottom */}
                <span className="absolute inset-0 flex items-center justify-center transform transition-all duration-500 ease-[cubic-bezier(0.33,1,0.68,1)] translate-y-[150%] opacity-0 group-hover:translate-y-0 group-hover:opacity-100 text-white">
                    {icon}
                </span>
            </a>
        </Magnetic>
    );
};

export default Footer;
