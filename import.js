'use strict';
/* Importar manuscritos: Word (.docx), texto (.txt) y Markdown (.md), dividiéndolos en capítulos y escenas */

/* ---------- lector mínimo de zip (necesita DecompressionStream para los archivos comprimidos) ---------- */
const Unzip={
  async open(buf){
    const u8=new Uint8Array(buf),dv=new DataView(buf);
    let e=u8.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
    if(e<0)throw new Error('zip');
    const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const ent={};
    for(let i=0;i<n;i++){
      if(dv.getUint32(p,true)!==0x02014b50)break;
      const nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true);
      const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));
      ent[name]={method:dv.getUint16(p+10,true),csize:dv.getUint32(p+20,true),off:dv.getUint32(p+42,true)};
      p+=46+nl+el+cl;
    }
    return {
      has:n=>!!ent[n],
      async text(name){
        const f=ent[name];if(!f)return null;
        const o=f.off,start=o+30+dv.getUint16(o+26,true)+dv.getUint16(o+28,true);
        const raw=u8.subarray(start,start+f.csize);
        let out;
        if(f.method===0)out=raw;
        else if(f.method===8){
          if(typeof DecompressionStream==='undefined')throw new Error('nodecomp');
          out=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        }else throw new Error('metodo');
        return new TextDecoder('utf-8').decode(out);
      }
    };
  }
};

const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const SEP_RE=/^(\*\s*\*\s*\*|\*{3,}|-{3,}|_{3,}|⁂|#|~\s*~\s*~|❦|\.\s*\.\s*\.)$/;

/* runs [{t,b,i,u}] → html, fusionando tramos con el mismo formato */
function runsToHtml(runs){
  const m=[];
  for(const r of runs){
    if(!r.t&&!r.br)continue;
    const last=m[m.length-1];
    if(last&&!r.br&&!last.br&&!!last.b===!!r.b&&!!last.i===!!r.i&&!!last.u===!!r.u)last.t+=r.t;
    else m.push({...r});
  }
  return m.map(r=>{
    if(r.br)return'<br>';
    let s=esc(r.t);
    if(r.u)s='<u>'+s+'</u>';if(r.i)s='<i>'+s+'</i>';if(r.b)s='<b>'+s+'</b>';
    return s;
  }).join('');
}

/* ---------- Word ---------- */
const WNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function parseDocx(buf){
  const z=await Unzip.open(buf);
  const docXml=await z.text('word/document.xml');
  if(!docXml)throw new Error('docx');
  const styles={};
  const stXml=await z.text('word/styles.xml');
  if(stXml){
    const sd=new DOMParser().parseFromString(stXml,'application/xml');
    for(const st of sd.getElementsByTagNameNS(WNS,'style')){
      const id=st.getAttributeNS(WNS,'styleId'),nm=st.getElementsByTagNameNS(WNS,'name')[0];
      if(id)styles[id]=nm?nm.getAttributeNS(WNS,'val'):id;
    }
  }
  const doc=new DOMParser().parseFromString(docXml,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('xml');
  const kid=(el,n)=>[...el.children].find(c=>c.localName===n);
  const on=el=>{if(!el)return false;const v=el.getAttributeNS(WNS,'val');return v!=='0'&&v!=='false'&&v!=='none'};
  const runsOf=(node,acc)=>{
    for(const c of node.children){
      if(c.localName==='del'||c.localName==='pPr')continue;
      if(c.localName==='r'){
        const rp=kid(c,'rPr');
        const f={b:rp&&on(kid(rp,'b')),i:rp&&on(kid(rp,'i')),u:rp&&on(kid(rp,'u'))};
        for(const x of c.children){
          if(x.localName==='t')acc.push({t:x.textContent,...f});
          else if(x.localName==='tab')acc.push({t:' ',...f});
          else if(x.localName==='noBreakHyphen')acc.push({t:'-',...f});
          else if(x.localName==='br'&&x.getAttributeNS(WNS,'type')!=='page')acc.push({br:true});
        }
      }else runsOf(c,acc);
    }
    return acc;
  };
  const blocks=[];
  const para=p=>{
    const ppr=kid(p,'pPr');let style='',lvl=0;
    if(ppr){
      const ps=kid(ppr,'pStyle');if(ps)style=ps.getAttributeNS(WNS,'val')||'';
      const ol=kid(ppr,'outlineLvl');if(ol){const v=parseInt(ol.getAttributeNS(WNS,'val'));if(v>=0&&v<6)lvl=v+1}
    }
    const nm=styles[style]||style;
    const m=/^(?:heading|t[ií]tulo)\s*(\d)$/i.exec(nm)||/^(?:heading|t[ií]tulo|ttulo)(\d)$/i.exec(style);
    if(m)lvl=+m[1];
    const runs=runsOf(p,[]);
    const text=runs.map(r=>r.t||'').join('').replace(/\s+/g,' ').trim();
    if(!text)return;
    if(lvl){blocks.push({t:'h',lvl,text});return}
    if(SEP_RE.test(text)){blocks.push({t:'sep'});return}
    blocks.push({t:/^(quote|cita|block text|intense quote)/i.test(nm)?'q':'p',html:runsToHtml(runs).trim()});
  };
  const walk=node=>{
    for(const c of node.children){
      if(c.localName==='p')para(c);
      else if(c.localName==='tbl'||c.localName==='sdt'||c.localName==='sdtContent')walk(c);
      else if(c.localName==='tr'||c.localName==='tc')walk(c);
    }
  };
  walk(doc.getElementsByTagNameNS(WNS,'body')[0]);
  return blocks;
}

/* ---------- Markdown y texto plano ---------- */
function mdInline(s){
  let t=esc(s);
  t=t.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/__(.+?)__/g,'<b>$1</b>');
  t=t.replace(/(^|[^*\w])\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g,'$1<i>$2</i>').replace(/(^|[^_\w])_(?!\s)(.+?)(?<!\s)_(?![_\w])/g,'$1<i>$2</i>');
  return t;
}
const CAP_RE=/^(cap[ií]tulo|cap\.|chapter|parte|libro|pr[oó]logo|ep[ií]logo|interludio|intermedio|preludio)\b[^\n]{0,70}$/i;
const NUM_RE=/^(\d{1,3}|[IVXLC]{1,7})[.)]?$/;
function parseText(txt,md){
  const lines=txt.replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'').split('\n');
  const nonblank=lines.filter(l=>l.trim()).length,blank=lines.length-nonblank;
  const spaced=nonblank>3&&blank/nonblank>0.35;   // párrafos separados por línea en blanco
  const blocks=[];let buf=[];
  const flush=()=>{
    if(!buf.length)return;
    const text=buf.join(' ').replace(/\s+/g,' ').trim();buf=[];
    if(!text)return;
    if(SEP_RE.test(text)){blocks.push({t:'sep'});return}
    blocks.push({t:'p',html:md?mdInline(text):esc(text)});
  };
  for(let i=0;i<lines.length;i++){
    const raw=lines[i],ln=raw.trim();
    if(!ln){flush();continue}
    let m;
    if(md&&(m=/^(#{1,6})\s+(.*?)\s*#*$/.exec(ln))){flush();blocks.push({t:'h',lvl:m[1].length,text:m[2].replace(/[*_`]/g,'')});continue}
    if(md&&/^>\s?/.test(ln)){flush();blocks.push({t:'q',html:mdInline(ln.replace(/^>\s?/,''))});continue}
    if(!md){
      const isolated=(i===0||!lines[i-1].trim())&&(i===lines.length-1||!lines[i+1].trim());
      if(ln.length<80&&!/[.:;,]$/.test(ln)&&(CAP_RE.test(ln)||(isolated&&NUM_RE.test(ln)))){flush();blocks.push({t:'h',lvl:1,text:ln});continue}
    }
    if(SEP_RE.test(ln)){flush();blocks.push({t:'sep'});continue}
    if(spaced)buf.push(ln);else{buf=[ln];flush()}
  }
  flush();
  return blocks;
}

/* ---------- bloques → capítulos y escenas ---------- */
function planImport(blocks,o){
  let heads=blocks.filter(b=>b.t==='h');
  /* un único título de nivel superior seguido de otros más bajos es el título del libro, no un capítulo */
  if(o.chapters!=='none'&&heads.length>1){
    const top=Math.min(...heads.map(b=>b.lvl)),tops=heads.filter(b=>b.lvl===top);
    if(tops.length===1&&heads[0]===tops[0]){blocks=blocks.filter(b=>b!==tops[0]);heads=heads.filter(b=>b!==tops[0])}
  }
  const cl=o.chapters==='none'||!heads.length?0:Math.min(...heads.map(b=>b.lvl));
  const sl=cl&&o.scenes!=='none'?cl+1:0;
  const chapters=[];let ch=null,sc=null;
  const newCh=t=>{ch={title:t,scenes:[]};chapters.push(ch);sc=null};
  const newSc=t=>{sc={title:t||'',html:[]};ch.scenes.push(sc)};
  for(const b of blocks){
    if(cl&&b.t==='h'&&b.lvl===cl){newCh(b.text);continue}
    if(!ch)newCh(cl?'Inicio':'Capítulo 1');
    if(sl&&b.t==='h'&&b.lvl===sl){newSc(b.text);continue}
    if(o.scenes==='sep'&&b.t==='sep'){sc=null;continue}
    if(!sc)newSc('');
    if(b.t==='h')sc.html.push('<h2>'+esc(b.text)+'</h2>');
    else if(b.t==='sep')sc.html.push('<p>* * *</p>');
    else if(b.t==='q')sc.html.push('<blockquote>'+b.html+'</blockquote>');
    else sc.html.push('<p>'+b.html+'</p>');
  }
  for(const c of chapters){
    c.scenes=c.scenes.filter(s=>s.title||s.html.length);
    if(!c.scenes.length)c.scenes.push({title:'',html:[]});
    c.scenes.forEach((s,i)=>{if(!s.title)s.title='Escena '+(i+1);s.htmlStr=s.html.join('');s.words=countWords(plainOf(s.htmlStr))});
    c.words=c.scenes.reduce((a,s)=>a+s.words,0);
  }
  return chapters;
}

async function readManuscript(file){
  const name=file.name.toLowerCase();
  if(name.endsWith('.docx'))return parseDocx(await file.arrayBuffer());
  if(name.endsWith('.pdf'))return parseText(await pdfToText(await file.arrayBuffer()),false);
  if(name.endsWith('.doc')||name.endsWith('.odt')||name.endsWith('.rtf'))throw new Error('formato');
  const buf=await file.arrayBuffer();
  let txt=new TextDecoder('utf-8',{fatal:false}).decode(buf);
  if(txt.includes('\uFFFD')){try{txt=new TextDecoder('windows-1252').decode(buf)}catch(e){}}
  return parseText(txt,/\.(md|markdown)$/.test(name));
}

/* ---------- PDF → texto (pdf.js, copia local en /vendor) ---------- */
async function pdfToText(buf){
  let pdfjs;
  try{
    pdfjs=await import('./vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',document.baseURI).href;
  }catch(e){throw new Error('pdfjs')}
  const doc=await pdfjs.getDocument({data:new Uint8Array(buf)}).promise;
  const pages=[];let chars=0;
  for(let n=1;n<=doc.numPages;n++){
    const pg=await doc.getPage(n),tc=await pg.getTextContent();
    const its=tc.items.filter(i=>typeof i.str==='string'&&i.transform).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width||0,fs:Math.abs(i.transform[3])||Math.abs(i.transform[0])||10}));
    its.sort((a,b)=>Math.abs(b.y-a.y)>2.5?b.y-a.y:a.x-b.x);
    const lines=[];
    for(const it of its){
      const L=lines[lines.length-1];
      if(L&&Math.abs(L.y-it.y)<=Math.max(2.5,it.fs*.35)){
        const gap=it.x-L.x1;
        L.t+=(gap>it.fs*.18&&!L.t.endsWith(' ')&&!it.s.startsWith(' ')?' ':'')+it.s;L.x1=Math.max(L.x1,it.x+it.w);L.fs=Math.max(L.fs,it.fs);
      }else lines.push({t:it.s,x0:it.x,x1:it.x+it.w,y:it.y,fs:it.fs});
    }
    lines.forEach(l=>{l.t=l.t.replace(/\s+/g,' ').trim();chars+=l.t.length});
    pages.push(lines.filter(l=>l.t));
  }
  if(chars<40*Math.max(1,Math.min(3,doc.numPages)))return ocrPdf(doc);
  /* cabeceras, pies y números de página: líneas extremas que se repiten o son solo un número */
  const norm=t=>t.replace(/\d+/g,'#').toLowerCase();
  const seen={};
  pages.forEach(ls=>{[ls[0],ls[ls.length-1]].filter(Boolean).forEach(l=>{const k=norm(l.t);seen[k]=(seen[k]||0)+1})});
  const many=Math.max(3,pages.length*.3);
  pages.forEach(ls=>{
    while(ls.length&&(/^[\d\s·.\-–—ivxlcdm]{1,8}$/i.test(ls[0].t)&&/\d/.test(ls[0].t)||seen[norm(ls[0].t)]>=many))ls.shift();
    while(ls.length&&(/^[\d\s·.\-–—]{1,8}$/.test(ls[ls.length-1].t)||seen[norm(ls[ls.length-1].t)]>=many))ls.pop();
  });
  /* párrafos */
  const paras=[];let cur='';
  const flush=()=>{if(cur.trim())paras.push(cur.trim());cur=''};
  for(const ls of pages){
    if(!ls.length)continue;
    const left=ls.map(l=>l.x0).sort((a,b)=>a-b)[Math.floor(ls.length*.2)],right=Math.max(...ls.map(l=>l.x1));
    const width=right-left;
    ls.forEach((l,i)=>{
      const prev=i?ls[i-1]:null;
      const gap=prev?prev.y-l.y:0;
      const indent=l.x0-left>l.fs*1.1;
      const prevShort=prev&&(prev.x1-left)<width*.78&&/[.!?:»”"…)]$/.test(prev.t);
      const bigGap=prev&&gap>l.fs*1.75;
      if(!cur||i===0&&!/[,;a-záéíóúñ]$/i.test(cur)||indent||prevShort||bigGap||(i===0&&/[.!?»”"…]$/.test(cur))){flush();cur=l.t}
      else if(/[A-Za-zÁÉÍÓÚáéíóúñÑüÜ]-$/.test(cur)&&/^[a-záéíóúñü]/.test(l.t))cur=cur.slice(0,-1)+l.t;
      else cur+=' '+l.t;
    });
  }
  flush();
  /* títulos con letras espaciadas («C A P Í T U L O 1») */
  return paras.map(t=>/^(?:\p{L} ){3,}\p{L}(?: \d+| [IVXLC]+)?$/u.test(t)?t.replace(/(\p{L}) (?=\p{L})/gu,'$1'):t).join('\n\n');
}


/* ---------- OCR para PDF escaneados (Tesseract.js, se carga solo si hace falta) ---------- */
async function loadTesseract(){
  if(window.Tesseract)return window.Tesseract;
  await new Promise((res,rej)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload=res;s.onerror=rej;document.head.append(s);
  });
  if(!window.Tesseract)throw new Error('ocr');
  return window.Tesseract;
}
async function ocrPdf(doc){
  let T;
  try{T=await loadTesseract()}catch(e){throw new Error('ocr')}
  toast('PDF escaneado: leyendo las páginas con OCR. Puede tardar…');
  const worker=await T.createWorker('spa');
  const out=[];
  try{
    for(let n=1;n<=doc.numPages;n++){
      toast('OCR: página '+n+' de '+doc.numPages+'…');
      const pg=await doc.getPage(n);
      const vp=pg.getViewport({scale:2});
      const cv=document.createElement('canvas');cv.width=vp.width;cv.height=vp.height;
      await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
      const {data}=await worker.recognize(cv);
      if(data&&data.text&&data.text.trim())out.push(data.text.trim());
    }
  }finally{await worker.terminate()}
  const txt=out.join('\n\n');
  if(txt.replace(/\s/g,'').length<40)throw new Error('sintexto');
  return txt;
}

/* ---------- crear los elementos ---------- */
async function insertChapters(chapters){
  const made=[];
  for(const c of chapters){
    const f=newItemObj('folder','ms',null,c.title);S.items.push(f);reindex();made.push(f);
    for(const s of c.scenes){
      const it=newItemObj('text','ms',f.id,s.title);it.html=s.htmlStr||'';it.words=s.words||0;
      S.items.push(it);reindex();made.push(it);
    }
  }
  await DB.putMany('items',made);
  return made;
}

function openImport(){
  const inp=h('input',{type:'file',accept:'.docx,.pdf,application/pdf,.txt,.md,.markdown,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document',style:'display:none'});
  inp.onchange=()=>{const f=inp.files[0];inp.remove();if(f)importDialog(f)};
  document.body.append(inp);inp.click();
}
async function importDialog(file){
  let blocks;
  try{blocks=await readManuscript(file)}
  catch(e){
    toast(e.message==='formato'?'Guarda el archivo como .docx, .pdf, .txt o .md y vuelve a probar':e.message==='sintexto'?'No he podido leer texto en este PDF, ni siquiera con OCR. Puede estar borroso o vacío':e.message==='ocr'?'No se pudo cargar el OCR; comprueba la conexión e inténtalo de nuevo':e.message==='pdfjs'?'No se pudo cargar el lector de PDF; comprueba la conexión e inténtalo de nuevo':e.message==='nodecomp'?'Este navegador no puede abrir Word comprimido; guarda como .txt':'No he podido leer ese archivo');
    return;
  }
  if(!blocks.length){toast('El archivo no tiene texto');return}
  const o={chapters:'auto',scenes:'auto',dest:S.p?'add':'new'};
  const heads=blocks.filter(b=>b.t==='h');
  const lv=[...new Set(heads.map(b=>b.lvl))].sort();
  const name=h('input',{class:'fld',value:file.name.replace(/\.[^.]+$/,''),maxlength:'120'});
  const info=h('div',{class:'imp-plan'}),dest=h('div',{});
  const seg=(key,opts)=>{
    const w=h('div',{class:'segc wrap'});
    const bs=opts.map(([v,l])=>h('button',{class:'sg'+(o[key]===v?' on':''),onclick:()=>{o[key]=v;bs.forEach((b,i)=>b.classList.toggle('on',opts[i][0]===v));draw()}},l));
    w.append(...bs);return w;
  };
  const draw=()=>{
    const plan=planImport(blocks,o);
    const sc=plan.reduce((a,c)=>a+c.scenes.length,0),wd=plan.reduce((a,c)=>a+c.words,0);
    info.innerHTML='';
    info.append(h('p',{class:'hint'},nf(plan.length)+' capítulo(s) · '+nf(sc)+' escena(s) · '+nf(wd)+' palabras'));
    const ul=h('ul',{class:'imp-list'});
    plan.slice(0,40).forEach(c=>ul.append(h('li',{},h('b',{},c.title),h('small',{},c.scenes.length+' esc. · '+nf(c.words)+' pal.'))));
    if(plan.length>40)ul.append(h('li',{},h('small',{},'…y '+(plan.length-40)+' más')));
    info.append(ul);
    info._plan=plan;
    dest.innerHTML='';
    dest.append(h('div',{class:'lb'},'Dónde'),seg('dest',S.p?[['add','Añadir a «'+S.p.name+'»'],['new','Proyecto nuevo']]:[['new','Proyecto nuevo']]));
    if(o.dest==='new')dest.append(h('label',{class:'lb'},'Título del proyecto'),name);
  };
  const body=h('div',{},
    h('p',{class:'hint'},file.name+' · '+(heads.length?heads.length+' título(s) detectado(s) (niveles '+lv.join(', ')+')':'sin títulos detectados')),
    h('div',{class:'lb'},'Capítulos'),seg('chapters',[['auto','Por títulos'],['none','Todo en un capítulo']]),
    h('div',{class:'lb'},'Escenas'),seg('scenes',[['auto','Por subtítulos'],['sep','Por separadores (* * *)'],['none','Una por capítulo']]),
    dest,info);
  draw();
  modal('Importar manuscrito',body,[{t:'Cancelar'},{t:'Importar',cls:'pri',fn:async()=>{
    const plan=info._plan;if(!plan||!plan.length)return false;
    try{
      if(o.dest==='new'){
        const title=name.value.trim()||'Manuscrito importado';
        await createProject(title,'',plan);
      }else{
        await flushSave();
        const made=await insertChapters(plan);
        ensureDay();S.p.day.base+=plan.reduce((a,c)=>a+c.words,0);   // lo importado no cuenta como escrito hoy
        await touchProject();
        const first=made.find(x=>x.kind==='text');if(first){S.sel=first.id;Pref.set('sel_'+S.p.id,first.id)}
        S.view='edit';render();
      }
      const sc=plan.reduce((a,c)=>a+c.scenes.length,0),wd=plan.reduce((a,c)=>a+c.words,0);
      toast('Importado: '+plan.length+' capítulo(s), '+sc+' escena(s), '+nf(wd)+' palabras');
    }catch(e){console.error(e);toast('No se pudo importar');return false}
  }}]);
}
