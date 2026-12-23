// The pages' small pictures, as inline SVG. The plain ones take the colour of the text round them.

export const ICONS = {
  eye: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>
  </svg>`,
  hidden: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
    <path
      d="M3 3l18 18M10 10a3 3 0 004 4M6.5 6.7C4 8.3 2 12 2 12s3.5 6 10 6c1.6 0 3-.3 4.3-.9
      M9.5 6.3A10 10 0 0112 6c6.5 0 10 6 10 6s-1 1.8-2.9 3.5"/>
  </svg>`,
  devices: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <rect x="2" y="4" width="15" height="11" rx="1"/><path d="M6 19h7M9.5 15v4"/>
    <rect x="17" y="9" width="5" height="10" rx="1"/>
  </svg>`,
  life: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#d92c32" stroke="#ffce73" stroke-width="3" stroke-linejoin="round"
      d="M24 43 6 25C-4 11 13-2 24 11 35-2 52 11 42 25Z"/>
    <path fill="#89142b" d="M24 40 10 26 24 30 40 25Z"/>
    <path fill="#ff5951" d="M7 18 14 9 24 15 17 22Z"/>
    <path fill="#ffb59b" d="M9 17 14 10 19 12 14 14Z"/>
    <path fill="#a81227" d="M24 15 35 9 40 15 33 13Z"/>
  </svg>`,
  mana: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#2564db" stroke="#ffce73" stroke-width="3" stroke-linejoin="round"
      d="M24 3C21 11 8 20 8 29a16 16 0 0 0 32 0C40 20 27 11 24 3Z"/>
    <path fill="#62caff" d="M24 9 24 23 12 33Q9 26 24 9Z"/>
    <path fill="#163699" d="M24 42 13 34 24 36 36 27Q39 38 24 42Z"/>
    <path fill="#e0faff" d="M15 22 17 26 21 28 17 29 15 34 14 29 10 28 14 26Z"/>
  </svg>`,
  experience: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#ffc44c" stroke="#ffe698" stroke-width="2" stroke-linejoin="round"
      d="M24 2 31 16 46 18 35 29 38 44 24 37 10 44 13 29 2 18 17 16Z"/>
    <path fill="#ba6618"
      d="M24 24V4L31 16ZM24 24 44 19 35 29ZM24 24 37 42 24 37ZM24 24 11 42 13 29ZM24 24 4 19 17 16Z"/>
    <path fill="#fff6c2" d="M24 4V24L17 16ZM24 24 31 16 44 19Z"/>
    <path fill="#fff4b2" d="M24 17 26 22 31 24 26 26 24 31 22 26 17 24 22 22Z"/>
  </svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>
  </svg>`,
  coin: `<svg viewBox="0 0 48 48" role="img" aria-label="Gold">
    <defs>
      <linearGradient id="coin-edge">
        <stop stop-color="#a65a14"/><stop offset=".28" stop-color="#ffcc4d"/>
        <stop offset=".6" stop-color="#d88a1c"/><stop offset="1" stop-color="#783907"/>
      </linearGradient>
      <linearGradient id="coin-face" x2=".5" y2="1">
        <stop stop-color="#fff5ad"/><stop offset=".55" stop-color="#ffc544"/><stop offset="1" stop-color="#cf7013"/>
      </linearGradient>
    </defs>
    <path fill="url(#coin-edge)" d="M2 12H32V34C32 43 2 43 2 34Z"/>
    <path fill="none" stroke="#88430d" stroke-width="2" d="M2 19C2 27 32 27 32 19M2 27C2 35 32 35 32 27"/>
    <ellipse cx="17" cy="12" rx="15" ry="6.5" fill="url(#coin-face)" stroke="#ffe388" stroke-width="1.5"/>
    <ellipse cx="17" cy="12" rx="10" ry="3.4" fill="none" stroke="#cf861e" stroke-width="1.6"/>
    <circle cx="32" cy="30" r="14" fill="url(#coin-face)" stroke="#854008" stroke-width="2"/>
    <circle cx="32" cy="29" r="13" fill="none" stroke="#ffe683" stroke-width="2"/>
    <path fill="#a5570d" d="M32 20 39 29 32 38 25 29Z"/>
    <path fill="#fff2a3" d="M32 20 39 29 32 27 25 29Z"/>
    <path fill="#fff8cc" d="M38 1 40 8 46 10 40 12 38 18 36 12 30 10 36 8Z"/>
  </svg>`,
  hourglass: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M6 3h12M6 21h12M8 3c0 5 4 6 4 9s-4 4-4 9M16 3c0 5-4 6-4 9s4 4 4 9"/>
  </svg>`,
  scroll: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6M6 4a2 2 0 00-2 2v2h4V6a2 2 0 00-2-2zM9 9h8M9 13h8M9 17h5"/>
  </svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M12 22s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>
  </svg>`,
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>',
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <path d="M4 12h15M13 6l6 6-6 6"/>
  </svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3M18 3v4h-4M6 21v-4h4"/>
  </svg>`,
  raven: `<svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 17c-1-5 1-9 6-11 2-1 3-3 6-3 1 0 1 1 1 2l-2 1 3 1-3 1c0 3-1 6-3 8l1 5-3-2-1 3-2-3-3 2z"/>
  </svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
    <circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7z"/>
  </svg>`,
  chevron: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <path d="M6 9l6 6 6-6"/>
  </svg>`,
  turnLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <path d="M20 10c-2-3-6-4-10-3-3 1-5 3-5 6M5 13l-2-3M5 13l3-2"/>
  </svg>`,
  turnRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <path d="M4 10c2-3 6-4 10-3 3 1 5 3 5 6M19 13l2-3M19 13l-3-2"/>
  </svg>`,
};

// What is inside each one's 48 by 48 picture.
export const STAT_PICTURES = {
  Damage: `<g transform="rotate(45 24 24)">
    <path fill="#fff0c1" d="M24 -5 30 6 28 30H20L18 6Z"/>
    <path fill="#b58952" d="M24 -5 30 6 28 30H24Z"/>
    <path fill="#6b351f" stroke="#e2a34d" stroke-width="2" d="M21 32H27V47H21Z"/>
    <path fill="#fac968" d="M9 35 12 27 24 29 36 27 39 35 32 32H16ZM24 44 29 49 24 54 19 49Z"/>
    <path fill="#b53121" stroke="#ffe29b" stroke-width="2" d="M24 25 30 31 24 37 18 31Z"/>
  </g>`,
  Armour: `<path fill="#f5c568" d="M24 2Q33 8 44 9Q44 36 24 46Q4 36 4 9Q15 8 24 2"/>
    <path fill="#384558" d="M24 7Q31 11 39 12Q38 32 24 41Q10 32 9 12Q17 11 24 7"/>
    <path fill="#192332" d="M24 7Q31 11 39 12Q38 32 24 41Z"/>
    <path fill="#ffe8a0" d="M24 7 27 19 38 21 27 24 24 41 21 24 10 21 21 19Z"/>
    <path fill="#69c9df" d="M24 16 28 21 24 26 20 21Z"/>`,
  'Crit chance': `<circle cx="21" cy="27" r="18" fill="#661e1a" stroke="#dd9b4b" stroke-width="3"/>
    <circle cx="21" cy="27" r="11" fill="#aa3221" stroke="#ffe1a1" stroke-width="3"/>
    <circle cx="21" cy="27" r="5" fill="#ffd672"/>
    <path stroke="#38150c" stroke-width="6" d="M21 27 40 8"/>
    <path stroke="#fff1c2" stroke-width="3" d="M21 27 40 8"/>
    <path fill="#f2b447" d="M32 14V8L40 1V8L47 8 40 15H33Z"/>`,
  Strength: `<g transform="rotate(-14 24 24)" stroke="#522712" stroke-width="1.5" stroke-linejoin="round">
    <path fill="#bd6b29" d="M6 14H43V26L36 34V43H13V34L6 26Z"/>
    <path fill="#ffda84" d="M6 20V9L13 7 15 18ZM14 18V6L22 4 24 17ZM23 17V5L32 6V18ZM32 18V8L40 10 42 20Z"/>
    <path fill="#ea9d3d" d="M6 26V18L25 15 26 22 17 25 20 32H13Z"/>
    <path fill="#ffda84" d="M11 33H38V43H11Z"/>
    <path fill="#b5351c" d="M24 32 30 38 24 44 18 38Z"/>
  </g>`,
  Dexterity: `<path fill="#56b7a7" stroke="#efc06b" stroke-width="2"
      d="M10 37Q8 29 13 21L15 26 16 16Q26 4 45 3L41 15 32 19 39 19 33 27 24 28 29 31Q20 38 10 37Z"/>
    <path fill="#205a59" d="M10 37 43 5 40 14 28 20 37 20 32 26 21 28 27 31Z"/>
    <path fill="#ffe294" d="M2 44 21 21 40 8 23 25 5 46Z"/>`,
  Intelligence: `<path fill="#77332b" stroke="#cf914b" stroke-width="2" d="M2 12 24 17 46 12V39L24 43 2 39Z"/>
    <path fill="#ffe3a0" d="M5 8Q16 7 24 14Q32 7 43 8V34Q33 33 24 40Q15 33 5 34Z"/>
    <path fill="#cc9350" d="M24 14Q32 7 43 8L24 40Z"/>
    <path fill="none" stroke="#86522e" stroke-width="2" d="M24 14V39M9 16 19 19M9 22 19 25M9 28 16 30"/>
    <path fill="#633682" d="M34 12 36 20 42 22 36 24 34 32 32 24 26 22 32 20Z"/>`,
};

export const CLASS_ICONS = {
  warrior: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path fill="#945325" d="M7 32Q8 9 32 5Q56 9 57 32L54 49 39 60V38L49 31 36 34 32 55 28 34 15 31 25 38V60L10 49Z"/>
    <path fill="#edb65b" d="M7 29Q10 9 32 6L26 29 13 25 10 32ZM57 29Q54 9 32 6L38 29 51 25 54 32Z"/>
    <path fill="#ffe5a0" d="M32 1L38 9 32 55 26 9ZM7 26L30 32 28 36 9 30ZM57 26L34 32 36 36 55 30Z"/>
    <path fill="#c58339" d="M32 1L38 9 32 55ZM10 33L23 40 23 57 12 48ZM54 33L41 40 41 57 52 48Z"/>
    <path fill="#ffdc88" d="M10 33L17 37 18 53 12 48ZM54 33L47 37 46 53 52 48Z"/>
  </svg>`,
  archer: `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path fill="none" stroke="#daaf6f" stroke-width="2" d="M5 7L13 51 57 59"/>
    <path fill="#ba7532" d="M2 3Q9 9 17 7Q35 6 42 22Q58 29 57 47Q55 55 61 62L51 56Q55 37 37 27Q27 9 8 13Z"/>
    <path fill="#ffe394" d="M2 3Q9 9 17 7Q35 6 42 22Q58 29 57 47L54 54Q57 34 39 25Q30 7 10 10Z"/>
    <path fill="#f4bf5c" d="M6 58L7 47 18 36 18 46 28 46 17 57Z"/>
    <path stroke="#ffe7af" stroke-width="3" d="M6 58L53 11"/>
    <path fill="#fff1bf" d="M61 3L53 23 50 14 41 11Z"/>
    <path fill="#d69340" d="M61 3L53 23 50 14Z"/>
  </svg>`,
};
