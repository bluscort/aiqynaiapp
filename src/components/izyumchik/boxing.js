// Accessories share the rabbit's hand and ear pivots. Reflect the robot as a
// whole on the right so both front gloves point towards the middle of the ring.
const art = require('./artwork');
const metal = (paths) => paths.replaceAll('#FFF9EB', '#CCE2F0').replaceAll('#EDDBC2', '#86A2C3')
  .replaceAll('#DAA477', '#7194BC').replaceAll('#DCC4A3', '#7687A9').replaceAll('#785D48', '#435670');
function glove(robot, back) {
  const red = robot ? '#687AF2' : '#EE5D45';
  const dark = robot ? '#39428F' : '#AE3134';
  const position = back ? 'translate(110 280) rotate(-130) scale(.84)' : 'translate(307 212) rotate(-30)';
  return `<g transform="${position}" stroke="#342736" stroke-width="5" stroke-linejoin="round">
    <rect x="-35" y="-17" width="25" height="38" rx="7" fill="${dark}"/>
    <path fill="${red}" d="M-14 22 Q-29 12 -24 -11 Q-22 -34 6 -31 Q36 -29 35 -3 Q35 14 19 17 Q16 34 -14 22Z"/>
    <path fill="${dark}" stroke="none" d="M-21 5 Q-3 20 32 0 Q29 16 18 14 Q10 28 -10 21Z"/>
    <path d="M18 16 Q-2 19 6 4" fill="none" stroke-linecap="round"/>
    <path stroke="#FFF9E8" stroke-width="6" stroke-linecap="round" d="M-11 -14 Q-7 -21 4 -20"/>
  </g>`;
}
const robot = {
  leftFoot: metal(art.leftFoot), rightFoot: metal(art.rightFoot),
  paw: metal(art.paw) + glove(true, true), wave: metal(art.wave) + glove(true, false),
  tallEar: metal(art.tallEar) + '<path d="M208 77 L238 89 M213 66 L245 79" stroke="#344261" stroke-width="4"/>',
  floppyEar: metal(art.floppyEar) + '<path d="M72 138 L119 148 M72 147 L117 157" stroke="#344261" stroke-width="4"/>',
  body: metal(art.body) + `<rect x="165" y="248" width="73" height="60" rx="17" fill="#344462" stroke="#242738" stroke-width="5"/>
    <path d="M202 252 L181 281 H199 L192 304 L220 271 H203 L214 252 Z" fill="#FFDA60"/>`,
  head: `<g stroke="#27253B" stroke-width="5" stroke-linejoin="round">
    <path d="M185 104 L167 65" stroke-width="8"/><circle cx="167" cy="62" r="11" fill="#FF754B"/>
    <rect x="100" y="147" width="40" height="56" rx="15" fill="#657AA2"/>
    <rect x="114" y="98" width="166" height="137" rx="49" fill="#BDD7ED"/>
    <path d="M119 186 Q129 224 174 224 H227 Q266 222 277 184" stroke="none" fill="#869DC2"/>
    <path d="M138 124 Q150 107 174 108 H200" fill="none" stroke="#EFFCFF" stroke-width="8" stroke-linecap="round"/>
    <rect x="139" y="129" width="135" height="64" rx="28" fill="#1D2A46"/>
    <path d="M190 189 Q212 173 235 189 Q228 207 212 205 Q198 205 190 189Z" fill="#7B93BF"/>
    <path d="M191 212 Q213 223 234 211" fill="none" stroke-linecap="round"/>
    <path d="M146 196 L158 208 M158 196 L146 208" stroke-width="4"/>
  </g>`,
  eyes: '<path d="M181 151 V170 M235 151 V170" stroke="#79F8FF" stroke-width="14" stroke-linecap="round"/>',
  shutEyes: '<path d="M171 153 L190 162 L171 170 M245 153 L226 162 L245 170" stroke="#FFCE76" stroke-width="7" fill="none"/>',
};
const boxer = { ...art, paw: art.paw + glove(false, true), wave: art.wave + glove(false, false) };
module.exports = { boxer, robot };
