'use strict';
/* Imágenes literarias, adornos y frases. Todo dibujado en SVG, sin archivos externos. */

Object.assign(ICON,{
  speaker:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mic:'<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  comment:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  chart:'<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  network:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><line x1="12" y1="8" x2="6" y2="16"/><line x1="12" y1="8" x2="18" y2="16"/><line x1="8" y1="19" x2="16" y2="19"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  pause:'<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  play:'<polygon points="5 3 19 12 5 21 5 3"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="1"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  quill:'<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  cols:'<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="11" rx="1"/><rect x="17" y="3" width="4" height="14" rx="1"/>',
  list:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r=".6"/><circle cx="3.5" cy="12" r=".6"/><circle cx="3.5" cy="18" r=".6"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  home:'<path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
  keys:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
});

const ART={
/* Pluma con tintero */
quillInk:`<svg class="art" viewBox="0 0 200 170" role="img" aria-label="Una pluma y un tintero">
<ellipse cx="100" cy="158" rx="78" ry="6" class="f-s"/>
<path class="s-i f-g" d="M110 112C112 70 140 34 184 14c-2 46-28 84-68 100z"/>
<path class="s-i" d="M112 112C128 82 150 52 184 14M128 98l-14-2M136 86l-16-4M144 74l-14-6M152 62l-12-6M160 50l-12-5"/>
<path class="s-i f-a" d="M70 118h60l8 8v22q0 10-10 10H72q-10 0-10-10v-22z"/>
<rect class="s-i f-i" x="84" y="104" width="32" height="16" rx="4"/>
<path class="s-w" d="M72 132v14"/>
<circle cx="42" cy="48" r="2.6" class="f-g"/><circle cx="26" cy="78" r="1.8" class="f-g"/>
<path class="f-g" d="M58 30l2.4 6.2 6.2 2.4-6.2 2.4L58 47l-2.4-6-6.2-2.4 6.2-2.4z"/>
</svg>`,
/* Pila de libros */
bookStack:`<svg class="art" viewBox="0 0 200 170" role="img" aria-label="Una pila de libros">
<ellipse cx="100" cy="156" rx="84" ry="6" class="f-s"/>
<g transform="rotate(-1.5 100 138)"><rect class="s-i f-a" x="26" y="118" width="148" height="34" rx="4"/><rect class="f-p" x="34" y="125" width="132" height="20" rx="2"/><path class="s-g" d="M44 133h112M44 138h90"/></g>
<g transform="rotate(2 100 108)"><rect class="s-i f-g" x="42" y="88" width="120" height="30" rx="4"/><rect class="f-p" x="50" y="95" width="104" height="16" rx="2"/><path class="s-i" d="M60 103h76"/></g>
<g transform="rotate(-2 100 78)"><rect class="s-i f-i" x="34" y="60" width="132" height="28" rx="4"/><rect class="f-g" x="52" y="60" width="4" height="28"/><rect class="f-g" x="146" y="60" width="4" height="28"/></g>
<path class="s-i f-g" d="M100 58c2-18 14-34 36-42-1 22-12 36-32 44z"/>
<path class="s-i" d="M100 58c8-14 20-28 36-42"/>
<path class="f-g" d="M30 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><circle cx="168" cy="46" r="2.4" class="f-g"/>
</svg>`,
/* Libro abierto con letras que se elevan */
openBook:`<svg class="art" viewBox="0 0 220 160" role="img" aria-label="Un libro abierto">
<ellipse cx="110" cy="148" rx="90" ry="6" class="f-s"/>
<path class="s-i f-a" d="M110 128C84 116 44 116 12 126V46c32-10 72-10 98 2 26-12 66-12 98-2v80c-32-10-72-10-98 2z"/>
<path class="s-i f-p" d="M110 120C86 108 48 108 22 116V44c28-8 64-8 88 4z"/>
<path class="s-i f-p" d="M110 120c24-12 62-12 88-4V44c-28-8-64-8-88 4z"/>
<path class="s-m" d="M36 62c18-4 38-4 56 2M36 76c18-4 38-4 56 2M36 90c18-4 38-4 56 2M36 104c14-3 28-3 42 0M128 64c18-6 38-6 56-2M128 78c18-6 38-6 56-2M128 92c18-6 38-6 56-2"/>
<path class="f-a" d="M150 46h12v36l-6-5-6 5z" opacity=".9"/>
<text x="84" y="30" class="lt" font-size="22" transform="rotate(-12 84 30)">a</text>
<text x="118" y="22" class="lt" font-size="26" transform="rotate(8 118 22)">¿</text>
<text x="148" y="34" class="lt" font-size="18" transform="rotate(14 148 34)">—</text>
<text x="52" y="38" class="lt" font-size="16" transform="rotate(-18 52 38)">«</text>
<path class="f-g" d="M184 22l1.8 4.6 4.6 1.8-4.6 1.8-1.8 4.6-1.8-4.6-4.6-1.8 4.6-1.8z"/>
</svg>`,
/* Pergamino con una ruta: escaleta */
scroll:`<svg class="art" viewBox="0 0 200 160" role="img" aria-label="Un pergamino con una ruta marcada">
<ellipse cx="100" cy="150" rx="78" ry="6" class="f-s"/>
<rect class="s-i f-p" x="40" y="26" width="120" height="104" rx="5"/>
<rect class="s-i f-g" x="30" y="16" width="140" height="20" rx="10"/>
<rect class="s-i f-g" x="30" y="122" width="140" height="20" rx="10"/>
<path class="s-g" d="M60 60h46M60 72h30" />
<path class="s-i" stroke-dasharray="2 7" d="M66 108c24-6 24-26 48-20s18 18 32-4"/>
<circle class="s-i f-a" cx="66" cy="108" r="6"/><circle class="s-i f-g" cx="114" cy="88" r="5"/>
<path class="s-i f-a" d="M146 82c0-8-12-8-12 0 0 6 6 10 6 10s6-4 6-10z"/>
</svg>`,
/* Lámpara y taza: modo concentración, ajustes… */
lamp:`<svg class="art" viewBox="0 0 160 160" role="img" aria-label="Una lámpara de escritorio">
<ellipse cx="80" cy="150" rx="56" ry="5" class="f-s"/>
<path class="s-i f-g" d="M44 70h56l-12-34H56z"/>
<path class="s-i" d="M72 70l-6 40 28 22M94 132v14M60 146h50"/>
<path class="f-g" opacity=".25" d="M44 74h56l24 70H20z"/>
<circle cx="66" cy="110" r="4" class="f-a"/>
</svg>`,
/* Ilustración principal del inicio */
hero:`<svg class="art hero-art" viewBox="0 0 520 380" role="img" aria-label="Escritorio de escritor con libros, tintero, pluma y una vela, ante una ventana con luna">
<path class="s-i f-t" d="M330 270V120a80 80 0 0 1 160 0v150z"/>
<path class="s-i" d="M410 40v230M330 158h160"/>
<path class="f-g" d="M452 72a22 22 0 1 0 14 38 17 17 0 0 1-14-38z"/>
<path class="f-g" d="M360 70l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6zM380 126l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2zM440 140l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/>
<g>
<rect class="s-i f-p" x="28" y="102" width="250" height="8" rx="2"/>
<rect class="s-i f-a" x="40" y="48" width="20" height="54" rx="2"/><rect class="s-i f-g" x="62" y="58" width="16" height="44" rx="2"/>
<rect class="s-i f-i" x="80" y="42" width="22" height="60" rx="2"/><rect class="s-i f-t" x="104" y="56" width="18" height="46" rx="2"/>
<g transform="rotate(12 138 102)"><rect class="s-i f-a" x="128" y="52" width="20" height="50" rx="2"/></g>
<rect class="s-i f-g" x="172" y="50" width="22" height="52" rx="2"/><rect class="s-i f-i" x="196" y="60" width="18" height="42" rx="2"/>
<rect class="s-i f-t" x="216" y="46" width="22" height="56" rx="2"/><rect class="s-i f-a" x="240" y="62" width="16" height="40" rx="2"/>
<path class="s-g" d="M44 62h12M44 90h12M84 52h14M84 92h14M176 60h14M220 56h14"/>
</g>
<path class="s-i f-p" d="M28 178h250v8H28z"/>
<g><rect class="s-i f-g" x="40" y="132" width="22" height="46" rx="2"/><rect class="s-i f-a" x="64" y="140" width="18" height="38" rx="2"/><rect class="s-i f-i" x="84" y="128" width="24" height="50" rx="2"/>
<g transform="rotate(-12 124 178)"><rect class="s-i f-a" x="112" y="138" width="20" height="40" rx="2"/></g></g>
<rect class="f-d" x="0" y="290" width="520" height="90"/>
<path class="s-i" d="M0 290h520"/>
<path class="s-d" d="M0 318h520M0 346h520" opacity=".5"/>
<g><rect class="s-i f-a" x="60" y="262" width="150" height="28" rx="4"/><rect class="f-p" x="70" y="269" width="132" height="14" rx="2"/>
<rect class="s-i f-g" x="72" y="236" width="128" height="26" rx="4"/><rect class="f-p" x="82" y="242" width="108" height="14" rx="2"/>
<rect class="s-i f-i" x="66" y="212" width="136" height="24" rx="4"/><rect class="f-g" x="80" y="212" width="4" height="24"/><rect class="f-g" x="150" y="212" width="4" height="24"/></g>
<rect class="s-i f-t" x="176" y="170" width="22" height="42" rx="3"/>
<path class="f-g" d="M187 140c-7 8-7 14-4 18 2 2 8 2 8 0 3-4 2-10-4-18z"/>
<path class="s-i" d="M187 158v12"/>
<path class="s-i f-p" d="M232 290c34-14 76-14 100 0 24-14 66-14 100 0v-22c-34-14-76-14-100 0-24-14-66-14-100 0z" transform="translate(-6 0)"/>
<path class="s-m" d="M244 276c22-7 46-7 68 0M244 286c22-7 46-7 68 0M356 276c22-7 46-7 68 0" transform="translate(-6 -8)"/>
<path class="s-i f-a" d="M436 262h52l6 8v16q0 6-6 6h-52q-6 0-6-6v-16z"/>
<rect class="s-i f-i" x="452" y="248" width="20" height="14" rx="3"/>
<path class="s-i f-g" d="M458 250C454 220 466 180 506 150c-2 36-14 72-42 100z"/>
<path class="s-i" d="M460 248c8-34 22-64 46-98"/>
</svg>`,
/* Adornos */
fleuron:`<svg class="orn" viewBox="0 0 160 18" aria-hidden="true"><path class="s-g" d="M2 9h58M100 9h58"/><circle class="f-g" cx="66" cy="9" r="1.6"/><circle class="f-g" cx="94" cy="9" r="1.6"/><path class="f-g" d="M80 9c-4-7-11-7-15-3 4 4 10 4 15 3zM80 9c4-7 11-7 15-3-4 4-10 4-15 3zM80 9c-4 7-11 7-15 3 4-4 10-4 15-3zM80 9c4 7 11 7 15 3-4-4-10-4-15-3z"/><circle class="f-a" cx="80" cy="9" r="2.4"/></svg>`,
rule:`<svg class="orn rule" viewBox="0 0 200 10" aria-hidden="true"><path class="s-g" d="M0 5h82M118 5h82"/><path class="f-g" d="M100 0l5 5-5 5-5-5z"/></svg>`,
logo:`<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="9" class="f-a"/><path d="M23.6 8.4a5.4 5.4 0 0 0-7.6 0L10 14.4V22h7.6l6-6a5.4 5.4 0 0 0 0-7.6zM9 25l8-8M18 17h-6" fill="none" stroke="var(--accent-ink)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

/* Estado vacío con ilustración */
function emptyArt(kind,title,text,...actions){
  return h('div',{class:'empty-art'},
    h('div',{class:'artwrap',html:ART[kind]||''}),
    h('h2',{},title),
    text?h('p',{},text):null,
    actions.length?h('div',{class:'ea-act'},actions):null);
}

/* Frases de autores de dominio público (se citan con su obra) */
const QUOTES=[
  ['La pluma es lengua del alma.','Cervantes, Don Quijote'],
  ['El que lee mucho y anda mucho, ve mucho y sabe mucho.','Cervantes, Don Quijote'],
  ['Donde una puerta se cierra, otra se abre.','Cervantes, Don Quijote'],
  ['Cada uno es hijo de sus obras.','Cervantes, Don Quijote'],
  ['Podrá no haber poetas; pero siempre habrá poesía.','Bécquer, Rimas'],
  ['Caminante, no hay camino, se hace camino al andar.','Machado, Proverbios y cantares'],
  ['Polvo serán, mas polvo enamorado.','Quevedo'],
];
function quoteOfDay(){
  const d=new Date();const n=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);
  return QUOTES[n%QUOTES.length];
}
function quoteBlock(){
  const [t,a]=quoteOfDay();
  return h('blockquote',{class:'qd'},h('p',{},'«'+t+'»'),h('footer',{},'— '+a));
}

/* Portada de proyecto, con color propio según el título */
function coverEl(p,words,opts={}){
  const hh=hue(p.name);
  const d=h('div',{class:'cover'+(opts.small?' sm':''),style:`--ch:${hh}`},
    h('div',{class:'cv-frame'},
      h('span',{class:'cv-orn',html:ART.rule}),
      h('b',{class:'cv-t'},p.name),
      h('span',{class:'cv-orn',html:ART.rule}),
      p.author?h('small',{class:'cv-a'},p.author):null));
  return d;
}
