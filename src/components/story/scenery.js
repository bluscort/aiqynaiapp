// Ink panorama. Coordinates share a 400-wide page with the
// rabbit, with the horizon just below the centre of the page.
const cloud = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">
  <path d="M0 0 Q1 -10 17 -10 C17 -25 34 -30 42 -23 C50 -53 91 -46 92 -20 Q110 -26 116 -9 Q133 -11 136 -1 C115 5 42 4 0 0Z" fill="canvas"/>
  <path d="M14 -1 Q34 0 45 -4 M88 -16 Q75 -20 71 -11 M37 -17 Q40 -24 48 -24 M67 7 L105 6 M-12 4 H12" fill="none"/>
</g>`;

function tower(x, y, scale, flag) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${flag ? '<path d="M0 -107 L0 -137"/><path d="M0 -136 Q10 -139 15 -134 L24 -132 Q16 -126 1 -127Z" fill="canvas"/>' : ''}
    <path d="M-13 1 L-13 -68 L13 -70 L14 1Z" fill="canvas"/>
    <path d="M-15 -73 L-15 -62 L16 -62 L16 -73Z" fill="canvas"/>
    <path d="M-19 -71 Q-7 -85 0 -114 Q7 -87 20 -71Z" fill="canvas"/>
    <path d="M-5 -42 L-5 -51 Q-2 -58 1 -51 L1 -42Z" fill="canvas"/>
    <path d="M-12 -32 L-6 -32 M-9 -29 H-4 M5 -41 H11 M3 -21 H9 M-12 -68 H13 M-10 -81 L10 -81 M-6 -90 H6" stroke-width="1"/>
  </g>`;
}

const castle = `<g stroke-width="1.65" stroke-linejoin="round" fill="none">
  ${tower(57,289,0.91,true)}${tower(29,285,0.67,false)}
  <path d="M14 293 L14 254 H19 V260 H27 V254 H35 V260 H43 V253 H51 V260 H60 V254 H68 V260 H78 V254 H87 V260 H101 V297 Z" fill="canvas"/>
  ${tower(16,295,0.53,false)}${tower(97,294,0.7,true)}
  <path d="M42 289 V249 H49 V255 H56 V249 H64 V255 H71 V249 H78 V292Z" fill="canvas"/>
  <path d="M51 288 V276 Q60 260 69 276 V290Z" fill="canvas"/>
  <path d="M56 285 V273 M63 285 V273 M44 260 H77 M32 275 H38 M36 278 H41 M72 266 H76" stroke-width="1.15"/>
</g>`;

const mill = `<g stroke-width="1.8" stroke-linejoin="round">
  <path d="M304 302 L314 224 L352 224 L364 301Z" fill="canvas"/>
  <path d="M308 229 Q314 206 333 200 Q351 208 358 229Z" fill="canvas"/>
  <path d="M314 222 Q328 209 331 205 M333 204 L335 222 M347 220 L341 209" fill="none"/>
  <path d="M325 298 L325 280 Q334 269 343 280 V299Z" fill="canvas"/>
  <path d="M313 244 H321 V256 H313Z M345 244 H353 V256 H345Z" fill="canvas"/>
  <path d="M317 244 V256 M349 244 V256 M310 250 H323 M344 250 H356 M310 271 L316 271 M312 274 H320 M330 279 V293 M337 279 V293 M351 282 L359 282" stroke-width="1.1"/>
  <path d="M300 262 H365 V267 H300Z" fill="canvas"/>
  <path d="M301 261 V255 H364 V261 M310 256 V261 M320 256 V261 M330 256 V261 M340 256 V261 M350 256 V261 M359 256 V261" fill="none" stroke-width="1.35"/>
</g>`;
const sails = `<g stroke-width="2" stroke-linejoin="round">
  ${[0,90,180,270].map((angle) => `<g transform="rotate(${angle + 32})">
    <path d="M0 0 L0 -54" stroke-width="1.65"/>
    <path d="M1 -54 H15 L10 -13 L1 -15Z" fill="canvas"/>
    <path d="M1 -46 H14 M1 -38 H13 M1 -30 H12 M1 -22 H11 M8 -54 L6 -14" stroke-width="1.15"/>
  </g>`).join('')}
  <circle r="6" fill="canvas"/><circle r="2" fill="canvas"/>
</g>`;

function flowers(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})" stroke-linejoin="round" stroke-width="1.55">
    <path d="M0 0 Q1 -21 -6 -29 M8 0 Q13 -18 24 -20 M-4 1 Q-25 -6 -21 -17 Q-9 -12 -4 1 M10 0 Q18 -12 28 -9 Q19 1 10 0" fill="canvas"/>
    <path d="M-8 -31 C-23 -38 -10 -46 -6 -35 C-2 -48 11 -38 -2 -31 C13 -30 5 -18 -5 -28 C-4 -13 -17 -22 -10 -29 C-24 -24 -22 -38 -8 -31Z" fill="canvas"/>
    <circle cx="-6" cy="-31" r="4" fill="canvas"/>
    <path d="M23 -19 C12 -14 12 -25 20 -24 Q19 -34 26 -26 C36 -28 32 -19 27 -20 Q27 -14 23 -19Z" fill="canvas"/>
  </g>`;
}
const grasses = Array.from({length: 53}, (_, i) => {
  const x = i * 179 % 402, y = 330 + (i * 97 % 208);
  return `M${x} ${y} l-3 -5 m6 5 l2 -7 m1 7 l5 -3`;
}).join(' ');

const apple = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="1.5">
 <path d="M0 -5 Q-10 -9 -7 2 Q-5 10 0 7 Q8 10 8 -1 Q7 -8 0 -5Z" fill="canvas"/>
 <path d="M0 -4 Q0 -10 4 -12" fill="none"/>
 <path d="M1 -7 Q5 -14 11 -9 Q7 -5 1 -7Z" fill="canvas"/>
 <path d="M-4 0 Q-4 -3 -2 -2" stroke-linecap="round" fill="none"/>
</g>`;

function appleTree(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})" stroke-linejoin="round" stroke-width="1.8">
    <path d="M-12 0 Q-4 -9 -5 -36 L-25 -58 L-2 -46 L2 -75 L5 -44 L22 -55 L6 -30 Q4 -9 15 0 Q0 -4 -12 0Z" fill="canvas"/>
    <path d="M-22 -42 C-55 -46 -48 -82 -33 -85 Q-31 -110 -9 -106 Q9 -124 24 -100
      Q47 -100 40 -78 C62 -57 38 -31 18 -41 Q-4 -26 -22 -42Z" fill="canvas"/>
    <path d="M-31 -82 Q-28 -98 -15 -97 M-7 -100 Q3 -112 14 -101" stroke-width="1.65" fill="none"/>
    <path d="M-12 -75 q5 2 7 7 q1 -6 5 -8 M19 -80 q2 3 6 4 l4 -6 M-26 -54 l4 3 l3 -5 M0 -14 l1 -11 M-6 -6 l3 -7" fill="none" stroke-width="1.3"/>
    ${apple(-24,-70,.9)}${apple(6,-90,1)}${apple(24,-58,1.07)}${apple(-4,-49,.85)}
  </g>`;
}

const basket = `<g transform="translate(43 456)" stroke-width="1.9" stroke-linejoin="round" fill="none">
 <path d="M-22 -2 C-21 -50 22 -50 22 -2" stroke-width="1.65"/>
 <path d="M-22 -2 C-21 -50 22 -50 22 -2" stroke-width="2.7"/>
 ${apple(-13,-8,1.16)}${apple(1,-12,1.3)}${apple(16,-7,1.1)}
 <path d="M-28 -5 L-21 15 Q0 23 21 15 L28 -5Z" fill="canvas"/>
 <path d="M-26 1 Q0 8 26 1 M-23 9 Q0 16 23 9 M-14 -3 L-10 17 M0 0 V18 M14 -3 L10 17" stroke-width="1.25"/>
 <path d="M-29 -9 Q0 -3 29 -9 L29 -3 Q0 3 -29 -3Z" fill="canvas"/>
 ${apple(31,12,1.16)}
</g>`;

// Z order is independent of the XP milestone at which each layer appears.
const orchard = [
  { stage: 2, motion: 'sun', paths: ` <g stroke-width="1.5" transform="translate(-236 0)">
  <circle cx="302" cy="69" r="27" fill="canvas"/>
  ${Array.from({length:16},(_,i)=>`<path d="M302 35 V${i%2?27:22}" transform="rotate(${i*22.5} 302 69)"/>`).join('')}
 </g>` },
  { stage: 8, motion: 'clouds', paths: ` ${cloud(-35,99,1.16)}${cloud(267,106,1.21)}${cloud(140,50,0.55)}
 ${cloud(-39,203,0.76)}${cloud(358,192,0.95)}` },
  { stage: 10, motion: 'birds', paths: ` <path d="M102 84 q8 -2 12 6 q1 -8 9 -9 M128 69 q5 0 7 5 q1 -5 7 -6 M248 115 q4 0 7 5 q1 -5 6 -6" stroke-width="1.9" fill="none"/>` },
  { stage: 4, motion: 'hills', paths: ` <path d="M0 285 L30 221 L74 256 L119 208 L179 270 L239 239 L266 257 L303 203 L402 276 V355 H0Z" fill="canvas"/>
 <path d="M96 233 L119 208 L147 237 L123 225 L118 235 L111 223Z M280 238 L303 203 L335 227 L310 222 L299 230 L298 219Z" fill="canvas"/>
 <path d="M0 303 Q92 238 196 294 Q292 226 400 281 V352 H0Z" fill="canvas"/>` },
  { stage: 6, motion: 'still', paths: ` ${castle}` },
  { stage: 4, motion: 'still', paths: ` <path d="M0 288 Q84 258 194 332 L0 388Z" fill="canvas" stroke-width="1.7"/>` },
  { stage: 9, motion: 'still', paths: ` ${mill}` },
  { stage: 4, motion: 'still', paths: ` <path d="M400 292 Q323 268 177 341 L400 386Z" fill="canvas" stroke-width="1.7"/>` },
  { stage: 9, motion: 'still', paths: ` <path d="M54 282 C128 280 39 307 144 319 L140 331 C-8 305 103 288 62 282Z M335 289 Q321 303 274 314 L314 317 Q360 299 341 289Z" fill="canvas"/>` },
  { stage: 7, motion: 'trees', paths: appleTree(19,337,.85) + appleTree(383,330,.73) },
  { stage: 1, motion: 'still', paths: ` <path d="M-3 339 Q166 284 403 329 V562 H-3Z" fill="canvas" stroke-width="1.8"/>
 <path d="M80 370 Q91 345 216 348 Q315 347 323 369 C327 391 85 398 80 370Z" fill="canvas" stroke-width="1.4"/>
 <path d="M102 370 l12 -3 M119 371 l8 -2 M277 358 l9 2 M281 364 h16 M244 382 l14 -2 M133 381 l9 1" stroke-width="1.6"/>` },
  { stage: 3, motion: 'grass', paths: ` <path d="M-5 355 Q71 330 128 337 M301 342 Q361 338 406 346 M-10 421 Q27 402 59 405 M313 493 Q368 473 400 479" stroke-width="1.65" fill="none"/>
 <path d="${grasses}" fill="none" stroke-width="1.35" opacity="0.68"/>` },
  { stage: 5, motion: 'flowers', paths: ` ${flowers(39,383,0.82)}${flowers(351,401,1.08)}${flowers(75,357,0.48)}${flowers(317,344,0.54)}
 ${flowers(383,470,0.85)}${flowers(302,526,0.54)}${flowers(79,505,0.82)}` },
  { stage: 10, motion: 'still', paths: basket + apple(352,440,1.18) + apple(61,344,.9) },
  { stage: 9, motion: 'sails', paths: sails },
];

module.exports = { orchard };
