const P = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6",
  habits: "M12 3v5M7 6a8 8 0 1 0 10 0",
  school: "M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5M22 9v6",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  fitness: "M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.2.8 3.5 2.7 3.5 5.5",
  focus: "M13 2 4 14h7l-1 8 9-12h-7z",
  chart: "M5 20V11M12 20V4M19 20v-6",
  idea: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  review: "M20 7v5h-5M4 17v-5h5M5.5 9a7 7 0 0 1 12-2.5L20 9M4 15l2.500 2.500A7 7 0 0 0 18.500 15",
  settings: "M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2.500 7 2.500 8h-17C3.500 16 6 15 6 9zM10 20.500a2 2 0 0 0 4 0",
  calendar: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  play: "M8 5l11 7-11 7z",
  pause: "M8 5v14M16 5v14",
  reset: "M20 12a8 8 0 1 1-2.500-5.800M19 3v4h-4",
  check: "M5 12.500l4.500 4.500L19 7",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  star: "M12 3.500l2.600 5.300 5.900.900-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.500 9.700l5.900-.900z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
} as const;
export type IconName = keyof typeof P;
export const Icon = ({ name, className = "size-5", filled = false }: { name: IconName; className?: string; filled?: boolean }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
    <path d={P[name]} />
  </svg>
);
export const Logo = ({ className = "size-10" }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 48 48" className={className}>
    <defs><linearGradient id="lg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#0a3fc4" /><stop offset="1" stopColor="#4fa3ff" /></linearGradient></defs>
    <path fill="url(#lg)" d="M4 38 17 12l13-8 14 13-8 3 2 24-13-12z" />
    <path fill="#fff" opacity=".18" d="M17 12 30 4l-5 28z" />
  </svg>
);
