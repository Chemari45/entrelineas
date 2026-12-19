'use strict';
/* Maquetación de libro al estilo de Vellum: estilos, capítulos, páginas preliminares y finales,
   vista previa paginada y exportación (Word, EPUB, PDF) con esos estilos. */

const TRIMS={
  bolsillo:{name:'Bolsillo · 11 × 18 cm',w:110,h:180,mt:15,mb:17,mx:13},
  estandar:{name:'Novela · 13 × 20 cm',w:130,h:200,mt:17,mb:19,mx:16},
  a5:{name:'A5 · 14,8 × 21 cm',w:148,h:210,mt:19,mb:21,mx:18},
  grande:{name:'Grande · 15 × 23 cm',w:150,h:230,mt:20,mb:23,mx:19},
  kdp5x8:{name:'KDP · 5 × 8 in (12,7 × 20,3 cm)',w:127,h:203.2,mt:17,mb:19,mx:15},
  kdp55x85:{name:'KDP · 5,5 × 8,5 in (14 × 21,6 cm)',w:139.7,h:215.9,mt:18,mb:20,mx:16},
  kdp6x9:{name:'KDP · 6 × 9 in (15,2 × 22,9 cm)',w:152.4,h:228.6,mt:19,mb:21,mx:17}
};

/* Márgenes interiores mínimos de Amazon KDP según el número de páginas (Ayuda de KDP, «Establecer tamaño de página, sangrado y márgenes»).
   Exterior, superior e inferior: mínimo 6,4 mm sin sangrado. */
const KDP_BANDS=[[150,9.6,'24–150'],[300,12.7,'151–300'],[500,15.9,'301–500'],[700,19.1,'501–700'],[828,22.3,'701–828']];
const kdpBand=pages=>KDP_BANDS.find(b=>pages<=b[0])||KDP_BANDS[KDP_BANDS.length-1];
const kdpGutter=pages=>kdpBand(pages)[1];

/* ---------- imágenes (data: URL → bytes y medidas) ---------- */
function dataImg(url){
  const m=/^data:image\/(jpeg|png|gif|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(url||'');
  if(!m)return null;
  const bin=atob(m[2]),b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);
  const type=m[1];let w=0,hh=0;
  try{
    if(type==='png'){w=((b[16]<<24)|(b[17]<<16)|(b[18]<<8)|b[19])>>>0;hh=((b[20]<<24)|(b[21]<<16)|(b[22]<<8)|b[23])>>>0}
    else if(type==='jpeg'){let i=2;while(i<b.length-9){if(b[i]!==255){i++;continue}const mk=b[i+1];
      if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC){hh=(b[i+5]<<8)|b[i+6];w=(b[i+7]<<8)|b[i+8];break}
      if(mk===0xFF){i++;continue}i+=2+((b[i+2]<<8)|b[i+3])}}
    else if(type==='gif'){w=b[6]|(b[7]<<8);hh=b[8]|(b[9]<<8)}
  }catch(e){}
  return {bytes:b,type,ext:type==='jpeg'?'jpg':type,mime:'image/'+type,w:w||4,h:hh||3};
}

/* ---------- adornos ---------- */
const ORN={
  flor:{name:'Florón',txt:'❦',html:'<svg class="orn" viewBox="0 0 120 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 8h42M76 8h42" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="49" cy="8" r="1.4" fill="currentColor"/><circle cx="71" cy="8" r="1.4" fill="currentColor"/><path fill="currentColor" d="M60 8c-3-5-8-5-11-2 3 3 7 3 11 2zM60 8c3-5 8-5 11-2-3 3-7 3-11 2zM60 8c-3 5-8 5-11 2 3-3 7-3 11-2zM60 8c3 5 8 5 11 2-3-3-7-3-11-2z"/></svg>'},
  rombo:{name:'Rombo',txt:'—  ◆  —',html:'<svg class="orn" viewBox="0 0 120 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M2 8h48M70 8h48" fill="none" stroke="currentColor" stroke-width="1"/><path fill="currentColor" d="M60 3l5 5-5 5-5-5z"/></svg>'},
  estrellas:{name:'Asteriscos',txt:'*  *  *',html:'<span class="orn-t">*&#160;&#160;*&#160;&#160;*</span>'},
  puntos:{name:'Puntos',txt:'•  •  •',html:'<span class="orn-t">•&#160;&#160;•&#160;&#160;•</span>'},
  linea:{name:'Línea',txt:'———',html:'<span class="ln"></span>'},
  ninguno:{name:'Ninguno',txt:'',html:''}
};
const ornHtml=id=>(ORN[id]||ORN.estrellas).html;

/* ---------- estilos de libro ---------- */
const SERIF='Georgia,"Times New Roman",serif',PALA='"Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif',SANS='system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif';
const BSTYLES={
  clasico:{name:'Clásico',desc:'Serif tradicional. Capítulo centrado con florón.',body:SERIF,head:SERIF,size:11,lh:1.5,align:'center',upper:false,italicHead:false,label:'capitulo',num:'arabigo',orn:'flor',scene:'flor',dropcap:false,indent:true,justify:true,docx:{body:'Georgia',head:'Georgia'}},
  elegante:{name:'Elegante',desc:'Palatino, títulos en versalitas y letra capitular.',body:PALA,head:PALA,size:11,lh:1.5,align:'center',upper:true,italicHead:false,label:'numero',num:'romano',orn:'rombo',scene:'rombo',dropcap:true,indent:true,justify:true,docx:{body:'Palatino Linotype',head:'Palatino Linotype'}},
  moderno:{name:'Moderno',desc:'Titulares en sans, párrafos separados, mucho aire.',body:SERIF,head:SANS,size:11,lh:1.55,align:'left',upper:false,italicHead:false,label:'numero',num:'arabigo',orn:'linea',scene:'linea',dropcap:false,indent:false,justify:false,docx:{body:'Georgia',head:'Calibri'}},
  romantico:{name:'Romántico',desc:'Títulos en cursiva, adornos y letra capitular.',body:SERIF,head:SERIF,size:11.5,lh:1.55,align:'center',upper:false,italicHead:true,label:'capitulo',num:'letras',orn:'flor',scene:'puntos',dropcap:true,indent:true,justify:true,docx:{body:'Georgia',head:'Georgia'}},
  sobrio:{name:'Sobrio',desc:'Sin adornos: solo número y título.',body:SERIF,head:SERIF,size:11,lh:1.5,align:'center',upper:false,italicHead:false,label:'numero',num:'arabigo',orn:'ninguno',scene:'estrellas',dropcap:false,indent:true,justify:true,docx:{body:'Times New Roman',head:'Times New Roman'}}
};
const BDEF={style:'clasico',trim:'estandar',
  front:{title:true,subtitle:'',copyright:true,copyrightText:'',dedication:'',epigraph:'',epigraphBy:'',toc:false},
  back:{ack:'',about:'',aboutTitle:'Sobre el autor'}};

function bookCfg(){
  const b=(S.p&&S.p.book)||{};
  const st=BSTYLES[b.style]||BSTYLES.clasico;
  const g=k=>b[k]!=null?b[k]:st[k];
  return {style:BSTYLES[b.style]?b.style:'clasico',st,trim:TRIMS[b.trim]||TRIMS.estandar,trimId:TRIMS[b.trim]?b.trim:'estandar',
    label:g('label'),num:g('num'),orn:g('orn'),scene:g('scene'),dropcap:g('dropcap'),indent:g('indent'),justify:g('justify'),
    front:{...BDEF.front,...(b.front||{})},back:{...BDEF.back,...(b.back||{})},
    cover:b.cover||'',pdfCover:!!b.pdfCover,kdp:!!b.kdp,kdpPages:parseInt(b.kdpPages)||0,gutter:12.7,meta:{publisher:'',isbn:'',desc:'',...(b.meta||{})}};
}
function setBook(patch){S.p.book={...(S.p.book||{}),...patch};touchProject()}
function setBookGroup(group,patch){const cur=(S.p.book&&S.p.book[group])||{};setBook({[group]:{...cur,...patch}})}

/* ---------- numeración de capítulos ---------- */
const ROM=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
const romano=n=>{let s='';for(const [v,r] of ROM)while(n>=v){s+=r;n-=v}return s};
const UN=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiuno','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve'];
const DE=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
const cap1=s=>s.charAt(0).toUpperCase()+s.slice(1);
function letras(n){
  if(n<30)return cap1(UN[n]);
  if(n<100){const d=Math.floor(n/10),u=n%10;return cap1(DE[d]+(u?' y '+UN[u]:''))}
  return String(n);
}
function fmtNum(kind,n){return kind==='romano'?romano(n):kind==='letras'?letras(n):String(n)}
const isGeneric=t=>{t=(t||'').trim();return !t||/^cap[ií]tulo\s+(\d+|[ivxlc]+)$/i.test(t)||/^\d+$/.test(t)};
function chapLabel(cfg,n){
  if(n<0||cfg.label==='ninguna')return '';
  const num=fmtNum(cfg.num,n+1);
  return cfg.label==='numero'?num:'Capítulo '+num;
}

/* ---------- HTML de cada parte del libro ---------- */
function runsHtml2(runs){
  return runs.map(r=>{
    if(r.br)return'<br/>';
    let t=X(r.t);if(r.u)t=`<u>${t}</u>`;if(r.i)t=`<i>${t}</i>`;if(r.b)t=`<b>${t}</b>`;return t;
  }).join('');
}
function chapHead(cfg,b){
  const lab=chapLabel(cfg,b.n);
  const title=(lab&&isGeneric(b.text))?'':(b.text||'');
  return `<header class="ch-head${cfg.label==='numero'&&lab?' ch-num':''}">${lab?`<div class="ch-label">${X(lab)}</div>`:''}${title?`<h1 class="ch-title">${X(title)}</h1>`:''}${cfg.orn!=='ninguno'?`<div class="ch-orn">${ornHtml(cfg.orn)}</div>`:''}</header>`;
}
function blocksHtml(blocks,cfg){
  let out='',first=true,dcOk=true;
  for(const b of blocks){
    if(b.s==='h2'){out+=`<h2>${X(b.text)}</h2>`;first=true;dcOk=false}
    else if(b.s==='h3'){out+=`<h3>${X(b.text)}</h3>`;first=true;dcOk=false}
    else if(b.s==='sep'){out+=`<div class="sb">${ornHtml(cfg.scene)}</div>`;first=true;dcOk=false}
    else if(b.s==='q'){out+=`<blockquote>${runsHtml2(b.runs)}</blockquote>`}
    else if(b.s==='img'){out+=`<figure class="im"><img src="${X(b.src)}" alt="${X(b.alt||'')}"/></figure>`;first=true;dcOk=false}
    else{
      const txt=b.runs.map(r=>r.t||'').join('').trim();
      const dc=cfg.dropcap&&dcOk&&/^\p{L}/u.test(txt);
      out+=`<p${first?` class="first${dc?' dc':''}"`:''}>${runsHtml2(b.runs)}</p>`;
      first=false;dcOk=false;
    }
  }
  return out;
}
const textLines=t=>(t||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
function defaultCopyright(P){
  const y=new Date().getFullYear();
  const m=(P.book&&P.book.meta)||{};
  return '© '+y+(P.author?' '+P.author:'')+'\nTodos los derechos reservados.\nPrimera edición: '+new Date().toLocaleDateString('es-ES',{month:'long',year:'numeric'})+(m.publisher?'\n'+m.publisher:'')+(m.isbn?'\nISBN: '+m.isbn:'');
}

/* Divide el libro en partes (portada, derechos, capítulos…). Cada parte es un archivo en el EPUB. */
function bookParts(P,flat,cfg,o){
  const parts=[];
  const F=cfg.front,B=cfg.back;
  if(o.front&&cfg.cover&&!o.noCover)parts.push({id:'cubierta',kind:'cover',title:'Cubierta',nav:false,html:`<div class="cvr"><img src="${cfg.cover}" alt="Cubierta de ${X(P.name)}"/></div>`});
  if(o.front){
    if(F.title)parts.push({id:'portada',kind:'front',title:'Portada',nav:false,html:`<div class="tp"><h1 class="tp-t">${X(P.name)}</h1>${F.subtitle?`<p class="tp-s">${X(F.subtitle)}</p>`:''}<div class="tp-o">${ornHtml(cfg.orn==='ninguno'?'estrellas':cfg.orn)}</div>${P.author?`<p class="tp-a">${X(P.author)}</p>`:''}</div>`});
    if(F.copyright)parts.push({id:'derechos',kind:'front',title:'Derechos',nav:false,html:`<div class="cp">${textLines(F.copyrightText||defaultCopyright(P)).map(l=>`<p>${X(l)}</p>`).join('')}</div>`});
    if(F.dedication.trim())parts.push({id:'dedicatoria',kind:'front',title:'Dedicatoria',nav:false,html:`<div class="dd">${textLines(F.dedication).map(l=>`<p>${X(l)}</p>`).join('')}</div>`});
    if(F.epigraph.trim())parts.push({id:'epigrafe',kind:'front',title:'Epígrafe',nav:false,html:`<div class="ep">${textLines(F.epigraph).map(l=>`<p>${X(l)}</p>`).join('')}${F.epigraphBy.trim()?`<p class="ep-by">— ${X(F.epigraphBy.trim())}</p>`:''}</div>`});
    if(F.toc){
      const items=flat.filter(b=>b.s==='h1').map(b=>{const lab=chapLabel(cfg,b.n);return (lab&&isGeneric(b.text))?lab:(lab&&cfg.label==='capitulo'?lab+'. '+b.text:(b.text||lab))});
      if(items.length)parts.push({id:'indice',kind:'front',title:'Índice',nav:true,html:`<h2 class="toc-t">Índice</h2><ol class="toc">${items.map(t=>`<li>${X(t)}</li>`).join('')}</ol>`});
    }
  }
  let cur=null,n=0;
  const start=(b)=>{
    const lab=b?chapLabel(cfg,b.n):'';
    const title=b?((lab&&isGeneric(b.text))?lab:(b.text||lab||P.name)):P.name;
    cur={id:'cap'+(++n),kind:'chapter',title,nav:true,head:b?chapHead(cfg,b):'',blocks:[]};
    parts.push(cur);
  };
  for(const b of flat){
    if(b.s==='h1')start(b);
    else{if(!cur)start(null);cur.blocks.push(b)}
  }
  for(const p of parts)if(p.kind==='chapter'){p.html=`${p.head}${blocksHtml(p.blocks,cfg)}`}
  if(o.back){
    if(B.ack.trim())parts.push({id:'agradecimientos',kind:'back',title:'Agradecimientos',nav:true,html:`<header class="ch-head"><h1 class="ch-title">Agradecimientos</h1><div class="ch-orn">${cfg.orn==='ninguno'?'':ornHtml(cfg.orn)}</div></header>${textLines(B.ack).map((l,i)=>`<p class="${i?'':'first'}">${X(l)}</p>`).join('')}`});
    if(B.about.trim())parts.push({id:'autor',kind:'back',title:B.aboutTitle||'Sobre el autor',nav:true,html:`<header class="ch-head"><h1 class="ch-title">${X(B.aboutTitle||'Sobre el autor')}</h1><div class="ch-orn">${cfg.orn==='ninguno'?'':ornHtml(cfg.orn)}</div></header>${textLines(B.about).map((l,i)=>`<p class="${i?'':'first'}">${X(l)}</p>`).join('')}`});
  }
  return parts;
}

/* ---------- imágenes, portada y página impresa ---------- */
function imgCss(cfg,target){
  const T=cfg.trim,maxH=target==='epub'?'92vh':Math.round((T.h-T.mt-T.mb)*0.8)+'mm';
  return `.im{margin:1.2em 0;text-align:center;break-inside:avoid;page-break-inside:avoid;text-indent:0}
.im img{max-width:100%;max-height:${maxH};height:auto;width:auto}
.cvr{margin:0;padding:0;text-align:center;text-indent:0}
.cvr img{display:block;margin:0 auto;max-width:100%;max-height:${target==='epub'?'96vh':Math.round((T.h-T.mt-T.mb)*0.95)+'mm'}}`;
}
function printPageCss(cfg){
  const T=cfg.trim,g=cfg.gutter||12.7,inner=Math.max(g+1,T.mx);
  /* número de página centrado abajo en todas las páginas; la portada (si la hay) no lleva y la numeración empieza en 1 después de ella */
  let css=`@page{size:${T.w}mm ${T.h}mm;margin:${T.mt}mm ${T.mx}mm ${T.mb}mm}
@page{@bottom-center{content:counter(page);font-family:${cfg.st.body};font-size:9.5pt;color:#444}}
@page blank{@bottom-center{content:none}}
.kind-blank{page:blank}
.book p{orphans:2;widows:2}`;
  if(cfg.kdp){
    /* modo imprenta: páginas enfrentadas con margen interior de KDP y número de página (las páginas en blanco para empezar en impar las añade printBookStyled) */
    css+=`
@page :right{margin:${T.mt}mm ${T.mx}mm ${T.mb}mm ${inner}mm}
@page :left{margin:${T.mt}mm ${inner}mm ${T.mb}mm ${T.mx}mm}
.blk{height:1px}`;
  }else if(cfg.cover){
    css+=`
@page cover{margin:0;@bottom-center{content:none}}
.kind-cover{page:cover;break-after:page;page-break-after:always}
.kind-cover .cvr{width:${T.w}mm;height:${T.h}mm;overflow:hidden}
.kind-cover .cvr img{width:100%;height:100%;max-width:none;max-height:none;object-fit:cover}`;
  }
  return css;
}

/* ---------- hoja de estilos del libro ---------- */
function bookCss(cfg,target){
  const st=cfg.st,pt=target!=='epub';
  const fs=target==='preview'?`font-size:${(st.size*96/72).toFixed(2)}px;`:target==='print'?`font-size:${st.size}pt;`:'';
  const head=st.head,gold='#8a7345';
  const pbreak=target==='print'?'break-before:page;page-break-before:always;':target==='preview'?'break-before:column;':'';
  const ind=cfg.indent?'text-indent:1.45em;margin:0':'text-indent:0;margin:0 0 .75em';
  return `
.book{font-family:${st.body};line-height:${st.lh};${fs}color:#1d1b18;margin:0;${cfg.justify?'text-align:justify;hyphens:auto;-webkit-hyphens:auto':'text-align:left'}}
.part{${pbreak}}
.part:first-child{break-before:auto;page-break-before:auto}
.ch-head{text-align:${st.align};margin:${target==='epub'?'3em 0 2em':'3.2em 0 2.4em'};break-after:avoid;page-break-after:avoid}
.ch-label{font-family:${head};font-size:.78em;letter-spacing:.28em;text-transform:uppercase;color:#6b6558;margin-bottom:.6em}
.ch-num .ch-label{font-size:2.6em;letter-spacing:0;text-transform:none;color:${st.upper?gold:'#1d1b18'};line-height:1;margin-bottom:.2em;${st.italicHead?'font-style:italic;':''}}
.ch-title{font-family:${head};font-weight:${st.head===SANS?'700':'400'};font-size:${st.upper?'1.3em':'1.75em'};line-height:1.2;margin:.15em 0 0;${st.upper?'text-transform:uppercase;letter-spacing:.14em;':''}${st.italicHead?'font-style:italic;':''}text-align:${st.align}}
.ch-orn{margin:1em ${st.align==='center'?'auto':'0'} 0;color:${gold};text-align:${st.align}}
.orn{width:7.5em;height:auto;display:${st.align==='center'?'block':'inline-block'};margin:0 ${st.align==='center'?'auto':'0'}}
.orn-t{letter-spacing:.1em}
.ln{display:block;width:3em;border-top:1px solid currentColor;margin:0 ${st.align==='center'?'auto':'0'}}
.book p{${ind}}
.book p.first,.book .cp p,.book .dd p,.book .ep p,.book .tp p{text-indent:0}
.book p.first.dc::first-letter{float:left;font-family:${head};font-size:3.4em;line-height:.8;padding:.05em .09em 0 0;color:${st.upper?gold:'#1d1b18'}}
.sb{text-align:center;margin:1.3em 0;color:${gold};break-inside:avoid}
.sb .orn{width:5.5em;margin:0 auto}
.sb .ln{margin:0 auto}
.book h2{font-family:${head};font-size:1.25em;text-align:center;margin:1.8em 0 .8em;break-after:avoid;font-weight:600}
.book h3{font-family:${head};font-size:1.05em;text-align:center;margin:1.4em 0 .6em;break-after:avoid;font-weight:600}
.book blockquote{margin:.9em 1.8em;font-style:italic;text-align:left}
.tp{text-align:center;margin-top:${target==='epub'?'28%':'24%'}}
.tp-t{font-family:${head};font-size:2.3em;line-height:1.15;margin:0 0 .35em;font-weight:${st.head===SANS?'700':'400'};text-align:center;${st.upper?'text-transform:uppercase;letter-spacing:.1em;font-size:1.9em;':''}${st.italicHead?'font-style:italic;':''}}
.tp-s{font-style:italic;font-size:1.1em;margin:0 0 1.2em}
.tp-o{color:${gold};margin:1.4em 0}
.tp-a{font-size:.95em;letter-spacing:.2em;text-transform:uppercase;margin-top:1.8em}
.cp{font-size:.8em;line-height:1.55;text-align:center;margin-top:${target==='epub'?'40%':'58%'}}
.cp p{margin:.25em 0}
.dd{text-align:center;font-style:italic;margin-top:${target==='epub'?'30%':'32%'}}
.ep{text-align:right;font-style:italic;margin:${target==='epub'?'25% 0 0 25%':'28% 0 0 22%'}}
.ep p{margin:.4em 0}
.ep-by{font-style:normal;font-size:.9em;letter-spacing:.06em}
.toc-t{font-family:${head};text-align:center;font-size:1.4em;margin:2em 0 1.2em;font-weight:${st.head===SANS?'700':'400'}}
.toc{list-style:none;padding:0;margin:0 8%;line-height:2}
.toc li{text-indent:0}
${imgCss(cfg,target)}
${target==='print'?printPageCss(cfg):''}
`;
}

/* ---------- PDF ---------- */
function bookFlat(opts){
  const o={sceneTitles:false,pageBreak:true,...opts};
  return flatten(compile(null,o),o);
}
/* En modo imprenta cada capítulo empieza en página impar y la página de derechos en par.
   Los navegadores no respetan esos saltos al imprimir, así que se miden las páginas de cada parte y se añaden las páginas en blanco que haga falta. */
const needsRecto=q=>q.kind==='chapter'||q.kind==='back'||['portada','dedicatoria','epigrafe','indice'].includes(q.id);
async function planPages(cfg,flat,o){
  const T=cfg.trim,px=v=>v*3.7795,inner=cfg.kdp?Math.max((cfg.gutter||12.7)+1,T.mx):T.mx;
  const iw=Math.round(px(T.w-inner-T.mx)),ih=Math.round(px(T.h-T.mt-T.mb)),G=60;
  const parts=bookParts(S.p,flat,cfg,{...o,noCover:true});
  const host=h('div',{style:`position:fixed;left:-99999px;top:0;width:${iw}px;height:${ih}px;overflow:hidden;visibility:hidden`});
  const sh=host.attachShadow({mode:'open'});
  sh.innerHTML=`<style>.flow{width:${iw}px;height:${ih}px;column-width:${iw}px;column-gap:${G}px;column-fill:auto}${bookCss(cfg,'preview')}</style><div class="book flow">${parts.map(q=>`<section class="part kind-${q.kind} id-${q.id}">${q.html}</section>`).join('')}</div>`;
  document.body.append(host);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const fl=sh.querySelector('.flow'),l0=fl.getBoundingClientRect().left,step=iw+G;
  const total=Math.max(1,Math.round((fl.scrollWidth+G)/step));
  const starts=[...sh.querySelectorAll('.part')].map(el=>Math.max(0,Math.round((el.getBoundingClientRect().left-l0)/step)));
  host.remove();
  const blanks=new Set();let cur=1;/* número de la página en la que empezaría la siguiente parte (la 1 es impar) */
  parts.forEach((q,i)=>{
    const len=Math.max(1,(i+1<parts.length?starts[i+1]:total)-starts[i]);
    if(cfg.kdp){
      if(needsRecto(q)&&cur%2===0){blanks.add(q.id);cur++}
      else if(q.id==='derechos'&&cur%2===1&&i>0){blanks.add(q.id);cur++}
    }
    cur+=len;
  });
  return {pages:cur-1,blanks};
}
const estimatePages=async(cfg,flat,o)=>(await planPages(cfg,flat,o)).pages;
async function printBookStyled(P,flat,cfg,o){
  let blanks=new Set();
  /* la portada solo entra en el PDF si se pide (así la numeración empieza en 1 en la primera página); en KDP nunca: la cubierta va en otro archivo */
  if(cfg.kdp||!cfg.pdfCover){o={...o,noCover:true};cfg={...cfg,cover:cfg.kdp?cfg.cover:''}}
  if(cfg.kdp){
    let plan;
    if(cfg.kdpPages){cfg={...cfg,gutter:kdpGutter(cfg.kdpPages)};plan=await planPages(cfg,flat,o)}
    else{
      cfg={...cfg,gutter:kdpBand(200)[1]};plan=await planPages(cfg,flat,o);
      const g=kdpGutter(plan.pages);
      if(g!==cfg.gutter){cfg={...cfg,gutter:g};plan=await planPages(cfg,flat,o)}
    }
    blanks=plan.blanks;
    const pages=cfg.kdpPages||plan.pages;
    toast('Modo KDP: unas '+pages+' páginas, margen interior de '+String(cfg.gutter).replace('.',',')+' mm. Comprueba el recuento real del PDF.');
  }
  const parts=bookParts(P,flat,cfg,o);
  const sec=q=>(blanks.has(q.id)?'<section class="part kind-blank"><div class="blk">&#160;</div></section>':'')+`<section class="part kind-${q.kind} id-${q.id}">${q.html}</section>`;
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${X(P.name)}</title><style>${bookCss(cfg,'print')}</style></head><body class="book">${parts.map(sec).join('')}</body></html>`;
  const fr=h('iframe',{style:'position:fixed;right:0;bottom:0;width:0;height:0;border:0',srcdoc:html,title:'Impresión'});
  fr.onload=()=>{setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){toast('No se pudo abrir el cuadro de impresión')}setTimeout(()=>fr.remove(),60000)},400)};
  document.body.append(fr);
}

/* ---------- EPUB ---------- */
function buildEpubBook(P,flat,cfg,o){
  const parts=bookParts(P,flat,cfg,o);
  const id='urn:uuid:'+([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
  const xh=(title,inner)=>`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es"><head><meta charset="utf-8"/><title>${X(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body class="book"><section class="part">${inner}</section></body></html>`;
  const files=[],manifest=[],spine=[],nav=[],imgs=[],imgMap=new Map();
  /* las imágenes incrustadas (data:) pasan a ser archivos del libro */
  const ext=html=>html.replace(/src="(data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+\/=]+)"/g,(m,url)=>{
    let r=imgMap.get(url);
    if(!r){
      const d=dataImg(url);if(!d)return 'src=""';
      const k=imgs.length+1;
      r={href:'img/im'+k+'.'+d.ext,id:url===cfg.cover?'cover-img':'im'+k,mime:d.mime,bytes:d.bytes,cover:url===cfg.cover};
      imgMap.set(url,r);imgs.push(r);
    }
    return 'src="'+r.href+'"';
  });
  parts.forEach((p,i)=>{
    const fn=`p${String(i+1).padStart(3,'0')}.xhtml`;
    files.push({name:'OEBPS/'+fn,data:xh(p.title,ext(p.html))});
    manifest.push(`<item id="p${i}" href="${fn}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="p${i}"/>`);
    if(p.nav)nav.push(`<li><a href="${fn}">${X(p.title||'Sin título')}</a></li>`);
  });
  imgs.forEach(r=>{
    files.push({name:'OEBPS/'+r.href,data:r.bytes});
    manifest.push(`<item id="${r.id}" href="${r.href}" media-type="${r.mime}"${r.cover?' properties="cover-image"':''}/>`);
  });
  const modified=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  const M=cfg.meta;
  const extraMeta=(M.publisher?`<dc:publisher>${X(M.publisher)}</dc:publisher>`:'')+(M.desc?`<dc:description>${X(M.desc)}</dc:description>`:'')+(M.isbn?`<dc:identifier>urn:isbn:${X(M.isbn.replace(/[^0-9Xx-]/g,''))}</dc:identifier>`:'')+(imgMap.has(cfg.cover)?'<meta name="cover" content="cover-img"/>':'');
  return Zip.build([
    {name:'mimetype',data:'application/epub+zip'},
    {name:'META-INF/container.xml',data:'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'},
    {name:'OEBPS/content.opf',data:`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bid">${id}</dc:identifier><dc:title>${X(P.name)}</dc:title><dc:language>es</dc:language>${P.author?`<dc:creator>${X(P.author)}</dc:creator>`:''}${extraMeta}<meta property="dcterms:modified">${modified}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${manifest.join('')}</manifest><spine>${spine.join('')}</spine></package>`},
    {name:'OEBPS/nav.xhtml',data:`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es"><head><meta charset="utf-8"/><title>Índice</title></head><body><nav epub:type="toc"><h1>Índice</h1><ol>${nav.join('')}</ol></nav></body></html>`},
    {name:'OEBPS/style.css',data:bookCss(cfg,'epub')},
    ...files
  ],'application/epub+zip');
}

/* ---------- Word ---------- */
let WF={body:'Times New Roman',head:'Times New Roman'};
function wRun(r,o={}){
  const b=o.b||r.b,i=o.i||r.i,font=o.head?WF.head:WF.body;
  const rp=`<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${b?'<w:b/>':''}${i?'<w:i/>':''}${o.caps?'<w:caps/>':''}${o.color?`<w:color w:val="${o.color}"/>`:''}${o.spacing?`<w:spacing w:val="${o.spacing}"/>`:''}<w:sz w:val="${o.sz||24}"/>${r.u?'<w:u w:val="single"/>':''}<w:lang w:val="es-ES"/></w:rPr>`;
  return `<w:r>${rp}${r.br?'<w:br/>':`<w:t xml:space="preserve">${X(r.t)}</w:t>`}</w:r>`;
}
const wPara=(ppr,runs)=>`<w:p><w:pPr>${ppr}</w:pPr>${runs}</w:p>`;
function buildDocxBook(P,flat,cfg,o){
  WF=cfg.st.docx||WF;
  const T=cfg.trim,mm=v=>Math.round(v*56.7);
  const jc=cfg.justify?'both':'left';
  const body=[];
  const hjc=cfg.st.align==='center'?'center':'left';
  const orn=id=>ORN[id]?ORN[id].txt:'';
  const pb='<w:pageBreakBefore/>';
  const plain=(txt,ppr,ro)=>wPara(ppr,wRun({t:txt},ro));
  const F=cfg.front,B=cfg.back;
  let firstPart=true;
  const startPage=()=>{const x=firstPart?'':pb;firstPart=false;return x};
  /* imágenes: cada una es un archivo en word/media enlazado desde document.xml.rels */
  const media=[],mediaMap=new Map();
  const EMU=36000;
  const imgPara=(url,alt,fitH,ppr='')=>{
    const d=dataImg(url);if(!d)return '';
    let m=mediaMap.get(url);
    if(!m){m={rid:'rIdImg'+(media.length+1),name:'image'+(media.length+1)+'.'+d.ext,d};mediaMap.set(url,m);media.push(m)}
    const maxW=(T.w-2*T.mx)*EMU,maxH=(T.h-T.mt-T.mb)*fitH*EMU;
    let cx=d.w*9525,cy=d.h*9525;const k=Math.min(1,maxW/cx,maxH/cy);
    if(fitH>=.9)/* cubierta: ocupa todo el área de texto */{const kk=Math.min(maxW/cx,maxH/cy);cx=Math.round(cx*kk);cy=Math.round(cy*kk)}
    else{cx=Math.round(cx*k);cy=Math.round(cy*k)}
    const id=media.indexOf(m)+1;
    return `<w:p><w:pPr>${ppr}<w:keepLines/><w:spacing w:before="240" w:after="240"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Imagen ${id}" descr="${X(alt||'')}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${m.name}" descr="${X(alt||'')}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${m.rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  };
  if(o.front&&cfg.cover&&!o.noCover){body.push(imgPara(cfg.cover,'Cubierta de '+P.name,.95));firstPart=false}
  if(o.front){
    if(F.title){
      body.push(wPara(`${startPage()}<w:spacing w:before="3200" w:after="240"/><w:jc w:val="center"/>`,wRun({t:cfg.st.upper?P.name.toUpperCase():P.name},{sz:60,head:true,i:cfg.st.italicHead,b:cfg.st.head===SANS})));
      if(F.subtitle)body.push(plain(F.subtitle,'<w:spacing w:after="240"/><w:jc w:val="center"/>',{sz:28,i:true}));
      const op=orn(cfg.orn==='ninguno'?'estrellas':cfg.orn);
      if(op)body.push(plain(op,'<w:spacing w:before="240" w:after="240"/><w:jc w:val="center"/>',{sz:26,color:'8A7345'}));
      if(P.author)body.push(plain(P.author.toUpperCase(),'<w:spacing w:before="600"/><w:jc w:val="center"/>',{sz:26,spacing:40}));
    }
    if(F.copyright){
      textLines(F.copyrightText||defaultCopyright(P)).forEach((l,i)=>body.push(plain(l,`${i?'':startPage()}${i?'':'<w:spacing w:before="7000" w:after="60"/>'}${i?'<w:spacing w:after="60"/>':''}<w:jc w:val="center"/>`,{sz:18})));
    }
    if(F.dedication.trim())textLines(F.dedication).forEach((l,i)=>body.push(plain(l,`${i?'':startPage()}<w:spacing w:before="${i?60:4200}" w:after="60"/><w:jc w:val="center"/>`,{sz:24,i:true})));
    if(F.epigraph.trim()){
      const ls=textLines(F.epigraph);
      ls.forEach((l,i)=>body.push(plain(l,`${i?'':startPage()}<w:spacing w:before="${i?60:3600}" w:after="60"/><w:ind w:left="2400"/><w:jc w:val="right"/>`,{sz:24,i:true})));
      if(F.epigraphBy.trim())body.push(plain('— '+F.epigraphBy.trim(),'<w:spacing w:before="120"/><w:jc w:val="right"/>',{sz:22}));
    }
    if(F.toc){
      const items=flat.filter(b=>b.s==='h1');
      if(items.length){
        body.push(plain('Índice',`${startPage()}<w:spacing w:before="600" w:after="360"/><w:jc w:val="center"/>`,{sz:36,head:true}));
        for(const b of items){const lab=chapLabel(cfg,b.n);body.push(plain((lab&&isGeneric(b.text))?lab:(lab&&cfg.label==='capitulo'?lab+'. '+b.text:(b.text||lab)),'<w:spacing w:after="120"/><w:ind w:left="567"/>',{sz:24}))}
      }
    }
  }
  let afterHead=false;
  const heading=(lab,title,level,orns)=>{
    const x=startPage();
    if(lab)body.push(plain(lab,`<w:keepNext/>${x}<w:spacing w:before="1600" w:after="${cfg.label==='numero'?60:120}"/><w:jc w:val="${hjc}"/>`,
      cfg.label==='numero'?{sz:72,head:true,i:cfg.st.italicHead,color:cfg.st.upper?'8A7345':null}:{sz:20,head:true,caps:true,spacing:60,color:'6B6558'}));
    if(title)body.push(wPara(`<w:keepNext/>${lab?'':x}<w:spacing w:before="${lab?0:1600}" w:after="200"/><w:jc w:val="${hjc}"/><w:outlineLvl w:val="${level}"/>`,
      wRun({t:cfg.st.upper?title.toUpperCase():title},{sz:cfg.st.upper?30:40,head:true,i:cfg.st.italicHead,b:cfg.st.head===SANS,spacing:cfg.st.upper?40:0})));
    if(orns&&cfg.orn!=='ninguno')body.push(plain(orn(cfg.orn),`<w:keepNext/><w:spacing w:before="120" w:after="480"/><w:jc w:val="${hjc}"/>`,{sz:26,color:'8A7345'}));
    else body.push(wPara('<w:spacing w:after="480"/>',''));
    afterHead=true;
  };
  for(const b of flat){
    if(b.s==='h1'){
      const lab=chapLabel(cfg,b.n);
      heading(lab,(lab&&isGeneric(b.text))?'':(b.text||''),0,true);
      if(!lab&&!b.text)afterHead=true;
    }else if(b.s==='h2'){
      body.push(plain(b.text||' ','<w:keepNext/><w:spacing w:before="360" w:after="200"/><w:jc w:val="center"/><w:outlineLvl w:val="1"/>',{sz:32,head:true,b:true}));afterHead=true;
    }else if(b.s==='h3'){
      body.push(plain(b.text||' ','<w:keepNext/><w:spacing w:before="240" w:after="160"/><w:jc w:val="center"/><w:outlineLvl w:val="2"/>',{sz:26,head:true,b:true}));afterHead=true;
    }else if(b.s==='img'){
      body.push(imgPara(b.src,b.alt,.8));afterHead=true;
    }else if(b.s==='sep'){
      body.push(plain(orn(cfg.scene)||' ','<w:spacing w:before="280" w:after="280"/><w:jc w:val="center"/>',{sz:24,color:'8A7345'}));afterHead=true;
    }else if(b.s==='q'){
      body.push(wPara('<w:spacing w:before="120" w:after="120" w:line="340" w:lineRule="auto"/><w:ind w:left="720" w:right="720"/>',b.runs.map(r=>wRun(r,{i:true})).join('')));
    }else{
      const ind=(cfg.indent&&!afterHead)?'<w:ind w:firstLine="567"/>':'';
      const sp=cfg.indent?'<w:spacing w:after="0" w:line="340" w:lineRule="auto"/>':'<w:spacing w:after="160" w:line="340" w:lineRule="auto"/>';
      body.push(wPara(`${sp}${ind}<w:jc w:val="${jc}"/>`,b.runs.map(r=>wRun(r)).join('')));
      afterHead=false;
    }
  }
  const backPart=(title,text)=>{
    heading('',title,0,true);
    textLines(text).forEach((l,i)=>body.push(wPara(`<w:spacing w:after="${cfg.indent?0:160}" w:line="340" w:lineRule="auto"/>${cfg.indent&&i?'<w:ind w:firstLine="567"/>':''}<w:jc w:val="${jc}"/>`,wRun({t:l}))));
  };
  if(o.back){
    if(B.ack.trim())backPart('Agradecimientos',B.ack);
    if(B.about.trim())backPart(B.aboutTitle||'Sobre el autor',B.about);
  }
  const sect=`<w:sectPr><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="${mm(T.w)}" w:h="${mm(T.h)}"/><w:pgMar w:top="${mm(T.mt)}" w:right="${mm(T.mx)}" w:bottom="${mm(T.mb)}" w:left="${mm(T.mx)}" w:header="708" w:footer="708" w:gutter="0"/>${cfg.cover&&!o.noCover&&o.front?'<w:pgNumType w:start="0"/><w:titlePg/>':''}</w:sectPr>`;
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body.join('')}${sect}</w:body></w:document>`;
  return Zip.build([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[...new Set(media.map(m=>m.d.ext+'|'+m.d.mime))].map(x=>{const [e,t]=x.split('|');return `<Default Extension="${e}" ContentType="${t}"/>`}).join('')+'<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'},
    {name:'docProps/core.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(P.name)}</dc:title><dc:creator>${X(P.author||'')}</dc:creator><dc:language>es-ES</dc:language></cp:coreProperties>`},
    {name:'word/document.xml',data:doc},
    {name:'word/_rels/document.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'+media.map(m=>`<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join('')+'</Relationships>'},
    {name:'word/footer1.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>'},
    ...media.map(m=>({name:'word/media/'+m.name,data:m.d.bytes}))
  ],'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

/* ================= pantalla «Maquetación del libro» ================= */
async function openBook(){
  await flushSave();
  let flat=bookFlat();
  const dlg=h('dialog',{class:'bk'});
  const close=()=>{try{dlg.close()}catch(e){}};
  let page=0,pages=1,chapPages=[],stepX=0,scale=1,tab='set';
  const sheet=h('div',{class:'bk-sheet'});
  const host=h('div',{class:'bk-host'});sheet.append(host);
  const shadow=host.attachShadow({mode:'open'});
  const stage=h('div',{class:'bk-stage'},h('div',{class:'bk-wrap'},sheet));
  const counter=h('span',{class:'bk-count'},'');
  const jump=h('select',{class:'sel','aria-label':'Ir a'});
  const empty=h('div',{class:'bk-empty',hidden:true},'Todavía no hay texto en el manuscrito. Escribe alguna escena y vuelve aquí.');
  const nav=h('div',{class:'bk-nav'},
    iconBtn('left','Página anterior',()=>go(page-1),'ib'),counter,iconBtn('right','Página siguiente',()=>go(page+1),'ib'),jump);
  jump.onchange=()=>go(+jump.value);
  const view=h('div',{class:'bk-view'},stage,nav,empty);
  const setBox=h('div',{class:'bk-set'});

  function go(p){
    page=Math.max(0,Math.min(pages-1,p));
    const f=shadow.querySelector('.flow');if(f)f.style.transform=`translateX(${-page*stepX}px)`;
    counter.textContent='Página '+(page+1)+' de '+pages;
    const pn=shadow.querySelector('.pn');
    if(pn){const cfg=bookCfg(),off=cfg.cover?1:0,n=page+1-off;pn.textContent=n>=1?String(n):''}
  }
  function fit(){
    const cfg=bookCfg(),W=cfg.trim.w*3.7795,H=cfg.trim.h*3.7795;
    const aw=stage.clientWidth-40,ah=stage.clientHeight-30;
    scale=Math.max(.25,Math.min(1.25,aw/W,ah/H));
    sheet.style.transform=`scale(${scale})`;
    const wrap=stage.firstChild;wrap.style.width=(W*scale)+'px';wrap.style.height=(H*scale)+'px';
  }
  let drawT=0;
  function draw(){
    const cfg=bookCfg(),T=cfg.trim,px=v=>v*3.7795;
    const W=px(T.w),H=px(T.h),iw=Math.round(W-px(T.mx)*2),ih=Math.round(H-px(T.mt)-px(T.mb)),G=60;
    stepX=iw+G;
    sheet.style.width=W+'px';sheet.style.height=H+'px';
    const parts=bookParts(S.p,flat,cfg,{front:true,back:true});
    empty.hidden=flat.length>0;
    shadow.innerHTML=`<style>
:host{display:block}
.pg{box-sizing:border-box;width:${W}px;height:${H}px;padding:${px(T.mt)}px ${px(T.mx)}px ${px(T.mb)}px;background:#fffdf8;color:#1d1b18}
.vp{width:${iw}px;height:${ih}px;overflow:hidden}
.pg{position:relative}.pn{position:absolute;left:0;right:0;bottom:${Math.round(px(T.mb)*0.42)}px;text-align:center;font:${Math.round(9.5*96/72)}px ${cfg.st.body};color:#444}
.flow{width:${iw}px;height:${ih}px;column-width:${iw}px;column-gap:${G}px;column-fill:auto;transition:transform .22s ease}
${bookCss(cfg,'preview')}
</style><div class="pg"><div class="vp"><div class="book flow">${parts.map(p=>`<section class="part kind-${p.kind} id-${p.id}" data-id="${p.id}" data-t="${X(p.title)}">${p.html}</section>`).join('')}</div></div><div class="pn"></div></div>`;
    fit();
    const flow=shadow.querySelector('.flow');
    requestAnimationFrame(()=>{
      flow.style.transition='none';flow.style.transform='none';
      const fl=flow.getBoundingClientRect().left;
      pages=Math.max(1,Math.round((flow.scrollWidth+G)/stepX));
      chapPages=[...shadow.querySelectorAll('.part')].map(el=>({t:el.dataset.t,p:Math.max(0,Math.round((el.getBoundingClientRect().left-fl)/(scale*stepX)))}));
      jump.innerHTML='';
      jump.append(h('option',{value:'0'},'Ir a…'));
      chapPages.forEach(c=>jump.append(h('option',{value:String(c.p)},c.t+' · p. '+(c.p+1))));
      page=Math.min(page,pages-1);go(page);updKdp();
      requestAnimationFrame(()=>{flow.style.transition=''});
    });
  }
  const redraw=()=>{clearTimeout(drawT);drawT=setTimeout(draw,120)};

  /* ---- panel de ajustes ---- */
  const seg=(opts,cur,fn)=>{const w=h('div',{class:'segc wrap'});opts.forEach(([v,l])=>w.append(h('button',{class:'sg'+(cur===v?' on':''),onclick:()=>fn(v)},l)));return w};
  const field=(label,control,hint)=>h('div',{class:'bk-f'},h('label',{class:'lb'},label),control,hint?h('p',{class:'hint'},hint):null);
  const text=(val,ph,fn,rows)=>{
    const el=rows?h('textarea',{class:'fld',rows,placeholder:ph}):h('input',{class:'fld',type:'text',placeholder:ph});
    el.value=val||'';el.addEventListener('input',()=>{fn(el.value);redraw()});return el;
  };
  const sw=(label,on,fn)=>{const i=h('input',{type:'checkbox'});i.checked=!!on;i.onchange=()=>{fn(i.checked);drawSet();redraw()};return h('label',{class:'chk'},i,' '+label)};
  function drawSet(){
    const keep=setBox.scrollTop;
    const cfg=bookCfg(),F=cfg.front,B=cfg.back;
    setBox.innerHTML='';
    const upd=patch=>{setBook(patch);drawSet();redraw()};
    const ornOpts=Object.entries(ORN).map(([k,v])=>[k,v.name]);
    const coverInp=h('input',{type:'file',accept:'image/*',style:'display:none'});
    coverInp.onchange=async()=>{const f=coverInp.files[0];if(!f)return;
      try{const url=await resizeImage(f,2000,.88);setBook({cover:url});drawSet();redraw()}catch(e){toast('No se pudo leer esa imagen')}};
    const coverCtl=h('div',{class:'bk-cover'},
      cfg.cover?h('img',{src:cfg.cover,alt:'Portada actual'}):h('div',{class:'bk-cv0'},'Sin imagen'),
      h('div',{class:'bk-cvb'},h('button',{class:'btn sm',onclick:()=>coverInp.click()},cfg.cover?'Cambiar imagen':'Elegir imagen'),
        cfg.cover?h('button',{class:'btn sm',onclick:()=>{setBook({cover:''});drawSet();redraw()}},'Quitar'):null,coverInp));
    const pagesInp=h('input',{class:'fld',type:'number',min:24,max:828,placeholder:'Vacío = se calcula solo',value:cfg.kdpPages||''});
    pagesInp.addEventListener('input',()=>{setBook({kdpPages:parseInt(pagesInp.value)||0});updKdp()});
    const styles=h('div',{class:'bk-styles'},Object.entries(BSTYLES).map(([id,s])=>h('button',{class:'bk-st'+(cfg.style===id?' on':''),
      onclick:()=>{S.p.book={...(S.p.book||{}),style:id,label:null,num:null,orn:null,scene:null,dropcap:null,indent:null,justify:null};touchProject();drawSet();redraw()}},
      h('div',{class:'spec',style:`font-family:${s.head};text-align:${s.align};${s.italicHead?'font-style:italic;':''}`},
        h('small',{},s.label==='numero'?(s.num==='romano'?'IV':s.num==='letras'?'Cuatro':'4'):(s.upper?'CAPÍTULO 4':'Capítulo 4')),
        h('b',{style:s.upper?'text-transform:uppercase;letter-spacing:.12em;font-size:12px':''},'La huelga'),
        h('i',{html:ornHtml(s.orn)})),
      h('span',{class:'nm'},s.name),h('span',{class:'ds'},s.desc))));
    setBox.append(
      h('h3',{},'Estilo del libro'),styles,
      field('Tamaño de página',h('select',{class:'fld',onchange:e=>upd({trim:e.target.value})},Object.entries(TRIMS).map(([k,t])=>h('option',{value:k,selected:cfg.trimId===k?'':null},t.name))),'Para el PDF y la vista previa. En Word se aplica como tamaño de papel.'),
      h('h3',{},'Capítulos'),
      field('Rótulo del capítulo',seg([['capitulo','Capítulo 4'],['numero','Solo número'],['ninguna','Sin rótulo']],cfg.label,v=>upd({label:v}))),
      field('Numeración',seg([['arabigo','4'],['romano','IV'],['letras','Cuatro']],cfg.num,v=>upd({num:v}))),
      field('Adorno bajo el título',seg(ornOpts,cfg.orn,v=>upd({orn:v}))),
      h('h3',{},'Texto'),
      field('Letra capitular',seg([[true,'Sí'],[false,'No']],cfg.dropcap,v=>upd({dropcap:v})),'Primera letra grande al empezar cada capítulo.'),
      field('Párrafos',seg([[true,'Con sangría'],[false,'Separados']],cfg.indent,v=>upd({indent:v}))),
      field('Alineación',seg([[true,'Justificado'],[false,'A la izquierda']],cfg.justify,v=>upd({justify:v}))),
      field('Separador de escena',seg(ornOpts,cfg.scene,v=>upd({scene:v})),'Se pone solo entre escenas. También puedes insertar uno a mano con el botón ❦ de la barra del editor.'),
      h('h3',{},'Edición en papel'),
      sw('Modo imprenta para Amazon KDP: páginas enfrentadas, margen interior según el número de páginas, capítulos en página impar y número de página (solo PDF)',cfg.kdp,v=>setBook({kdp:v})),
      cfg.kdp?field('Número de páginas del libro',pagesInp):null,
      cfg.kdp?h('p',{class:'hint',id:'kdpinfo'}):null,
      h('h3',{},'Portada'),
      cfg.cover&&!cfg.kdp?sw('Incluir también la portada como primera página del PDF (entonces la página de título lleva el número 2)',cfg.pdfCover,v=>setBook({pdfCover:v})):null,
      field('Imagen de portada',coverCtl,'Se usa como primera página del EPUB (también como cubierta en las librerías) y del Word, y opcionalmente del PDF. Mejor vertical y con proporción de libro.'),
      h('h3',{},'Páginas preliminares'),
      sw('Portada con título y autor',F.title,v=>setBookGroup('front',{title:v})),
      F.title?field('Subtítulo',text(F.subtitle,'Opcional',v=>setBookGroup('front',{subtitle:v}))):null,
      sw('Página de derechos',F.copyright,v=>setBookGroup('front',{copyright:v})),
      F.copyright?field('Texto de derechos',text(F.copyrightText,defaultCopyright(S.p),v=>setBookGroup('front',{copyrightText:v}),4),'Vacío = texto por defecto con tu nombre y el año. Una línea por renglón.'):null,
      field('Dedicatoria',text(F.dedication,'Para…',v=>setBookGroup('front',{dedication:v}),3)),
      field('Epígrafe',text(F.epigraph,'Una cita que abra el libro',v=>setBookGroup('front',{epigraph:v}),3)),
      field('Autor del epígrafe',text(F.epigraphBy,'Autor, obra',v=>setBookGroup('front',{epigraphBy:v}))),
      sw('Índice de capítulos',F.toc,v=>setBookGroup('front',{toc:v})),
      h('h3',{},'Datos de edición'),
      field('Editorial o sello',text(cfg.meta.publisher,'Opcional',v=>setBookGroup('meta',{publisher:v}))),
      field('ISBN',text(cfg.meta.isbn,'Opcional',v=>setBookGroup('meta',{isbn:v})),'Se añade a la página de derechos (si usas el texto por defecto) y a los metadatos del EPUB.'),
      field('Descripción corta',text(cfg.meta.desc,'Para los metadatos del EPUB',v=>setBookGroup('meta',{desc:v}),3)),
      h('h3',{},'Páginas finales'),
      field('Agradecimientos',text(B.ack,'Gracias a…',v=>setBookGroup('back',{ack:v}),4)),
      field('Sobre el autor',text(B.about,'Unas líneas sobre ti',v=>setBookGroup('back',{about:v}),4)),
      h('p',{class:'hint',style:'margin:18px 0 40px'},'Los cambios se guardan solos en el proyecto. La vista previa es aproximada: el reparto de páginas puede variar un poco en el PDF o en un lector de libros electrónicos.'));
    setBox.scrollTop=keep;updKdp();
  }
  function updKdp(){
    const el=setBox.querySelector('#kdpinfo');if(!el)return;
    const cfg=bookCfg(),est=cfg.kdpPages||Math.max(24,pages),b=kdpBand(est);
    el.textContent='Páginas '+(cfg.kdpPages?'indicadas':'estimadas')+': '+est+'. Margen interior mínimo de KDP para ese tramo ('+b[2]+' págs.): '+String(b[1]).replace('.',',')+' mm. Los mínimos exterior, superior e inferior son 6,4 mm; aquí son mayores. La portada no entra en el PDF: KDP pide la cubierta en un archivo aparte, con las medidas de su calculadora. La vista previa no refleja las páginas enfrentadas.';
  }

  const tabs=h('div',{class:'bk-tabs'},
    h('button',{class:'on','data-t':'set',onclick:()=>setTab('set')},'Ajustes'),
    h('button',{'data-t':'view',onclick:()=>setTab('view')},'Vista previa'));
  function setTab(t){
    tab=t;dlg.dataset.tab=t;
    $$('button',tabs).forEach(b=>b.classList.toggle('on',b.dataset.t===t));
    if(t==='view')setTimeout(()=>{fit();draw()},30);
  }
  dlg.dataset.tab='set';
  dlg.append(h('div',{class:'bk-in'},
    h('header',{class:'bk-h'},h('div',{class:'bk-ht'},h('h2',{},'Maquetación del libro'),h('small',{},S.p.name)),tabs,
      h('div',{class:'bk-ha'},h('button',{class:'btn pri sm',onclick:()=>{close();setTimeout(openExport,50)}},'Exportar…'),iconBtn('x','Cerrar',close))),
    h('div',{class:'bk-body'},setBox,view)));
  dlg.addEventListener('close',()=>{removeEventListener('resize',onResize);dlg.remove()});
  dlg.addEventListener('keydown',e=>{
    if(e.target.matches('input,textarea,select'))return;
    if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();go(page+1)}
    else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();go(page-1)}
  });
  const onResize=debounce(()=>{fit()},120);
  addEventListener('resize',onResize);
  document.body.append(dlg);dlg.showModal();
  drawSet();draw();
}
