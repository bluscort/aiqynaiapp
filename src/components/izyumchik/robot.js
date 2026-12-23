const art = require('./artwork');
const metal = (paths) => paths.replaceAll('#FFF9EB', '#DEDEDF').replaceAll('#EDDBC2', '#99999C')
  .replaceAll('#DAA477', '#ADADB0').replaceAll('#DCC4A3', '#77777B').replaceAll('#785D48', '#525254');
const robot = {
  leftFoot: metal(art.leftFoot), rightFoot: metal(art.rightFoot),
  paw: metal(art.paw), wave: metal(art.wave),
  tallEar: metal(art.tallEar) + '<path d="M208 77 L238 89 M213 66 L245 79" stroke="#464645" stroke-width="4"/>',
  floppyEar: metal(art.floppyEar) + '<path d="M72 138 L119 148 M72 147 L117 157" stroke="#464645" stroke-width="4"/>',
  body: metal(art.body) + `<rect x="165" y="248" width="73" height="60" rx="17" fill="#525254" stroke="#282827" stroke-width="5"/>
    <path d="M202 252 L181 281 H199 L192 304 L220 271 H203 L214 252 Z" fill="#FFF9ED"/>`,
  head: `<g stroke="#262626" stroke-width="5" stroke-linejoin="round">
    <path d="M185 104 L167 65" stroke-width="8"/><circle cx="167" cy="62" r="11" fill="#FDF7EC"/>
    <rect x="100" y="147" width="40" height="56" rx="15" fill="#898989"/>
    <rect x="114" y="98" width="166" height="137" rx="49" fill="#D5D5D6"/>
    <path d="M119 186 Q129 224 174 224 H227 Q266 222 277 184" stroke="none" fill="#99999B"/>
    <path d="M138 124 Q150 107 174 108 H200" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
    <rect x="139" y="129" width="135" height="64" rx="28" fill="#242425"/>
    <path d="M190 189 Q212 173 235 189 Q228 207 212 205 Q198 205 190 189Z" fill="#77777A"/>
    <path d="M191 212 Q213 223 234 211" fill="none" stroke-linecap="round"/>
    <path d="M146 196 L158 208 M158 196 L146 208" stroke-width="4"/>
  </g>`,
  eyes: '<path d="M181 151 V170 M235 151 V170" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>',
  shutEyes: '<path d="M171 153 L190 162 L171 170 M245 153 L226 162 L245 170" stroke="#FFF8ED" stroke-width="7" fill="none"/>',
};
module.exports = { robot };
