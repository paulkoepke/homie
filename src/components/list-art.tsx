import type { ReactNode } from 'react'
import type { ListKind } from '@/lib/catalog'

/** Things from the store, drawn for the right edge of a card. The edges may cut them off. */
const drawings: Partial<Record<ListKind, ReactNode>> = {
  supermarket: (
    <>
      <circle cx="128" cy="50" r="72" fill="#c9dcb4" />
      {/* Milk */}
      <g transform="rotate(-7 82 52)">
        <path d="M64 34 72 18h22l8 16v52H64z" fill="#fdfaf3" />
        <path d="M94 18l8 16v52H92V34z" fill="#e4dfd0" />
        <path d="M71 11h24v8H71z" fill="#7fa9c9" />
        <path d="M64 50q7-6 14 0t14 0v20H64z" fill="#7fa9c9" />
      </g>
      {/* Tomato */}
      <circle cx="119" cy="70" r="19" fill="#d9634a" />
      <path d="M107 65q2-8 9-9" stroke="#ee9683" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path
        d="m119 57-9-4 7-1 1-7 4 6 8-2-5 6 4 5z"
        fill="#4f7d45"
        stroke="#4f7d45"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Carrot */}
      <g transform="rotate(32 150 38)">
        <path
          d="M150 20q-11-10-9-20M150 20q-1-13 3-23M150 20q7-9 14-14"
          stroke="#5d9150"
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M139 25q11-10 22 0 1 20-11 49-12-29-11-49z" fill="#e88b43" />
        <path
          d="M140 34h8M160 42h-8M144 52h6"
          stroke="#c96f2c"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </>
  ),
  drugstore: (
    <>
      <circle cx="128" cy="50" r="72" fill="#bfd6e6" />
      {/* Toothbrush */}
      <g transform="rotate(38 76 50)">
        <rect x="72" y="4" width="8" height="98" rx="4" fill="#e58f86" />
        <path d="M62 8h10v24H62z" fill="#fdfaf3" />
        <path d="M62 16h10M62 24h10" stroke="#c9dbe6" strokeWidth="2" />
      </g>
      {/* Shampoo */}
      <g transform="rotate(8 118 52)">
        <path d="M113 14h10v12h-10z" fill="#3f6c8c" />
        <path d="M102 8h22a4 4 0 0 1 4 4v4h-26z" fill="#4f82a6" />
        <rect x="98" y="24" width="40" height="76" rx="10" fill="#5f97bd" />
        <rect x="98" y="42" width="40" height="30" fill="#fdfaf3" />
        <path d="M118 47q9 10 0 20-9-10 0-20z" fill="#7fb59a" />
      </g>
      {/* Bubbles */}
      <g fill="#fdfaf3" fillOpacity="0.75">
        <circle cx="154" cy="28" r="9" />
        <circle cx="163" cy="50" r="5" />
        <circle cx="146" cy="10" r="4" />
        <circle cx="158" cy="76" r="8" />
      </g>
    </>
  ),
  hardware_store: (
    <>
      <circle cx="128" cy="50" r="72" fill="#eed3a2" />
      {/* Board */}
      <g transform="rotate(-24 140 78)">
        <rect x="76" y="66" width="120" height="24" rx="2" fill="#c98d54" />
        <path
          d="M84 74h34q6 0 10 4h30M92 83h22"
          stroke="#a96f3a"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      {/* Hammer */}
      <g transform="rotate(34 112 44)">
        <rect x="107" y="22" width="10" height="72" rx="4" fill="#b5533c" />
        <path d="M107 22h10v14h-10z" fill="#e3b985" />
        <path d="M94 8h28q12 0 16 13-9-5-16-3v6H94z" fill="#6b7378" />
        <rect x="88" y="6" width="9" height="20" rx="2" fill="#535a5e" />
      </g>
      {/* Screws */}
      <g stroke="#6b7378" strokeLinecap="round" fill="none">
        <path d="m64 18 8 20" strokeWidth="4" />
        <path d="m59 20 10-4" strokeWidth="5" />
        <path d="m70 58 -8 18" strokeWidth="4" />
        <path d="m65 56 10 4" strokeWidth="5" />
      </g>
    </>
  ),
}

export function ListArt({ kind }: { kind: ListKind }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 170 88"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-42"
    >
      {drawings[kind]}
    </svg>
  )
}
