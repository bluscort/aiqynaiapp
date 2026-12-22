// Floating observatory and a little mail airship, on the same 400 × 560 page.
const airship = `
 <g stroke-width="1.9" stroke-linejoin="round" fill="canvas">
  <path d="M30 58 L45 84 H76 L86 57Z M48 54 L54 84 M69 54 L68 83" fill="none"/>
  <path d="M93 31 Q110 17 116 21 L111 43 L118 62 Q111 65 91 55Z" fill="canvas"/>
  <path d="M106 37 L113 31 M109 49 L115 53" fill="none"/>
  <path d="M12 42 C12 6 74 4 107 42 C75 80 12 77 12 42Z" fill="canvas"/>
  <path d="M12 42 C18 23 49 9 107 42 C54 74 22 60 12 42Z" fill="canvas"/>
  <path d="M13 43 Q49 37 107 42 M100 42 H113 M22 41 Q29 30 43 30 M31 52 L43 54" stroke-width="1.3" fill="none"/>
  <path d="M13 36 Q3 38 7 46 L13 48Z"/>
  <path d="M35 19 Q20 41 36 64 M80 22 Q71 42 81 61" fill="none"/>
  <circle cx="55" cy="42" r="14" fill="canvas"/>
  <path d="M38 80 H82 L75 93 Q56 98 44 93Z" fill="canvas"/>
  <path d="M37 79 H82 L80 84 H38Z" fill="canvas"/>
  <path d="M80 87 H91 M91 88 Q85 68 93 74 L91 88 Q99 105 90 101Z" fill="canvas"/>
  <path d="M48 87 V92 M60 87 V92 M72 87 V92" stroke-width="1.65"/>
 </g>
`;

const spire = (x,y,s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="1.9" stroke-linejoin="round" fill="canvas">
 <path d="M-15 0 L-13 -74 H13 L16 0Z"/>
 <path d="M-17 -70 H17 V-64 H-17Z M-17 -25 H17 V-19 H-17Z" fill="canvas"/>
 <path d="M-19 -70 C-30 -89 -8 -91 0 -112 C4 -98 27 -90 19 -70Z" fill="canvas"/>
 <path d="M-9 -71 Q-14 -85 -1 -103 Q8 -84 6 -71 M-18 -38 H-9 M9 -33 H15 M-15 -13 H-8 M12 -80 L18 -80" fill="none" stroke-width="1.3"/>
 <path d="M0 -109 V-125" stroke-width="2.5"/>
 <circle cy="-117" r="3.3" fill="canvas"/>
 <path d="M-8 -37 V-52 Q-3 -63 2 -52 V-37Z M-7 0 V-10 Q-1 -19 5 -10 V0Z" fill="canvas"/>
 <path d="M-8 -45 H2 M-3 -55 V-37" stroke-width="1.2"/>
</g>`;

const island = `<g stroke-width="1.7" stroke-linejoin="round">
 <path d="M-7 267 L109 269 L94 301 L76 307 L63 331 L50 313 L40 316 L19 293 L10 297Z" fill="canvas"/>
 <path d="M27 282 L44 300 L35 274 M64 319 L81 279 L62 291Z" fill="canvas"/>
 <path d="M25 276 L21 329 L31 335 L37 277Z M43 276 L39 318 L44 326 L50 277Z" fill="canvas"/>
 <path d="M27 285 L25 319 M32 295 L30 311 M46 279 L44 304"/>
 ${spire(86,264,.72)}${spire(24,267,.88)}
 <path d="M16 269 V244 H94 V269Z" fill="canvas"/>
 ${spire(57,269,1.02)}
 <path d="M-5 257 Q8 248 17 257 Q31 250 40 262 Q52 256 70 263 Q87 249 98 258 Q118 256 112 273 Q83 283 55 275 Q34 286 -5 272Z" fill="canvas"/>
 <path d="M-4 266 Q16 257 23 265 M74 268 Q88 258 94 265" fill="none" stroke-width="1.65"/>
</g>`;

const crystal = (x,y,s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="1.5" stroke-linejoin="round">
 <path d="M-15 -1 L-26 -24 L-23 -34 L-10 -29 L1 -1Z" fill="canvas"/>
 <path d="M-8 0 L-12 -38 L-3 -54 L9 -40 L6 0Z" fill="canvas"/>
 <path d="M-12 -38 L-3 -54 L-1 -34 L9 -40 M-1 -34 V-2" fill="canvas"/>
 <path d="M2 0 L11 -21 L24 -28 L25 -15 L13 0Z" fill="canvas"/>
 <path d="M11 -21 L17 -16 L24 -28 M17 -16 L10 0 M-25 -24 L-16 -22 L-10 -29 M-16 -22 L-9 -3" fill="none" stroke-width="1.2"/>
</g>`;

const stars = Array.from({length: 62}, (_, i) => {
 const x = (i * 113 + 7) % 403, y = (i * 71 + 9) % 292;
 if (i % 6) return `M${x} ${y}h.7`;
 return `M${x} ${y}h8m-4 -5v10`;
}).join(' ');

// Z order is independent of the XP milestone at which each layer appears.
const skyCity = [
  { stage: 3, motion: 'stars', paths: ` <path d="${stars}" fill="none" stroke-width="2.4" stroke-linecap="round"/>` },
  { stage: 2, motion: 'sun', paths: ` <circle cx="64" cy="76" r="42" fill="canvas" opacity=".13"/>
 <path d="M75 45 C50 69 69 94 96 86 C82 119 32 109 32 77 C32 57 50 38 75 45Z" fill="canvas" stroke-width="1.9"/>` },
  { stage: 6, motion: 'glint', paths: ` <path d="M87 51 Q88 64 100 66 Q88 67 87 81 Q85 67 74 66 Q85 63 87 51Z M298 145 Q300 156 309 157 Q299 159 298 171 Q295 159 286 157 Q296 154 298 145Z" fill="canvas"/>` },
  { stage: 10, motion: 'shooting', paths: ` <path d="M104 93 L152 64 M319 92 L340 77 M11 122 L47 103" stroke-width="1.8"/>` },
  { stage: 4, motion: 'clouds', paths: ` <path d="M-36 301 L0 280 Q23 231 83 248 Q98 221 137 246 Q180 227 232 266 Q263 237 282 248 Q300 224 328 242 Q376 189 408 227 L436 238 V350 H-36Z" fill="canvas"/>` },
  { stage: 8, motion: 'bridge', paths: ` <path d="M94 271 Q157 317 217 280 T339 282" stroke-width="1.65" fill="none"/>
 <path d="M96 264 Q160 307 217 273 T339 275" stroke-width="1.6" fill="none"/>
 <path d="M119 277 V289 M144 286 V295 M167 288 V296 M190 284 V293 M260 260 V270 M282 261 V270 M307 264 V276" stroke-width="2" fill="none"/>` },
  { stage: 8, motion: 'farIsland', paths: ` <g transform="translate(406 204) scale(-.32 .32)">${island}</g>` },
  { stage: 7, motion: 'island', paths: ` ${island}` },
  { stage: 4, motion: 'mist', paths: ` <path d="M-24 321 L-3 307 Q12 295 29 316 Q43 303 64 318 Q66 295 107 301 Q146 263 191 308 Q253 285 303 314 Q314 287 341 302 Q358 285 369 298 Q398 275 404 292 L424 300 V399 H-24Z" fill="canvas" stroke-width="1.7"/>` },
  { stage: 1, motion: 'still', paths: ` <path d="M-3 350 Q7 319 46 337 Q55 314 86 328 Q106 306 149 318 Q188 295 238 325 Q272 312 302 332 Q351 310 365 336 Q382 313 404 328 V563 H-3Z" fill="canvas" stroke-width="1.8"/>
 <ellipse cx="200" cy="370" rx="115" ry="22" fill="canvas" stroke-width="1.5"/>
 <ellipse cx="200" cy="369" rx="106" ry="18" fill="none" stroke-width="2.5" stroke-dasharray="8 4"/>` },
  { stage: 4, motion: 'surf', paths: ` <path d="M0 421 Q12 401 37 409 Q65 393 86 420 M335 458 Q349 444 366 450 Q388 425 411 438 M29 517 Q59 482 94 508 Q130 486 148 510 M249 522 Q300 488 336 519" stroke-width="2" fill="none"/>` },
  { stage: 5, motion: 'crystals', paths: ` ${crystal(44,384,.85)}${crystal(366,394,1.05)}${crystal(328,369,.54)}${crystal(32,495,1.17)}${crystal(351,522,.69)}` },
  { stage: 6, motion: 'stars', paths: ` <path d="M76 436 l4 8 l7 3 l-7 3 l-4 9 l-3 -9 l-7 -3 l7 -3Z M321 405 l3 7 l8 3 l-8 3 l-3 9 l-3 -9 l-8 -3 l8 -3Z M128 494 l4 7 l6 3 l-6 3 l-4 8 l-3 -8 l-6 -3 l6 -3Z" stroke-width="1.4" fill="canvas"/>` },
  { stage: 9, motion: 'airship', paths: airship },
];

module.exports = { skyCity };
