// The tide line sits below the ship's hull, leaving the sand clear for Izyumchik.
const ship = `
 <g stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path d="M10 89 L63 18 L102 91 M63 10 L63 95 M28 39 L29 95"/>
  <path d="M64 11 Q71 4 84 11 L81 16 L88 22 Q77 18 64 22Z" fill="canvas"/>
  <path d="M29 40 Q46 60 47 80 Q30 77 14 84 Q29 58 29 40Z" fill="canvas"/>
  <path d="M63 26 Q90 43 101 80 Q67 74 34 84 Q53 61 63 26Z" fill="canvas"/>
  <path d="M35 85 L106 76 M5 84 L18 90 H83 L88 83 H108 L94 100 Q48 111 23 101Z" fill="canvas"/>
  <path d="M8 86 L21 90 H83 L88 83 H108 L104 90 L92 90 L86 96 H21Z" fill="canvas"/>
  <path d="M53 91 L61 88 L69 91 Q68 100 61 103 Q54 100 53 91Z" fill="canvas"/>
  <path d="M58 95 H64 M61 92 V99"/>
  <path d="M5 103 Q16 99 27 103 T53 103 T79 103 T110 102 M22 109 H42 M69 110 L91 108" stroke-width="1.65"/>
 </g>
`;

const lighthouse = `<g transform="translate(-4 71) scale(1 .76)" stroke-linejoin="round" stroke-width="1.95">
 <path d="M0 263 Q25 249 87 259 L111 286 L98 298 L0 301Z" fill="canvas"/>
 <path d="M22 267 L25 288 L38 299 M51 267 L55 287 L80 297 M80 265 L96 288" fill="none"/>
 <path d="M0 263 Q23 246 86 254 L97 266 Q57 261 50 269 Q24 264 -2 275Z" fill="canvas"/>
 <path d="M30 259 L41 183 L68 183 L80 258 Q52 265 30 259Z" fill="canvas"/>
 <path d="M36 217 L71 195 L74 213 L34 237Z" fill="canvas"/>
 <path d="M40 186 L41 182 L68 182 L70 190 L38 207Z" fill="canvas"/>
 <path d="M32 248 L75 224 L78 239 L43 261 L30 259Z" fill="canvas"/>
 <path d="M48 260 V248 Q54 236 61 248 V260Z" fill="canvas"/>
 <path d="M51 217 V209 Q54 204 57 209 V217Z" fill="canvas"/>
 <path d="M39 180 L40 154 H68 L70 180Z" fill="canvas"/>
 <path d="M46 155 V178 M62 155 V178 M54 139 V127 M34 179 V171 H75 V179" fill="none"/>
 <path d="M33 178 H76 L73 185 H35Z" fill="canvas"/>
 <path d="M35 155 Q37 145 54 137 Q70 145 74 155Z" fill="canvas"/>
 <path d="M44 151 L53 141 M50 217 H59 M70 247 H74 M69 251 H73" fill="none" stroke-width="1.1"/>
 <circle cx="54" cy="129" r="3.7" fill="canvas"/>
 <circle cx="54" cy="165" r="5.5" fill="canvas"/>
 <path d="M30 161 L14 155 M29 167 L20 168 M78 163 L92 159 M78 168 L88 170" stroke-linecap="round"/>
 <path d="M-5 255 L-5 236 H22 L24 254Z" fill="canvas"/>
 <path d="M-5 237 L7 220 L29 237Z" fill="canvas"/>
 <path d="M6 242 H14 V249 H6Z" fill="canvas"/>
</g>`;

const shell = (x,y,s,angle) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${angle})" stroke-width="1.6" fill="none">
 <path d="M-3 9 Q-18 2 -13 -5 Q-13 -10 -8 -9 Q-5 -15 0 -12 Q6 -15 9 -9 Q15 -10 15 -3 Q17 1 4 9 L5 12 H-5Z" fill="canvas"/>
 <path d="M0 8 V-9 M-2 7 L-8 -6 M3 7 L9 -6 M-4 8 L4 8"/>
</g>`;

const starfish = (x,y,s) => `<g transform="translate(${x} ${y}) scale(${s})">
 <path d="M-5 -6 Q-3 -36 3 -8 Q34 -17 9 2 Q23 31 1 10 Q-24 35 -10 3 Q-38 -12 -5 -6Z" fill="canvas" stroke-width="1.7"/>
 <path d="M0 -10 V-9 M2 0 H3 M-4 3 H-3 M-11 -3 H-10 M10 -3 H11 M9 11 L10 12 M-9 13 L-8 12 M-2 -3 H-1" stroke-linecap="round" stroke-width="1.65"/>
</g>`;
const ripples = Array.from({length: 29}, (_, i) => {
  const x = (29 + i * 139) % 390, y = 263 + (i * 37 % 69);
  return `M${x} ${y} q6 2 15 0 h${i % 13}`;
}).join(' ');

// Z order is independent of the XP milestone at which each layer appears.
const harbor = [
  { stage: 2, motion: 'sun', paths: ` <circle cx="79" cy="79" r="43" fill="canvas" opacity=".6"/>
 <circle cx="79" cy="79" r="32" fill="canvas" stroke-width="1.6"/>` },
  { stage: 7, motion: 'clouds', paths: ` <path d="M-32 101 Q6 82 26 87 C31 68 59 76 60 91 Q76 87 83 99 L102 102 Q49 107 -32 104Z M286 98 Q302 94 321 93 C327 77 347 79 352 86 Q369 59 392 77 L432 72 V96Z" fill="canvas" stroke-width="1.3"/>
 <path d="M21 113 H64 M85 93 H118 M307 105 H356 M376 204 H405 M1 193 H22" stroke-width="2"/>` },
  { stage: 9, motion: 'birds', paths: ` <path d="M131 86 q9 -6 16 3 q3 -10 14 -9 M168 68 q6 -3 10 4 q3 -8 10 -5 M359 160 q10 -3 14 6 q5 -8 13 -7 M107 203 q7 -4 14 3 q0 -8 9 -10" fill="none" stroke-width="2.2" stroke-linecap="round"/>` },
  { stage: 6, motion: 'hills', paths: ` <path d="M0 260 L0 221 L72 234 L105 243 Q127 218 146 235 L178 258 L312 253 Q382 213 407 217 V270Z" fill="canvas"/>` },
  { stage: 3, motion: 'still', paths: ` <path d="M0 259 Q94 255 191 259 T405 258 V373 H0Z" fill="canvas" stroke-width="1.8"/>` },
  { stage: 4, motion: 'water', paths: ` <path d="${ripples}" fill="none" stroke-linecap="round" stroke-width="2.3"/>` },
  { stage: 8, motion: 'still', paths: ` ${lighthouse}` },
  { stage: 8, motion: 'surf', paths: ` <path d="M0 299 Q18 290 32 298 T65 297 T92 296 T121 295 M268 306 H308 M314 304 H346 M99 281 H116" fill="none" stroke-width="1.65"/>` },
  { stage: 1, motion: 'still', paths: ` <path d="M-8 332 C69 315 77 343 156 322 S266 345 408 323 V567 H-8Z" fill="canvas" stroke-width="1.65"/>
 <path d="M89 376 C82 349 308 341 312 367 C322 391 97 401 89 376" fill="canvas" stroke-width="1.3"/>
 <path d="M108 371 H122 M262 377 H279 M289 365 H298 M128 382 L141 384" stroke-width="2"/>` },
  { stage: 3, motion: 'surf', paths: ` <path d="M-4 343 Q29 335 54 338 T106 337 M274 344 Q343 353 403 333 M137 489 Q97 478 24 501 M280 444 Q321 430 409 438" fill="none" stroke-width="2.4"/>` },
  { stage: 4, motion: 'still', paths: ` <path d="M24 382 l4 1 m8 -6 l3 -1 M33 439 l4 2 m18 -6 h1 M338 369 h4 m-8 10 h1 M364 421 h4 m6 7 h1 M105 512 h4 m11 -2 h1 M253 505 h1 m9 -3 h4 M329 469 h3 m7 4 h1" stroke-linecap="round" stroke-width="1.65"/>` },
  { stage: 5, motion: 'shells', paths: ` ${shell(63,363,.94,25)}${shell(382,367,.72,-24)}
 ${shell(68,477,.78,38)}${shell(364,484,1.32,-30)}${shell(296,516,.56,45)}` },
  { stage: 9, motion: 'starfish', paths: `${starfish(354,397,1.24)}${starfish(41,465,1.1)}` },
  { stage: 10, motion: 'ship', paths: ship },
];

module.exports = { harbor };
