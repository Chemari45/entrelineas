'use strict';
/* Análisis de estilo local (sin IA), resaltado en el texto, lectura en voz alta y glosario del proyecto */

/* ---------- resaltado con la API CSS Custom Highlight (no toca el texto) ---------- */
const HL=!!(window.CSS&&CSS.highlights&&typeof Highlight==='function');
const Hl={
  set(name,ranges){if(!HL)return;if(!ranges.length){CSS.highlights.delete(name);return}CSS.highlights.set(name,new Highlight(...ranges))},
  clear(name){if(HL)CSS.highlights.delete(name)}
};
function textNodesOf(b){const out=[],tw=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode())out.push(n);return out}
function rangeIn(b,start,end,nodes){
  nodes=nodes||textNodesOf(b);
  const loc=pos=>{let acc=0;for(const nd of nodes){const l=nd.nodeValue.length;if(pos<=acc+l)return[nd,pos-acc];acc+=l}const last=nodes[nodes.length-1];return last?[last,last.nodeValue.length]:null};
  const a=loc(start),z=loc(end);if(!a||!z)return null;
  const r=document.createRange();try{r.setStart(a[0],a[1]);r.setEnd(z[0],z[1])}catch(e){return null}
  return r;
}

/* ---------- glosario ---------- */
function glossaryTerms(){
  return (S.p&&S.p.glossary||'').split('\n').map(l=>l.split(':')[0].trim()).filter(Boolean);
}
function protectedTerms(){
  const names=S.items.filter(i=>!i.trashed&&i.section==='fi'&&i.kind==='text'&&i.tpl&&i.title&&i.title.trim()).map(i=>i.title.trim());
  return [...new Set([...glossaryTerms(),...names])];
}
function openGlossary(){
  const ta=h('textarea',{class:'fld',rows:10,placeholder:'Un término por línea. Puedes añadir una nota tras dos puntos.\nEj.:\nAstúrica\nla boca: así llama el narrador a la mina\nSantos Rúa'});
  ta.value=S.p.glossary||'';
  const auto=S.items.filter(i=>!i.trashed&&i.section==='fi'&&i.kind==='text'&&i.tpl&&i.title&&i.title.trim()).map(i=>i.title.trim());
  modal('Glosario del proyecto',h('div',{},
    h('p',{class:'hint'},'Nombres propios, lugares inventados, regionalismos y palabras que escribes a propósito de una forma. La revisión con IA no los «corregirá» y el análisis de estilo no los contará como repeticiones.'),
    ta,
    auto.length?h('p',{class:'hint'},'Además se respetan automáticamente los nombres de tus fichas: '+auto.slice(0,12).join(', ')+(auto.length>12?'…':'')+'.'):null),
    [{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{S.p.glossary=ta.value.trim();await touchProject();toast('Glosario guardado')}}]);
}

/* ---------- análisis ---------- */
const STOP=new Set(('entonces porque cuando donde siempre también todavía aunque mientras después antes hacia desde hasta sobre cuanto estaba estaban había habían tenía tenían hacía decía ahora nunca nadie todos todas cada otros otras mismo misma quien cuál cómo estos estas ellos ellas hubo sería podía podían quería sabía tiene tienen puede pueden hacer estar haber algo alguien tanto tanta mucho mucha muchos muchas pocos pocas aquel aquella aquello ninguno ninguna esto esta suyo suya cosas quizá quizás tampoco además durante según contra entre bajo sino pues').split(/\s+/));
const TICS=['de repente','de pronto','en ese momento','en ese instante','de golpe','como si','un poco','bastante','realmente','básicamente','simplemente','obviamente','evidentemente','literalmente','de alguna manera','de alguna forma','empezó a','comenzó a','se puso a','cosa','cosas','algo así','una especie de','por así decirlo','en cierto modo','en cierta manera'];
const CATS={
  rep:{label:'Repeticiones cercanas',tip:'La misma palabra a poca distancia.'},
  mente:{label:'Adverbios en -mente',tip:'Muchos adverbios en -mente cargan el estilo.'},
  ger:{label:'Gerundios seguidos',tip:'Varios gerundios en el mismo párrafo.'},
  long:{label:'Frases muy largas',tip:'Más de 45 palabras sin punto.'},
  tic:{label:'Muletillas y palabras vagas',tip:'Expresiones que suelen sobrar.'},
  que:{label:'Exceso de «que»',tip:'Cuatro o más «que» en una frase.'},
  ini:{label:'Inicios repetidos',tip:'Tres frases seguidas que empiezan igual.'},
  tipo:{label:'Tipografía',tip:'Espacios, comillas y puntuación pegada.'}
};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function syllables(w){
  w=w.toLowerCase();let n=0,prev='';
  const strong='aeoáéó',weak='iuü',wk='íú';
  for(let i=0;i<w.length;i++){
    const c=w[i];
    if(!/[aeiouáéíóúü]/.test(c)){prev='';continue}
    if(prev&&((strong.includes(prev)&&weak.includes(c))||(weak.includes(prev)&&(strong.includes(c)||weak.includes(c))))){prev=c;continue}
    n++;prev=c;
  }
  return Math.max(1,n);
}
function analyzeStyle(){
  const blocks=edBlocks(),prot=new Set(protectedTerms().flatMap(t=>t.split(/\s+/)).map(norm));
  const items=[];const add=(cat,spans,msg)=>items.push({cat,spans,msg});
  const words=[];let nWords=0,nSent=0,syl=0,longest=0;
  const info=[];
  blocks.forEach((b,bi)=>{
    const text=b.textContent.replace(/ /g,' ');
    info.push(text);
    if(!text.trim())return;
    /* palabras */
    const re=/\p{L}+/gu;let m;const bw=[];
    while(m=re.exec(text)){
      const w=m[0],s=m.index,e=s+w.length;
      const before=text.slice(0,s).trimEnd(),sentStart=!before||/[.!?…—«"“¿¡:]$/.test(before);
      const cap=w[0]!==w[0].toLowerCase()&&w.slice(1)===w.slice(1).toLowerCase();
      bw.push({w,n:norm(w),s,e,bi,cap:cap&&!sentStart,pos:nWords++});
      syl+=syllables(w);
    }
    bw.forEach(x=>words.push(x));
    /* frases */
    const sents=[];const sr=/[^.!?…]+[.!?…]*["»”)]*/g;let sm;
    while(sm=sr.exec(text)){
      const t=sm[0];if(!/\p{L}/u.test(t))continue;
      const ws=bw.filter(x=>x.s>=sm.index&&x.e<=sm.index+t.length);
      sents.push({s:sm.index,e:sm.index+t.length,ws,t});
      nSent++;
    }
    for(const st of sents){
      longest=Math.max(longest,st.ws.length);
      if(st.ws.length>45){
        const a=st.s+(st.t.length-st.t.trimStart().length);
        add('long',[{b:bi,s:a,e:st.e}],st.ws.length+' palabras');
      }
      const q=st.ws.filter(x=>x.n==='que');
      if(q.length>=4)add('que',q.map(x=>({b:bi,s:x.s,e:x.e})),q.length+' «que» en una frase');
    }
    /* inicios repetidos */
    let run=[];
    const flushRun=()=>{if(run.length>=3)add('ini',run.map(x=>({b:bi,s:x.s,e:x.e})),'«'+run[0].w+'» ×'+run.length);run=[]};
    for(const st of sents){
      const f=st.ws[0];
      if(!f||/^\s*[—-]/.test(st.t)||f.n.length<2){flushRun();continue}
      if(run.length&&run[0].n===f.n)run.push(f);else{flushRun();run=[f]}
    }
    flushRun();
    /* adverbios y gerundios */
    for(const x of bw){
      if(x.n.length>=8&&x.n.endsWith('mente')&&!x.cap)add('mente',[{b:bi,s:x.s,e:x.e}],x.w);
    }
    const ger=bw.filter(x=>/(ando|iendo|yendo)$/.test(x.n)&&x.n.length>=6&&!['cuando','fernando','armando','hernando','orlando','jurando'].includes(x.n)&&!x.cap);
    if(ger.length>=2)add('ger',ger.map(x=>({b:bi,s:x.s,e:x.e})),ger.map(x=>x.w).join(', '));
    /* muletillas */
    const low=text.toLowerCase();
    for(const t of TICS){
      let i=0;const rx=new RegExp('(?<![\\p{L}])'+t.replace(/ /g,'\\s+')+'(?![\\p{L}])','gu');let mm;
      while(mm=rx.exec(low))add('tic',[{b:bi,s:mm.index,e:mm.index+mm[0].length}],t);
    }
    /* tipografía */
    const typ=(rx,msg)=>{let mm;while(mm=rx.exec(text))add('tipo',[{b:bi,s:mm.index,e:mm.index+mm[0].length}],msg)};
    typ(/ {2,}/g,'Espacios dobles');
    typ(/\p{L} [,;:](?=\s|$)/gu,'Espacio antes del signo');
    typ(/\p{L}[,;]\p{L}/gu,'Falta espacio tras el signo');
    typ(/\p{Ll}\.\p{Lu}/gu,'Falta espacio tras el punto');
    typ(/"/g,'Comillas rectas: en español se usan « » o “ ”');
  });
  /* repeticiones: agrupa apariciones a ≤35 palabras */
  const by=new Map();
  for(const x of words){
    if(x.n.length<5||STOP.has(x.n)||prot.has(x.n)||x.cap)continue;
    (by.get(x.n)||by.set(x.n,[]).get(x.n)).push(x);
  }
  for(const [n,list] of by){
    let cl=[list[0]];
    const done=()=>{const need=n.length>=6?2:3;if(cl.length>=need)add('rep',cl.map(x=>({b:x.bi,s:x.s,e:x.e})),'«'+cl[0].w.toLowerCase()+'» ×'+cl.length)};
    for(let i=1;i<list.length;i++){
      if(list[i].pos-list[i-1].pos<=35)cl.push(list[i]);else{done();cl=[list[i]]}
    }
    done();
  }
  items.sort((a,b)=>a.spans[0].b-b.spans[0].b||a.spans[0].s-b.spans[0].s);
  const counts={};for(const k in CATS)counts[k]=0;items.forEach(i=>counts[i.cat]++);
  const ifsz=nWords&&nSent?206.835-62.3*(syl/nWords)-nWords/nSent:null;
  return {items,counts,info,stats:{words:nWords,sents:nSent,avg:nSent?nWords/nSent:0,longest,ifsz}};
}
function ifszLabel(v){
  if(v==null)return '';
  return v<40?'muy difícil':v<55?'algo difícil':v<65?'normal':v<80?'bastante fácil':'muy fácil';
}

/* ---------- resaltado ---------- */
S.lint={cat:null,res:null};
function spanRanges(spans){
  const blocks=edBlocks(),cache=new Map(),out=[];
  for(const sp of spans){
    const b=blocks[sp.b];if(!b)continue;
    if(!cache.has(sp.b))cache.set(sp.b,textNodesOf(b));
    const r=rangeIn(b,sp.s,sp.e,cache.get(sp.b));if(r)out.push(r);
  }
  return out;
}
function refreshHighlights(){
  if(!HL)return;
  const ed=$('#ed');
  if(!ed||!S.p||S.view!=='edit'){['lint','ai','mark'].forEach(Hl.clear);return}
  const side=S.ui.side;
  if(side==='style'&&S.lint.res&&S.lint.cat){
    const spans=S.lint.res.items.filter(i=>i.cat===S.lint.cat).flatMap(i=>i.spans);
    Hl.set('lint',spanRanges(spans));
  }else Hl.clear('lint');
  if(side==='claude'&&S.ai.item===S.sel&&S.ai.results.length){
    Hl.set('ai',S.ai.results.map(r=>findRange(r.original)).filter(Boolean));
  }else Hl.clear('ai');
  if(typeof paintMarks==='function')paintMarks();
}
const onTextChanged=debounce(()=>{
  if(S.ui.side==='style'&&S.view==='edit')renderSide();
  else refreshHighlights();
},900);

/* ---------- panel «Estilo» ---------- */
function renderStyle(el){
  el.append(sideHead('Análisis de estilo'));
  const pad=h('div',{class:'pad'});el.append(pad);
  if(!$('#ed')||S.view!=='edit'){pad.append(h('p',{},'Abre una escena en la vista de texto para analizarla.'));return}
  const R=analyzeStyle();S.lint.res=R;
  const st=R.stats;
  if(!st.words){pad.append(h('p',{class:'hint'},'La escena está vacía.'));return}
  if(!S.lint.cat||!R.counts[S.lint.cat])S.lint.cat=Object.keys(CATS).find(k=>R.counts[k])||null;
  pad.append(
    h('div',{class:'lstats'},
      h('div',{},h('b',{},nf(st.words)),h('small',{},'palabras')),
      h('div',{},h('b',{},nf(st.sents)),h('small',{},'frases')),
      h('div',{},h('b',{},st.avg.toFixed(1).replace('.',',')),h('small',{},'pal./frase'))),
    st.ifsz!=null?h('p',{class:'hint'},'Legibilidad (Szigriszt-Pazos): '+Math.round(st.ifsz)+' · '+ifszLabel(st.ifsz)+'. En literatura no hay una cifra «buena»: sirve para comparar escenas.'):null,
    h('p',{class:'hint'},'Es un análisis automático, sin IA y sin enviar nada: señala posibles problemas, tú decides. '+(HL?'':'Tu navegador no puede resaltar en el texto; usa «Ver».')));
  const total=Object.values(R.counts).reduce((a,b)=>a+b,0);
  if(!total){pad.append(h('p',{class:'aimsg'},'No he encontrado nada llamativo.'));return}
  const list=h('div',{class:'lcats'});
  for(const k of Object.keys(CATS)){
    if(!R.counts[k])continue;
    list.append(h('button',{class:'lcat'+(S.lint.cat===k?' on':''),title:CATS[k].tip,onclick:()=>{S.lint.cat=S.lint.cat===k?null:k;renderSide()}},
      h('span',{},CATS[k].label),h('em',{},String(R.counts[k]))));
    if(S.lint.cat===k){
      const ul=h('div',{class:'litems'});
      R.items.filter(i=>i.cat===k).slice(0,120).forEach(i=>{
        const sp=i.spans[0],ctx=R.info[sp.b]||'';
        const a=Math.max(0,sp.s-26),z=Math.min(ctx.length,sp.e+26);
        ul.append(h('button',{class:'litem',onclick:()=>gotoSpan(i)},
          h('span',{class:'lctx'},(a>0?'…':'')+ctx.slice(a,sp.s),h('mark',{},ctx.slice(sp.s,Math.min(sp.e,sp.s+80))),ctx.slice(sp.e,z)+(z<ctx.length?'…':'')),
          h('small',{},i.msg)));
      });
      list.append(ul);
    }
  }
  pad.append(list);
  pad.append(h('button',{class:'btn sm',style:'margin-top:12px',onclick:openGlossary},'Glosario del proyecto…'));
}
function gotoSpan(it){
  const rs=spanRanges([it.spans[0]]);if(!rs.length)return;
  if(!wide()){S.ui.side='';render({keepCenter:true})}
  selectRange(rs[0]);
}

/* ---------- lectura en voz alta ---------- */
const TTS={
  ok:'speechSynthesis' in window&&typeof SpeechSynthesisUtterance==='function',
  on:false,paused:false,segs:[],i:0,rate:1,
  voice(){
    const vs=speechSynthesis.getVoices();
    return vs.find(v=>/^es[-_]ES/i.test(v.lang))||vs.find(v=>/^es/i.test(v.lang))||null;
  },
  build(fromBlock){
    const blocks=edBlocks(),segs=[];
    blocks.forEach((b,bi)=>{
      if(bi<fromBlock)return;
      const text=b.textContent.replace(/ /g,' ');
      const sr=/[^.!?…]+[.!?…]*["»”)]*\s*/g;let m;
      while(m=sr.exec(text)){
        const t=m[0].trim();if(!/\p{L}|\d/u.test(t))continue;
        segs.push({bi,s:m.index,e:m.index+m[0].length-(m[0].length-m[0].trimEnd().length),t:t.replace(/^[—-]\s*/,'')});
      }
    });
    return segs;
  },
  start(){
    if(!this.ok){toast('Tu navegador no puede leer en voz alta');return}
    const ed=$('#ed');if(!ed||S.view!=='edit'){toast('Abre una escena para leerla');return}
    this.stop(true);
    let from=0;
    const sel=getSelection();
    if(sel&&sel.rangeCount&&ed.contains(sel.anchorNode)){
      const blocks=edBlocks();let n=sel.anchorNode;
      while(n&&n!==ed){const k=blocks.indexOf(n);if(k>=0){from=k;break}n=n.parentNode}
    }
    this.segs=this.build(from);
    if(!this.segs.length){toast('No hay texto que leer');return}
    this.rate=Pref.get('ttsRate',1);this.item=S.sel;
    this.on=true;this.paused=false;this.i=0;
    this.bar();this.say();
  },
  say(){
    if(!this.on)return;
    if(this.i>=this.segs.length||S.sel!==this.item||!$('#ed'))return this.stop();
    const sg=this.segs[this.i],u=new SpeechSynthesisUtterance(sg.t);
    u.lang='es-ES';u.rate=this.rate;const v=this.voice();if(v)u.voice=v;
    u.onstart=()=>{
      const b=edBlocks()[sg.bi];
      if(b){const r=rangeIn(b,sg.s,sg.e);if(r){Hl.set('tts',[r]);const el=b;el.scrollIntoView({block:'center',behavior:'smooth'})}}
    };
    const next=()=>{if(this.on&&this._u===u){this.i++;this.say()}};
    u.onend=next;u.onerror=e=>{if(e&&(e.error==='canceled'||e.error==='interrupted'))return;next()};
    this._u=u;speechSynthesis.speak(u);
  },
  pause(){if(!this.on)return;if(this.paused){speechSynthesis.resume();this.paused=false}else{speechSynthesis.pause();this.paused=true}this.bar()},
  stop(silent){
    this.on=false;this.paused=false;this._u=null;
    try{speechSynthesis.cancel()}catch(e){}
    Hl.clear('tts');
    const b=$('#ttsbar');if(b)b.remove();
  },
  skip(d){if(!this.on)return;this.i=Math.max(0,Math.min(this.segs.length-1,this.i+d));this._u=null;speechSynthesis.cancel();this.paused=false;this.say();this.bar()},
  bar(){
    let b=$('#ttsbar');
    if(!b){b=h('div',{id:'ttsbar',class:'ttsbar',role:'group','aria-label':'Lectura en voz alta'});document.body.append(b)}
    b.innerHTML='';
    const rate=h('select',{'aria-label':'Velocidad',onchange:e=>{this.rate=+e.target.value;Pref.set('ttsRate',this.rate);this.skip(0)}},
      [0.8,0.9,1,1.15,1.3,1.5].map(v=>h('option',{value:v},v+'×')));
    rate.value=String(this.rate);
    b.append(h('span',{class:'ttsl'},'Leyendo'),
      iconBtn('left','Frase anterior',()=>this.skip(-1),'ib sm'),
      iconBtn(this.paused?'play':'pause',this.paused?'Continuar':'Pausar',()=>this.pause(),'ib sm'),
      iconBtn('right','Frase siguiente',()=>this.skip(1),'ib sm'),
      rate,
      iconBtn('stop','Parar',()=>this.stop(),'ib sm'));
  }
};
addEventListener('pagehide',()=>{if(TTS.ok)try{speechSynthesis.cancel()}catch(e){}});
