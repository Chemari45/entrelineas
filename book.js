'use strict';
/* Maquetación de libro al estilo de Vellum: estilos, capítulos, páginas preliminares y finales,
   vista previa paginada y exportación (Word, EPUB, PDF) con esos estilos. */

const TRIMS={
  bolsillo:{name:'Bolsillo · 11 × 18 cm',w:110,h:180,mt:15,mb:17,mx:13},
  estandar:{name:'Novela · 13 × 20 cm',w:130,h:200,mt:17,mb:19,mx:16},
  a5:{name:'A5 · 14,8 × 21 cm',w:148,h:210,mt:19,mb:21,mx:18},
  grande:{name:'Grande · 15 × 23 cm',w:150,h:230,mt:20,mb:23,mx:19}
};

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
    front:{...BDEF.front,...(b.front||{})},back:{...BDEF.back,...(b.back||{})}};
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
  return '© '+y+(P.author?' '+P.author:'')+'\nTodos los derechos reservados.\nPrimera edición: '+new Date().toLocaleDateString('es-ES',{month:'long',year:'numeric'});
}

/* Divide el libro en partes (portada, derechos, capítulos…). Cada parte es un archivo en el EPUB. */
function bookParts(P,flat,cfg,o){
  const parts=[];
  const F=cfg.front,B=cfg.back;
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
${target==='print'?`@page{size:${cfg.trim.w}mm ${cfg.trim.h}mm;margin:${cfg.trim.mt}mm ${cfg.trim.mx}mm ${cfg.trim.mb}mm}
.book p{orphans:2;widows:2}`:''}
`;
}

/* ---------- PDF ---------- */
function bookFlat(opts){
  const o={sceneTitles:false,pageBreak:true,...opts};
  return flatten(compile(null,o),o);
}
function printBookStyled(P,flat,cfg,o){
  const parts=bookParts(P,flat,cfg,o);
  const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${X(P.name)}</title><style>${bookCss(cfg,'print')}</style></head><body class="book">${parts.map(p=>`<section class="part">${p.html}</section>`).join('')}</body></html>`;
  const fr=h('iframe',{style:'position:fixed;right:0;bottom:0;width:0;height:0;border:0',srcdoc:html,title:'Impresión'});
  fr.onload=()=>{setTimeout(()=>{try{fr.contentWindow.focus();fr.contentWindow.print()}catch(e){toast('No se pudo abrir el cuadro de impresión')}setTimeout(()=>fr.remove(),60000)},400)};
  document.body.append(fr);
}

/* ---------- EPUB ---------- */
function buildEpubBook(P,flat,cfg,o){
  const parts=bookParts(P,flat,cfg,o);
  const id='urn:uuid:'+([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
  const xh=(title,inner)=>`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es"><head><meta charset="utf-8"/><title>${X(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body class="book"><section class="part">${inner}</section></body></html>`;
  const files=[],manifest=[],spine=[],nav=[];
  parts.forEach((p,i)=>{
    const fn=`p${String(i+1).padStart(3,'0')}.xhtml`;
    files.push({name:'OEBPS/'+fn,data:xh(p.title,p.html)});
    manifest.push(`<item id="p${i}" href="${fn}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="p${i}"/>`);
    if(p.nav)nav.push(`<li><a href="${fn}">${X(p.title||'Sin título')}</a></li>`);
  });
  const modified=new Date().toISOString().replace(/\.\d+Z$/,'Z');
  return Zip.build([
    {name:'mimetype',data:'application/epub+zip'},
    {name:'META-INF/container.xml',data:'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'},
    {name:'OEBPS/content.opf',data:`<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bid">${id}</dc:identifier><dc:title>${X(P.name)}</dc:title><dc:language>es</dc:language>${P.author?`<dc:creator>${X(P.author)}</dc:creator>`:''}<meta property="dcterms:modified">${modified}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${manifest.join('')}</manifest><spine>${spine.join('')}</spine></package>`},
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
  const sect=`<w:sectPr><w:pgSz w:w="${mm(T.w)}" w:h="${mm(T.h)}"/><w:pgMar w:top="${mm(T.mt)}" w:right="${mm(T.mx)}" w:bottom="${mm(T.mb)}" w:left="${mm(T.mx)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}${sect}</w:body></w:document>`;
  return Zip.build([
    {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'},
    {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'},
    {name:'docProps/core.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(P.name)}</dc:title><dc:creator>${X(P.author||'')}</dc:creator><dc:language>es-ES</dc:language></cp:coreProperties>`},
    {name:'word/document.xml',data:doc}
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
.flow{width:${iw}px;height:${ih}px;column-width:${iw}px;column-gap:${G}px;column-fill:auto;transition:transform .22s ease}
${bookCss(cfg,'preview')}
</style><div class="pg"><div class="vp"><div class="book flow">${parts.map(p=>`<section class="part" data-id="${p.id}" data-t="${X(p.title)}">${p.html}</section>`).join('')}</div></div></div>`;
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
      page=Math.min(page,pages-1);go(page);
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
      h('h3',{},'Páginas preliminares'),
      sw('Portada con título y autor',F.title,v=>setBookGroup('front',{title:v})),
      F.title?field('Subtítulo',text(F.subtitle,'Opcional',v=>setBookGroup('front',{subtitle:v}))):null,
      sw('Página de derechos',F.copyright,v=>setBookGroup('front',{copyright:v})),
      F.copyright?field('Texto de derechos',text(F.copyrightText,defaultCopyright(S.p),v=>setBookGroup('front',{copyrightText:v}),4),'Vacío = texto por defecto con tu nombre y el año. Una línea por renglón.'):null,
      field('Dedicatoria',text(F.dedication,'Para…',v=>setBookGroup('front',{dedication:v}),3)),
      field('Epígrafe',text(F.epigraph,'Una cita que abra el libro',v=>setBookGroup('front',{epigraph:v}),3)),
      field('Autor del epígrafe',text(F.epigraphBy,'Autor, obra',v=>setBookGroup('front',{epigraphBy:v}))),
      sw('Índice de capítulos',F.toc,v=>setBookGroup('front',{toc:v})),
      h('h3',{},'Páginas finales'),
      field('Agradecimientos',text(B.ack,'Gracias a…',v=>setBookGroup('back',{ack:v}),4)),
      field('Sobre el autor',text(B.about,'Unas líneas sobre ti',v=>setBookGroup('back',{about:v}),4)),
      h('p',{class:'hint',style:'margin:18px 0 40px'},'Los cambios se guardan solos en el proyecto. La vista previa es aproximada: el reparto de páginas puede variar un poco en el PDF o en un lector de libros electrónicos.'));
    setBox.scrollTop=keep;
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
