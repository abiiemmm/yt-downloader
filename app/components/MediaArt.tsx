export default function MediaArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 350 138" className="mx-auto w-72 sm:w-[350px]">
      <defs>
        <linearGradient id="play" x2=".3" y2="1">
          <stop stopColor="#ff6060" />
          <stop offset=".45" stopColor="#ff2539" />
          <stop offset="1" stopColor="#df0827" />
        </linearGradient>
        <linearGradient id="tile" x2=".4" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e1e4ee" />
        </linearGradient>
        <filter id="shadow" x="-50%" y="-60%" width="200%" height="240%">
          <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#442237" floodOpacity=".15" />
        </filter>
      </defs>
      <path
        d="M17 97Q25 41 54 76T63 95Q36 78 113 58M238 61Q322 82 286 100T304 62L331 55"
        fill="none"
        stroke="#a9afbf"
        strokeWidth="1.6"
        strokeDasharray="4 5"
      />
      <g fill="#ff6475">
        <path d="M82 9q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11M269 13q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" />
        <circle cx="40" cy="48" r="3" />
        <circle cx="306" cy="112" r="3" />
      </g>
      <g filter="url(#shadow)">
        <g transform="translate(80 56) rotate(-17)">
          <rect width="58" height="58" rx="14" fill="url(#tile)" stroke="#fff" strokeWidth="2" />
          <path d="M23 36V19l18-3v17" stroke="#7b8297" fill="none" strokeWidth="4" />
          <g fill="#7b8297">
            <ellipse cx="19" cy="36" rx="6" ry="5" />
            <ellipse cx="37" cy="33" rx="6" ry="5" />
          </g>
        </g>
        <g transform="translate(221 38) rotate(17)">
          <rect width="58" height="58" rx="14" fill="url(#tile)" stroke="#fff" strokeWidth="2" />
          <path
            d="M14 18h29M14 28h17M14 38h12"
            stroke="#7b8297"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M36 26v17l13-8z" fill="#7b8297" />
        </g>
        <g transform="rotate(-6 175 67)">
          <rect x="116" y="30" width="118" height="83" rx="24" fill="#b20925" />
          <rect
            x="116"
            y="25"
            width="118"
            height="83"
            rx="24"
            fill="url(#play)"
            stroke="#ff7378"
            strokeWidth="1.5"
          />
          <path d="M163 48q0-4 4-2l31 18q4 2 0 5l-31 18q-4 2-4-2z" fill="white" />
        </g>
      </g>
    </svg>
  );
}
