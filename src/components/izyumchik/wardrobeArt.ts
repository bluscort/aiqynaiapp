import type { ItemId, Outfit } from '../../lib/wardrobe';

// All layers use the toy's original 400 × 400 coordinate system. The thumbnail
// renderer reuses the exact same cut pieces, without the plush underneath.
const ink = '#302422';
const cream = '#FFF5DF';
const gold = '#FFD16A';
const line = (d: string, color = ink, width = 2.6) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const cut = (d: string, fill: string, width = 4, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const fill = (d: string, color: string) => cut(d, color, 0, 'none');
const dot = (x: number, y: number, r: number, color: string, w = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${ink}" stroke-width="${w}"/>`;
const group = (transform: string, paths: string) => `<g transform="${transform}">${paths}</g>`;
const star = (x: number, y: number, size: number, color: string) =>
  group(`translate(${x} ${y}) scale(${size / 10})`, cut('M0 -10 3 -4 10 -3 5 2 6 9 0 6 -6 9 -5 2 -10 -3 -3 -4Z', color, 1.8));

function sleeves(main: string, shade: string, cuff: string, detail = '', puff = false) {
  const paw = cut(puff ? 'M166 224 Q137 218 123 239 Q109 239 101 259 L127 302 Q148 298 153 284 Q176 275 180 255 C185 237 177 226 166 224Z'
    : 'M167 224 Q142 219 127 242 L103 259 Q103 280 129 299 Q153 291 174 266 C187 249 180 227 167 224Z', main)
    + fill('M121 280 Q146 272 162 247 L169 268 Q150 290 129 296Z', shade)
    + line('M130 243 L140 239 M129 283 L136 279 M133 286 L139 282', shade, 2)
    + cut('M101 257 Q108 254 114 259 Q118 277 136 290 Q138 296 126 301 Q106 292 98 267Z', cuff, 3)
    + line('M104 264 L112 260 M111 278 L117 274 M122 291 L128 285', ink, 1.6)
    + (puff ? line('M120 243 Q122 265 147 287', ink, 3) : '');
  const wave = cut(puff ? 'M237 221 Q248 219 263 225 Q275 230 284 214 L316 247 Q304 270 285 269 Q274 279 251 273 Q217 268 217 245 Q217 225 237 221Z'
    : 'M238 223 Q249 221 266 230 Q276 232 286 215 L314 246 Q295 280 244 268 C214 263 210 228 238 223Z', main)
    + fill('M242 248 Q278 265 301 241 L306 251 Q287 273 248 267Z', shade)
    + line('M265 237 L272 236 M271 263 L277 260 M275 265 L282 261', shade, 2)
    + cut('M282 214 Q284 209 291 210 Q302 228 318 238 Q321 244 312 252 Q291 246 276 223Z', cuff, 3)
    + line('M287 217 L281 223 M298 230 L291 237 M310 239 L305 246', ink, 1.6)
    + (puff ? line('M263 230 Q254 253 274 271', ink, 3) : '');
  return { paw: paw + detail, wave };
}

const jersey = 'M166 212 Q147 219 141 245 Q126 276 137 305 Q141 325 199 326 Q255 326 261 305 Q271 268 248 230 Q237 214 223 211Z';
const hem = 'M137 302 Q189 319 261 302 L259 316 Q198 337 139 315Z';
const folds = 'M148 249 L145 259 M152 252 L149 261 M143 288 L148 297 M147 286 L151 294 M251 278 L255 287 M249 280 L251 285';
const ribs = 'M149 309 L150 316 M156 311 L157 318 M164 313 L165 319 M232 313 L231 321 M240 312 L239 319 M247 310 L246 316';
const collar = 'M164 220 Q199 241 235 218 L242 236 Q201 260 157 237Z';
const hoodie = {
  ...sleeves('#ECB248', '#CC8335', '#FFCF69'),
  body: cut(jersey, '#F4B643')
    + fill('M151 235 Q128 306 209 313 L145 310 Q127 286 151 235M243 247 Q257 267 253 297 L262 299 Q268 270 243 247', '#D88D32')
    + cut(hem, '#F9C765', 3) + line(ribs, '#95602B', 1.7)
    + cut('M179 274 Q175 288 158 293 L160 305 Q199 315 239 305 L240 293 Q226 286 223 274Z', '#FBC45E', 3)
    + line('M181 278 Q177 290 165 295 M219 279 Q223 289 234 295', '#AE6C26', 2)
    + line(folds, '#995A26', 1.8)
    + cut('M161 213 Q140 205 134 223 Q125 239 157 245 L196 252 Q223 251 249 239 Q270 217 241 210 Q215 222 161 213Z','#D78A32')
    + cut('M140 224 Q162 238 201 242 Q232 238 253 221 L253 237 Q230 252 197 254 Q150 249 139 238Z','#FFD36F',3)
    + dot(182,249,4,ink) + dot(216,249,4,ink)
    + line('M182 249 Q185 260 179 270 M216 249 L219 266',ink,6)
    + line('M182 249 Q185 260 179 270 M216 249 L219 266',cream,3.5)
    + line('M196 289 L205 299 M196 299 L205 289','#9B5A28',3),
};

const shirt = {
  ...sleeves('#77B6AB', '#42837A', '#E5EDDF', line('M127 245L148 274M116 268L144 245', cream, 3)),
  body: cut(jersey, '#79BDB3')
    + line('M149 249 Q195 268 253 249 M138 276 Q198 292 260 274 M141 301 Q197 320 258 300 M168 228 L160 315 M222 226 L233 317','#407E78',8)
    + line('M151 246 Q196 262 251 246 M139 272 Q198 285 260 270 M142 296 Q198 313 257 295 M174 230 L167 318 M228 230 L239 314',cream,2.5)
    + cut('M189 232 L206 232 L207 324 L191 324Z','#CCE2CE',2.6)
    + [255,275,295,315].map(y => dot(199,y,3,ink)).join('')
    + cut('M149 225 L178 213 L198 240 L172 263Z M198 240 L221 211 L247 224 L226 260Z',cream,3.4)
    + cut('M215 270 L245 267 L246 286 L232 295 L217 290Z','#AFE4D5',3)
    + line('M216 276 L244 273 M145 286 L150 299 M151 289 L155 297',ink,1.9),
};

const knit = {
  ...sleeves('#D76451', '#AB453D', '#FFE1B8', line('M120 248 Q125 268 144 282', cream, 5)),
  body: cut(jersey, '#DF6D56')
    + cut(hem, '#BD4F44', 3) + line(ribs, ink, 1.7)
    + cut(collar,'#B5483F',3) + line('M169 231 L166 239 M179 234 L176 243 M222 235 L225 243 M231 230 L234 239',cream,2.5)
    + line('M144 251 Q202 271 254 251 M137 284 Q194 305 261 284',cream,4)
    + [149,174,199,224,249].map((x,i) => group(`translate(${x} ${[270,276,278,276,270][i]})`,
      fill('M0 -13L11 0 0 13 -11 0Z',cream)+fill('M0 -6 L5 0 0 6 -5 0Z','#994237'))).join('')
    + line('M155 295L150 301 M161 296L156 303 M233 296L237 302 M240 294L245 300','#983D38',2),
};

const varsity = {
  ...sleeves('#FAE9CF', '#D0AF90', '#8F3945'),
  body: cut(jersey, '#984155')
    + fill('M151 238 Q133 296 174 316 L143 305 Q131 277 151 238','#733344')
    + cut(hem, '#663142',3) + line('M142 309 Q202 326 256 309',cream,3.5)
    + cut(collar,'#743647',3) + line('M162 230 Q196 252 238 229',cream,4)
    + line('M192 246 L192 312 M209 246 L209 312', ink,2.5)
    + [254,270,286,302].map(y => dot(200,y,3.7,gold,1.5)).join('')
    + star(232,267,15,cream) + star(232,267,8,gold)
    + line('M155 297L174 280 M228 288 L246 299',ink,8)
    + line('M155 297L174 280 M228 288 L246 299',cream,4),
};

const puffer = {
  ...sleeves('#AAA7E8', '#726BAA', '#64598A','',true),
  body: cut('M150 222 Q131 227 133 252 Q120 261 128 281 Q120 296 133 306 Q127 329 193 330 Q258 330 266 315 L263 303 Q278 292 269 275 Q275 260 260 248 Q265 227 244 220Z','#AAA7E8')
    + line('M136 251 Q184 267 259 247 M131 278 Q195 292 267 273 M135 304 Q207 316 262 300','#7F72B8',8)
    + line('M134 252 Q187 270 260 249 M129 281 Q195 295 268 275 M133 306 Q207 319 263 302',ink,3)
    + cut('M141 219 Q137 237 147 246 Q204 261 252 242 L254 214Z','#8881CC',3)
    + line('M199 236 L199 328',ink,10) + line('M199 237 L199 328',cream,4)
    + cut('M193 241L206 241L205 259L194 259Z',gold,2.5)
    + line('M150 233L169 240 M141 263 L158 268 M143 291L154 294 M228 266 L244 263','#E5E0FF',5)
    + line('M152 298L169 284 M233 282L251 294',ink,4),
};

// A low brim keeps the toy's brows and eyes visible. Ears stay behind the fabric.
const beanie = cut('M123 110 C127 48 221 27 259 96 L259 107 L129 125Z','#729E83')
  + fill('M126 110 Q130 72 170 63 Q146 79 151 109Z','#47765F')
  + line('M148 100 Q149 74 171 62 M171 95 Q173 69 185 57 M203 92 Q204 72 196 56 M232 90 Q226 71 209 60','#426C54',3.5)
  + cut('M119 106 Q163 84 252 87 Q263 87 265 98 L265 111 Q168 108 126 130 Q116 128 119 106Z','#95B999')
  + line('M131 110L135 122 M141 106L145 118 M152 102L155 115 M164 101L167 113 M175 99L177 111 M186 97L188 109 M198 96L199 108 M241 93L243 105 M252 94L254 106','#456F5A',2.5)
  + cut('M208 92L233 91L234 112L209 113Z',cream,2.4)
  + line('M217 98L226 106 M216 106L225 97','#9F5A36',2.8);
const cap = dot(185,58,8,'#DF654C',3) + cut('M117 119 Q119 65 180 57 Q226 49 256 95 L221 108 L126 131Z','#CC5045')
  + fill('M122 117 Q126 80 163 68 Q144 86 150 113Z','#A7423C')
  + line('M150 114 Q151 74 183 58 M121 116 Q155 104 176 105 M225 66 L233 74',ink,2)
  + star(203,80,13,cream)
  + cut('M179 106 Q225 84 281 98 Q303 103 290 113 Q249 126 179 106Z','#E77858')
  + line('M193 107 Q250 117 282 108','#A23D33',2.5);
const bucket = cut('M130 97 L145 60 Q194 43 239 57 L257 97Z','#E2C190')
  + cut('M132 84 Q186 69 250 78 L254 91 L129 99Z','#916647',3)
  + cut('M130 95 Q199 77 256 88 L285 110 Q203 99 107 132Z','#F1D5A3')
  + line('M122 120 Q191 94 270 104 M131 109 Q190 89 261 97 M154 68 Q176 60 188 61','#AB7A4A',2)
  + [0,72,144,216,288].map(a => group(`translate(160 88) rotate(${a})`,dot(0,-9,6,cream,1.5))).join('') + dot(160,88,5,'#F6AD39',1.6);
const beret = cut('M171 58 L161 40 Q162 34 169 34 L182 53Z','#80343F',3.5)
  + cut('M132 115 C73 115 90 66 148 53 Q221 34 252 87 Q252 104 235 103Z','#B44556')
  + fill('M102 86 Q119 108 166 88 L139 108 Q108 120 102 86Z','#873748')
  + cut('M126 107 Q184 80 246 88 L250 103 Q173 102 130 125Z','#843042',3.5)
  + line('M123 74Q139 62 168 59 M109 86 L115 79','#EB8E8B',4)
  + dot(148,105,8,gold,2.5);
const crown = cut('M130 77 L166 87 L187 46 L219 79 L249 61 L244 104 Q195 97 150 116Z','#EDAA32')
  + fill('M141 84 L164 95 L171 107 L154 111Z M187 53 L189 88 L205 95 L216 82Z','#FFDE76')
  + cut('M144 103 Q197 88 247 94 L247 108 Q198 103 149 119Z','#FFDA69',3.5)
  + dot(129,76,6,gold,3)+dot(187,44,7,gold,3)+dot(250,60,6,gold,3)
  + cut('M191 69 L205 85 L195 102 L181 88Z','#E55852',3)
  + line('M189 83L192 79 M162 107L176 103 M214 99L234 99',cream,3);

const temples = line('M114 146 L153 150 M256 144L277 138 M201 148 Q206 143 212 147',ink,5);
const glint = line('M160 143 L168 135 M164 147L168 143 M218 139L226 131','#FFF8EB',3);
const round = temples + dot(176,150,24,'none',5) + dot(235,146,24,'none',5)
  + line('M160 164 Q169 173 180 171 M219 160 Q230 169 241 166','#C98B4F',2.5) + glint;
const sun = temples + cut('M145 132 Q170 129 201 133 L199 155 Q194 175 164 169 Q151 166 145 132Z M210 132 Q240 125 265 125 Q264 161 244 165 Q216 171 213 149Z','#433B48',5)
  + line('M155 139L173 137 M221 137 L243 133','#E3D6CD',3.5)
  + line('M160 155L169 145 M169 156L181 143 M231 154L242 141','#82768C',4);
const hearts = temples + [0,1].map(i => group(`translate(${175+i*60} ${146-i*4}) rotate(-4)`,
  cut('M0 27 Q-38 2 -24 -14 Q-14 -25 0 -12 Q14 -26 24 -15 Q37 0 0 27Z','#EF6F80',4,'#793340')
  + line('M-19 -6 Q-16 -13 -11 -11',cream,4))).join('');
const pilot = temples + line('M185 127L226 124','#95653E',5)
  + cut('M200 136 Q191 124 162 132 Q140 143 160 166 Q178 183 196 155Z M211 135 Q222 120 250 125 Q271 136 254 159 Q239 177 216 153Z','#426B6C',4,'#674B38')
  + line('M158 148 L170 135 M166 151L181 134 M231 157L253 135 M220 151L237 132','#8AC6B9',5)
  + line('M153 142 Q159 130 182 131 M225 128 Q250 123 255 132',gold,3);
const visor = temples + cut('M139 133 Q200 118 270 124 L265 150 Q260 165 230 164 L209 153 L187 168 Q147 174 143 155Z','#675B98',5)
  + fill('M146 145 Q198 130 265 136 L263 146 L230 153 L209 146 L175 159 L150 157Z','#DF90B1')
  + line('M169 160 L188 134 M182 158L200 133 M233 150L247 129','#FFDA9C',4)
  + line('M148 136Q207 123 263 129','#E6E2FF',3.5);

// Draw a single outside panel, then mirror it to the other foot with a slight lift.
const high = 'M124 360 Q123 346 141 344 L155 332 L155 320 Q164 315 172 324 L192 322 L193 359Z';
const low = 'M123 359 Q121 344 141 343 L160 331 Q170 332 178 339 L191 333 L193 360Z';
const lace = line('M146 342L157 348 M151 337L162 343 M156 332L167 338',ink,5)
  + line('M146 342L157 348 M151 337L162 343 M156 332L167 338',cream,2.8);
function sole(color: string, tread: string) {
  return cut('M122 356 Q152 361 194 354 L195 367 Q192 375 140 374 Q118 373 122 356Z',color,3.8)
    + cut('M125 367 Q153 372 194 364 L193 371 Q133 382 125 367Z',tread,2.5)
    + line('M139 371L139 374 M146 371L146 374 M181 369L181 372',ink,1.8);
}
const court = cut(high,cream)
  + cut('M154 322 L167 319 L171 325 L192 322 L193 333 L164 336Z','#C04A40',2.5)
  + cut('M124 359 Q121 345 142 344 L147 349 Q136 352 136 361 M175 358 L181 338 L192 335 L194 356Z','#E26450',2.5)
  + line('M156 355 L173 339 L174 351','#C04A40',4)+lace+sole(cream,'#CE574A');
const dash = cut(low,'#ECDFCA')
  + cut('M124 354 L141 344 L156 356 L164 349 L171 352 L188 335 L195 354 L170 363 L132 363Z','#509583',2.6)
  + line('M159 354L176 343 M166 355L180 347','#D8F7AF',3) + lace
  + cut('M120 355 Q146 361 173 356 L196 351 L198 364 L186 372 L169 369 L159 374 L134 373 Q120 370 120 355Z',cream)
  + line('M127 368L143 372 M172 368L184 370 M188 357L184 362','#30635B',3);
const summit = cut('M124 357 Q122 344 142 343 L155 327 L155 313 L192 313 L194 360Z','#D39759')
  + cut('M153 320 L155 311 Q177 318 193 311 L193 324 L156 327Z','#5C4541',3)
  + cut('M155 336 L192 331 L193 342 L152 345Z','#FABD62',2.8)
  + line('M146 346 L157 350 M150 340 L161 344 M165 336 L178 335',ink,2.6)
  + fill('M122 359 Q121 346 137 345 L145 360Z M183 359L185 346L194 345L196 360Z','#765143')
  + sole('#F1C38C','#503937');
const orbit = cut(low,'#A49CDD')
  + cut('M123 357 Q125 342 143 343 L158 353 L180 337 L191 333 L193 355Z','#6C669E',2.7)
  + dot(171,350,10,'#4E4068',2) + dot(171,350,5,'#FFD776')
  + line('M160 355L182 344',cream,2.5)+lace+sole('#EBE7FF','#8174C3')
  + line('M167 364L186 361','#9087D3',4);
const comet = cut(high,'#484450')
  + cut('M152 330 L157 317 L176 324 L192 317 L194 332 L175 336Z','#736781',3)
  + cut('M125 358 Q122 343 141 343 L156 354 L182 339 L192 343 L194 355Z','#DB523F',2.5)
  + star(181,345,10,gold) + line('M172 346L155 354 M172 340L150 349',gold,3) + lace
  + sole('#FFE4BB','#D65947');
function shoes(shoe: string) {
  return { leftFoot: shoe, rightFoot: group('translate(400 -5) scale(-1 1)',shoe) };
}

// The origin of each sweet is the centre of the front paw. Draw the handle
// behind the paw so the same grip works with every sleeve and on the robot.
const shine = '#FFFEF5';
const sparkle = (x: number, y: number) => group(`translate(${x} ${y})`,
  fill('M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10Z', shine));
function handle(color: string, length = 30) {
  return cut(`M-7 29 V-${length} H7 V29Z`, cream)
    + line('M-4 21 L4 15 M-4 9 L4 3 M-4 -3 L4 -9 M-4 -15 L4 -21', color, 5)
    + dot(0,30,10,color,4) + dot(-3,27,3,shine);
}
const stick = (color: string) => handle(color, 106)
  + line('M-4 -32 L4 -38 M-4 -45 L4 -51 M-4 -58 L4 -64 M-4 -71 L4 -77 M-4 -84 L4 -90',color,5);

// A small, faceted cocktail pick with a loop running from guard to pommel.
const sugar = handle('#F58255')
  + cut('M-11 -26 L-8 -123 L0 -153 L8 -123 L11 -26Z','#FFD787',4.5)
  + fill('M0 -143 L6 -122 L9 -32 H0Z','#FA9352')
  + line('M-4 -111 L-6 -64',shine,3.5) + sparkle(1,-106) + dot(4,-54,2,shine)
  + line('M25 -27 Q43 24 7 30',ink,11) + line('M25 -27 Q43 24 7 30','#FFAC5C',4)
  + cut('M-28 -34 H28 Q36 -34 34 -26 Q33 -20 25 -21 H-26 Q-34 -20 -35 -27 Q-35 -34 -28 -34Z',gold)
  + dot(0,-28,10,'#F47859',3.5) + dot(-3,-31,3,shine);

const rapier = handle('#32AC9D')
  + cut('M-6 -38 L-3 -143 L0 -161 L4 -143 L6 -38Z','#A0F4DE',4)
  + line('M-1 -125 L-2 -66',shine,2.8)
  + line('M-34 -26 Q-51 -43 -29 -37 Q15 -14 34 -30 Q51 -41 43 -10 Q36 24 5 29',ink,10)
  + line('M-34 -26 Q-51 -43 -29 -37 Q15 -14 34 -30 Q51 -41 43 -10 Q36 24 5 29',gold,4)
  + cut('M-30 -26 Q-18 -55 0 -51 Q20 -54 31 -26 Q0 -14 -30 -26Z','#71DDC3')
  + fill('M-20 -26 Q7 -25 12 -46 Q21 -41 28 -27 Q4 -19 -20 -26Z','#35A69C')
  + line('M-17 -34 Q-12 -43 -4 -43',shine,4) + dot(0,-22,7,gold,3);

const axe = stick('#EE666A')
  + cut('M-9 -110 V-141 Q1 -150 10 -141 V-105Z',gold)
  + cut('M-35 -132 Q-18 -125 0 -127 Q23 -127 41 -145 Q29 -98 53 -71 Q18 -65 1 -96 L-34 -93 Q-24 -112 -35 -132Z','#F46A71',4.5)
  + fill('M39 -132 Q33 -96 49 -74 Q16 -74 9 -98 Q27 -94 39 -132Z','#B83558')
  + cut('M39 -144 Q30 -98 53 -71 L39 -72 Q18 -101 39 -144Z','#FFB098',3)
  + line('M-19 -117 Q-2 -110 19 -121','#FFDCD3',5)
  + dot(0,-111,12,gold,4) + dot(0,-111,5,'#DF445A') + sparkle(23,-103);

const mallet = stick('#DF7DAC')
  + cut('M-36 -143 Q0 -150 36 -143 V-84 Q0 -78 -36 -84Z','#FFAFCA',4.5)
  + fill('M-33 -103 Q-1 -89 33 -101 V-86 Q0 -80 -33 -86Z','#E377A3')
  + [-1,1].map(side => group(`scale(${side} 1)`,
    cut('M27 -143 Q36 -155 49 -145 Q58 -135 53 -91 Q51 -75 35 -79 Q23 -80 26 -98Z','#FFF2E5')
    + line('M34 -88 Q46 -84 46 -103','#EDC5BC',5))).join('')
  + line('M-16 -134 L10 -135',shine,5) + star(0,-111,15,gold);

const saber = handle('#8DBD62')
  + cut('M-15 -28 Q-4 -72 -8 -109 Q-13 -140 -33 -153 Q35 -146 16 -28Z','#FFDA61',4.5)
  + fill('M-18 -145 Q22 -129 15 -45 L5 -40 Q17 -117 -18 -145Z','#F5A337')
  + line('M-7 -129 Q4 -113 0 -83',shine,5) + sparkle(5,-73)
  + cut('M-31 -38 Q-8 -26 17 -36 Q43 -48 40 -8 Q39 21 6 34 L2 24 Q40 7 24 -21 Q-18 -11 -33 -27Z','#A0D279')
  + dot(-1,-28,11,'#FFF39B',3) + line('M-1 -36 V-20 M-9 -28 H7','#F2B336',2.5);

const trident = stick('#9483DB')
  + cut('M-7 -117 L-15 -116 L0 -158 L15 -116 L7 -117 L7 -85 Q31 -90 30 -111 L20 -109 L35 -144 L48 -108 L41 -110 Q42 -75 8 -69 L0 -58 L-8 -69 Q-42 -75 -41 -110 L-48 -108 L-35 -144 L-20 -109 L-30 -111 Q-31 -90 -7 -85Z','#AAA1FD',4)
  + fill('M0 -148 L10 -120 H0Z M35 -135 L42 -113 L35 -116Z M-35 -135 L-25 -113 L-35 -116Z','#6758AE')
  + line('M-2 -113 V-90 M-36 -103 Q-34 -89 -22 -83',shine,3)
  + dot(0,-78,13,gold,3) + dot(0,-78,7,'#6551AF') + dot(-2,-81,3,shine);

const lollipop = stick('#ED7092')
  + cut('M0 -62 Q-40 -83 -31 -49 Q-29 -39 -1 -56 Q29 -39 31 -49 Q40 -83 0 -62Z','#7CDBD1')
  + dot(0,-59,8,gold,3)
  + dot(0,-108,47,'#FF8092',5)
  + line('M1 -105 C-14 -111 4 -131 15 -114 C34 -84 -22 -74 -29 -103 C-39 -149 32 -161 41 -111','#FFF1CA',11)
  + line('M-33 -128 Q-21 -147 0 -147',shine,5)
  + sparkle(26,-91) + dot(14,-81,3,shine);

interface Parts {
  body?: string; paw?: string; wave?: string;
  hat?: string; glasses?: string; leftFoot?: string; rightFoot?: string;
  weapon?: string;
}

export const pieces: Record<ItemId, Parts> = {
  hoodie, shirt, knit, varsity, puffer,
  beanie: { hat: beanie }, cap: { hat: cap }, bucket: { hat: bucket }, beret: { hat: beret }, crown: { hat: crown },
  court: shoes(court), dash: shoes(dash), summit: shoes(summit), orbit: shoes(orbit), comet: shoes(comet),
  round: { glasses: round }, sun: { glasses: sun }, hearts: { glasses: hearts }, pilot: { glasses: pilot }, visor: { glasses: visor },
  sugar: { weapon: sugar }, rapier: { weapon: rapier }, axe: { weapon: axe }, mallet: { weapon: mallet },
  saber: { weapon: saber }, trident: { weapon: trident }, lollipop: { weapon: lollipop },
};

export function dressLayers(outfit: Outfit): Parts {
  return {
    ...(outfit.tops && pieces[outfit.tops]),
    ...(outfit.shoes && pieces[outfit.shoes]),
    ...(outfit.hats && pieces[outfit.hats]),
    ...(outfit.glasses && pieces[outfit.glasses]),
    ...(outfit.weapons && pieces[outfit.weapons]),
  };
}

export function thumbnail(id: ItemId) {
  const p = pieces[id];
  const [box, drawing] = p.weapon ? ['-114 -155 228 195', group('rotate(42 0 -58)', p.weapon)]
    : p.hat ? ['85 23 220 117', p.hat]
    : p.glasses ? ['99 91 197 114', p.glasses]
    : p.leftFoot ? ['103 307 108 76', group('rotate(-8 159 346)', p.leftFoot)]
    : ['83 189 235 153', p.paw! + group('rotate(36 240 245)',p.wave!) + p.body!];
  return `<svg viewBox="${box}">${drawing}</svg>`;
}
