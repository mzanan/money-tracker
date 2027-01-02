export function WelcomeWallet() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 224"
      className="text-primary h-24 sm:h-36 lg:-ml-6 lg:h-auto lg:w-full lg:max-w-sm"
    >
      <defs>
        <linearGradient id="wallet-shine" x2="0.8" y2="1">
          <stop stopColor="white" stopOpacity=".48" />
          <stop offset=".5" stopColor="white" stopOpacity=".02" />
          <stop offset="1" stopColor="black" stopOpacity=".24" />
        </linearGradient>
        <radialGradient id="wallet-halo">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <path
          id="wallet-star"
          d="M0 -12 Q1 -1 11 0 Q1 1 0 12 Q-1 1 -11 0 Q-1 -1 0 -12"
        />
      </defs>
      <ellipse cx="180" cy="119" rx="180" ry="105" fill="url(#wallet-halo)" />
      <g
        fill="none"
        stroke="currentColor"
        strokeOpacity=".25"
        transform="rotate(-15 180 119)"
      >
        <ellipse cx="180" cy="119" rx="173" ry="63" />
        <ellipse cx="180" cy="119" rx="154" ry="89" strokeDasharray="2 5" />
      </g>
      <g fill="currentColor">
        <use href="#wallet-star" x="52" y="79" />
        <use href="#wallet-star" x="290" y="44" />
        <use href="#wallet-star" x="307" y="164" />
        <circle cx="74" cy="183" r="4" />
        <circle cx="322" cy="92" r="3" />
      </g>
      <g transform="rotate(-9 180 126)">
        <rect
          x="91"
          y="57"
          width="175"
          height="133"
          rx="22"
          fill="currentColor"
        />
        <rect
          x="95"
          y="64"
          width="168"
          height="121"
          rx="18"
          fill="black"
          fillOpacity=".46"
        />
        <g transform="rotate(17 184 79)">
          <rect
            x="127"
            y="30"
            width="124"
            height="88"
            rx="12"
            fill="var(--chart-2)"
          />
          <rect
            x="127"
            y="30"
            width="124"
            height="88"
            rx="12"
            fill="url(#wallet-shine)"
          />
          <path
            d="M127 50h124"
            stroke="black"
            strokeOpacity=".5"
            strokeWidth="14"
          />
        </g>
        <g transform="rotate(-12 165 99)">
          <rect
            x="111"
            y="42"
            width="107"
            height="88"
            rx="9"
            fill="var(--background)"
          />
          <path
            d="M126 58h35m-35 12h74m-74 11h54"
            stroke="var(--muted-foreground)"
            strokeOpacity=".55"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
        <rect
          x="91"
          y="86"
          width="178"
          height="108"
          rx="21"
          fill="currentColor"
        />
        <rect
          x="91"
          y="86"
          width="178"
          height="108"
          rx="21"
          fill="url(#wallet-shine)"
        />
        <rect
          x="99"
          y="94"
          width="162"
          height="92"
          rx="15"
          fill="none"
          stroke="white"
          strokeOpacity=".44"
          strokeDasharray="3 4"
        />
        <path
          d="M267 121h-29a20 20 0 0 0 0 40h29q10 0 10-10v-20q0-10-10-10"
          fill="var(--foreground)"
        />
        <circle cx="239" cy="141" r="7" fill="var(--background)" />
        <circle cx="239" cy="141" r="4" fill="currentColor" />
      </g>
      <g transform="translate(96 159) rotate(12)">
        <circle cy="4" r="34" fill="var(--chart-5)" />
        <circle
          r="34"
          fill="var(--chart-5)"
          stroke="white"
          strokeOpacity=".4"
          strokeWidth="2"
        />
        <circle r="34" fill="url(#wallet-shine)" />
        <circle
          r="26"
          fill="none"
          stroke="black"
          strokeOpacity=".22"
          strokeWidth="2"
        />
        <path
          d="M-12 0l8 8 16-17"
          fill="none"
          stroke="white"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
