'use strict';
/* Escribir mejor: modo máquina de escribir y atenuado, marcas en el texto, panel de consulta (vista dividida) y dictado */

/* ---------- máquina de escribir y atenuado (solo en modo concentración) ---------- */
let _mouseDown=false;
addEventListener('pointerdown',()=>{_mouseDown=true},true);
addEventListener('pointerup',()=>{_mouseDown=false},true);
function currentBlock(){
  const ed=$('#ed'),s=getSelection();if(!ed||!s||!s.rangeCount||!ed.contains(s.anchorNode))return null;
  const bl=edBlocks();let n=s.anchorNode;
  while(n&&n!==ed){const k=bl.indexOf(n);if(k>=0)return bl[k];n=n.parentNode}
  return null;
}
function focusAssist(typing){
  const ed=$('#ed');
  const on=S.ui.focus&&ed&&S.view==='edit';
  document.body.classList.toggle('tw',!!(on&&Pref.get('typewriter',false)));
  if(!on){Hl.clear('dim');return}
  if(Pref.get('dim',false)){
    const cur=currentBlock(),rs=[];
    for(const b of edBlocks()){
      if(b===cur||!b.textContent.trim())continue;
      const r=document.createRange();r.selectNodeContents(b);rs.push(r);
    }
    Hl.set('dim',rs);
  }else Hl.clear('dim');
  if(Pref.get('typewriter',false)&&!_mouseDown){
    const s=getSelection();
    if(s&&s.rangeCount&&ed.contains(s.anchorNode)){
      const r=s.getRangeAt(0).cloneRange();r.collapse(false);
      let rect=r.getClientRects()[0];
      if(!rect){const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;rect=el&&el.getBoundingClientRect()}
      const c=$('#center');
      if(rect&&c){
        const cr=c.getBoundingClientRect(),delta=rect.top-(cr.top+cr.height*0.42);
        if(Math.abs(delta)>24)c.scrollTop+=delta;
      }
    }
  }
}
document.addEventListener('selectionchange',()=>{if(S.ui.focus)requestAnimationFrame(()=>focusAssist())});

/* ---------- marcas (comentarios anclados al texto) ---------- */
function occIndex(range,q){
  for(let k=0;k<50;k++){
    const r=findRange(q,k);if(!r)break;
    if(r.compareBoundaryPoints(Range.START_TO_START,range)===0)return k;
  }
  return 0;
}
async function addMark(){
  const ed=$('#ed'),it=byId(S.sel);if(!ed||!it)return;
  const s=getSelection();
  if(!s||!s.rangeCount||s.isCollapsed||!ed.contains(s.anchorNode)){toast('Selecciona primero el fragmento que quieres marcar');return}
  const range=s.getRangeAt(0).cloneRange();
  const q=s.toString().replace(/\s+/g,' ').trim().slice(0,160);
  if(!q)return;
  const occ=occIndex(range,q);
  const note=await askText('Marca','','Qué quieres recordar o cambiar aquí…',true);
  if(note==null)return;
  (it.marks=it.marks||[]).push({id:uid(),q,occ,note,done:false,t:Date.now()});
  await saveItem(it);
  toast('Marca añadida');
  if(S.ui.side==='marks')renderSide();else paintMarks();
}
function paintMarks(){
  const it=byId(S.sel);
  if(!$('#ed')||!it||S.view!=='edit'||!(it.marks||[]).length){Hl.clear('mark');return}
  Hl.set('mark',it.marks.filter(m=>!m.done).map(m=>findRange(m.q,m.occ||0)||findRange(m.q,0)).filter(Boolean));
}
async function gotoMark(it,m){
  if(S.sel!==it.id){await flushSave();S.sel=it.id;Pref.set('sel_'+S.p.id,it.id);S.view='edit';if(!wide())S.ui.side='';render({keepCenter:false})}
  else if(S.view!=='edit'){S.view='edit';render()}
  setTimeout(()=>{
    const r=findRange(m.q,m.occ||0)||findRange(m.q,0);
    if(r)selectRange(r);else toast('Ese fragmento ya no está en la escena');
  },80);
}
function renderMarks(el){
  el.append(sideHead('Marcas'));
  const pad=h('div',{class:'pad'});el.append(pad);
  const cur=byId(S.sel);
  pad.append(h('button',{class:'btn pri',style:'width:100%',onclick:addMark},'Marcar el texto seleccionado'),
    h('p',{class:'hint'},'Selecciona un fragmento y añade un recordatorio. Las marcas pendientes se resaltan en amarillo en la escena.'));
  const all=S.items.filter(i=>!i.trashed&&i.section==='ms'&&(i.marks||[]).length);
  const show=S.mk&&S.mk.done;
  const ctl=h('div',{class:'segc',style:'margin:6px 0'},
    [['pend','Pendientes'],['done','Hechas']].map(([v,l])=>h('button',{class:'sg'+((show?'done':'pend')===v?' on':''),onclick:()=>{S.mk={done:v==='done'};renderSide()}},l)));
  pad.append(ctl);
  let n=0;
  for(const it of treeOrder('ms').map(x=>x.it).filter(i=>all.includes(i))){
    const ms=it.marks.filter(m=>!!m.done===!!show);
    if(!ms.length)continue;
    pad.append(h('div',{class:'mkh'+(it===cur?' cur':'')},h('span',{html:ico('file',13)}),it.title||'Sin título'));
    for(const m of ms){
      n++;
      pad.append(h('div',{class:'mk'+(m.done?' done':'')},
        h('button',{class:'mkq',onclick:()=>gotoMark(it,m)},'«'+m.q+'»'),
        h('div',{class:'mkn'},m.note||'(sin nota)'),
        h('div',{class:'mka'},
          h('button',{class:'btn sm',onclick:async()=>{m.done=!m.done;await saveItem(it);renderSide()}},m.done?'Reabrir':'Hecho'),
          h('button',{class:'btn sm',onclick:async()=>{const t=await askText('Editar marca',m.note,'',true);if(t==null)return;m.note=t;await saveItem(it);renderSide()}},'Editar'),
          h('button',{class:'btn sm',onclick:async()=>{it.marks=it.marks.filter(x=>x!==m);await saveItem(it);renderSide()}},'Borrar'))));
    }
  }
  if(!n)pad.append(h('p',{class:'hint'},show?'Aún no has terminado ninguna marca.':'No hay marcas pendientes. Buen trabajo.'));
}

/* ---------- consulta: ver una ficha o una escena mientras escribes ---------- */
function renderRef(el){
  el.append(sideHead('Consulta'));
  const pad=h('div',{class:'pad'});el.append(pad);
  const cur=byId(S.sel);
  const fichas=S.items.filter(i=>!i.trashed&&i.section==='fi'&&i.kind==='text');
  const escenas=treeOrder('ms').map(x=>x.it).filter(i=>i.kind==='text'&&i.id!==S.sel);
  const linked=cur&&cur.section==='ms'?linkedOf(cur).filter(x=>x.kind==='text'):[];
  let id=Pref.get('ref_'+S.p.id,null);
  if(!id||!byId(id)||byId(id).trashed||id===S.sel)id=(linked[0]||fichas[0]||escenas[0]||{}).id||null;
  if(!id){pad.append(h('p',{},'Crea alguna ficha de personaje o lugar para poder consultarla aquí mientras escribes.'));return}
  const sel=h('select',{class:'fld',onchange:e=>{Pref.set('ref_'+S.p.id,e.target.value);renderSide()},'aria-label':'Qué consultar'},
    fichas.length?h('optgroup',{label:'Fichas'},fichas.map(f=>h('option',{value:f.id},(TPL[f.tpl]?TPL[f.tpl].label+' · ':'')+(f.title||'Sin título')))):null,
    escenas.length?h('optgroup',{label:'Escenas'},escenas.map(f=>h('option',{value:f.id},(f.title||'Sin título')))):null);
  sel.value=id;
  pad.append(sel);
  if(linked.length>1)pad.append(h('div',{class:'chips',style:'margin:8px 0'},linked.map(f=>h('button',{class:'chip sc'+(f.id===id?' on':''),onclick:()=>{Pref.set('ref_'+S.p.id,f.id);renderSide()}},f.title||'Sin título'))));
  const it=byId(id);
  pad.append(h('div',{class:'refbody'},
    it.section==='fi'&&it.tpl&&TPL[it.tpl]?[h('h3',{class:'refh'},it.title||'Sin título'),sheetView(it)]
    :[h('h3',{class:'refh'},it.title||'Sin título'),it.synopsis?h('p',{class:'hint'},it.synopsis):null,h('div',{class:'reftext',html:cleanHtml(it.html||'')||'<p><em>Vacía</em></p>'})]),
    h('div',{class:'bk-row'},h('button',{class:'btn sm',onclick:()=>{flushSave();S.sel=it.id;S.view='edit';S.ui.side='';render()}},'Abrir en el editor')));
}

/* recuerda dónde estaba el cursor para poder volver tras un diálogo */
let _lastRange=null;
document.addEventListener('selectionchange',()=>{
  const ed=$('#ed'),s=getSelection();
  if(ed&&s&&s.rangeCount&&ed.contains(s.anchorNode))_lastRange=s.getRangeAt(0).cloneRange();
});
function restoreCaret(){
  const ed=$('#ed');if(!ed)return;ed.focus();
  const s=getSelection();
  if(s.rangeCount&&ed.contains(s.anchorNode))return;
  s.removeAllRanges();
  if(_lastRange&&ed.contains(_lastRange.startContainer)){s.addRange(_lastRange);return}
  const r=document.createRange();r.selectNodeContents(ed);r.collapse(false);s.addRange(r);
}

/* ---------- dictado por voz ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const Dict={
  ok:!!SR,on:false,rec:null,interim:'',
  fix(t){
    let s=' '+t.trim()+' ';
    const R=[[/(?<=\s)punto baja de línea(?=[\s.,;:!?…»”)\n])/gi,'.\n'],[/(?<=\s)punto y aparte(?=[\s.,;:!?…»”)\n])/gi,'.\n\n'],[/(?<=\s)punto y seguido(?=[\s.,;:!?…»”)\n])/gi,'. '],[/(?<=\s)punto y coma(?=[\s.,;:!?…»”)\n])/gi,'; '],[/(?<=\s)dos puntos(?=[\s.,;:!?…»”)\n])/gi,': '],[/(?<=\s)puntos suspensivos(?=[\s.,;:!?…»”)\n])/gi,'… '],
      [/(?<=\s)gu[ií]on de diálogo(?=[\s.,;:!?…»”)\n])/gi,'\n—'],[/(?<=\s)gu[ií]on largo(?=[\s.,;:!?…»”)\n])/gi,' — '],[/(?<=\s)nuevo párrafo(?=[\s.,;:!?…»”)\n])/gi,'\n\n'],[/(?<=\s)baja de línea(?=[\s.,;:!?…»”)\n])/gi,'\n'],[/(?<=\s)nueva línea(?=[\s.,;:!?…»”)\n])/gi,'\n'],
      [/(?<=\s)abrir interrogación(?=[\s.,;:!?…»”)\n])/gi,' ¿'],[/(?<=\s)cerrar interrogación(?=[\s.,;:!?…»”)\n])/gi,'? '],[/(?<=\s)abrir exclamación(?=[\s.,;:!?…»”)\n])/gi,' ¡'],[/(?<=\s)cerrar exclamación(?=[\s.,;:!?…»”)\n])/gi,'! '],
      [/(?<=\s)abrir comillas latinas(?=[\s.,;:!?…»”)\n])/gi,' «'],[/(?<=\s)cerrar comillas latinas(?=[\s.,;:!?…»”)\n])/gi,'» '],[/(?<=\s)abrir comillas inglesas(?=[\s.,;:!?…»”)\n])/gi,' “'],[/(?<=\s)cerrar comillas inglesas(?=[\s.,;:!?…»”)\n])/gi,'” '],
      [/(?<=\s)abrir comillas(?=[\s.,;:!?…»”)\n])/gi,' «'],[/(?<=\s)cerrar comillas(?=[\s.,;:!?…»”)\n])/gi,'» '],[/(?<=\s)abrir paréntesis(?=[\s.,;:!?…»”)\n])/gi,' ('],[/(?<=\s)cerrar paréntesis(?=[\s.,;:!?…»”)\n])/gi,') '],[/(?<=\s)paréntesis(?=[\s.,;:!?…»”)\n])/gi,' ('],
      [/(?<=\s)mayúscula(?=[\s.,;:!?…»”)\n])/gi,'\u0001'],[/(?<=\s)espacio(?=[\s.,;:!?…»”)\n])/gi,'  '],[/(?<=\s)coma(?=[\s.,;:!?…»”)\n])/gi,', '],[/(?<=\s)punto(?=[\s.,;:!?…»”)\n])/gi,'. ']];
    if(Pref.get('dictPunct',true))for(const [a,b] of R)s=s.replace(a,b);
    s=s.replace(/\u0001\s*(\p{L})/gu,(m,b)=>' '+b.toUpperCase());
    return s.replace(/ +([,.;:!?…»”)])/g,'$1').replace(/([¿¡«“(]) +/g,'$1').replace(/ *\n */g,'\n').replace(/\n\n—/g,'\n—').replace(/^ +/,'');
  },
  insert(raw){
    const ed=$('#ed');if(!ed)return;restoreCaret();
    let t=this.fix(raw);if(!t.trim()&&!/\n/.test(t))return;
    const blk=currentBlock(),s=getSelection();
    let pre='';
    if(blk&&s.rangeCount){const r=s.getRangeAt(0).cloneRange();r.selectNodeContents(blk);r.setEnd(s.anchorNode,s.anchorOffset);pre=r.toString()}
    const startCap=!pre.trim()||/[.!?…]\s*$/.test(pre)||/[.!?…]\s*$/.test(pre.trimEnd());
    if(pre&&!/\s$/.test(pre)&&!/^[,.;:!?…»]/.test(t)&&!/[¿¡«—]$/.test(pre))t=' '+t;
    if(startCap)t=t.replace(/^(\s*)(\p{L})/u,(m,a,b)=>a+b.toUpperCase());
    t=t.replace(/([.!?…]\s+|\n—?|\n[¿¡«“])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase());
    t.split('\n').forEach((ln,i)=>{if(i>0)document.execCommand('insertParagraph');if(ln)document.execCommand('insertText',false,ln)});
  },
  async start(){
    if(!this.ok){toast('Tu navegador no ofrece dictado. Prueba con Chrome o Edge');return}
    if(!$('#ed')||S.view!=='edit'){toast('Abre una escena para dictar');return}
    if(!Pref.get('dictok',false)){
      if(!await ask('El dictado lo hace el servicio de voz de tu navegador: en Chrome y Edge el audio se envía a Google o Microsoft para convertirlo en texto. Entrelíneas no guarda el audio. ¿Quieres usarlo?','Usar dictado'))return;
      Pref.set('dictok',true);
    }
    const rec=new SR();rec.lang='es-ES';rec.continuous=true;rec.interimResults=true;
    rec.onresult=e=>{
      let fin='',tmp='';
      for(let i=e.resultIndex;i<e.results.length;i++){
        const r=e.results[i];if(r.isFinal)fin+=r[0].transcript;else tmp+=r[0].transcript;
      }
      if(fin)this.insert(fin);
      this.interim=tmp;this.bar();
    };
    rec.onerror=e=>{
      if(e.error==='no-speech'||e.error==='aborted')return;
      if(e.error==='not-allowed'||e.error==='service-not-allowed'){toast('No hay permiso para usar el micrófono');this.stop()}
      else if(e.error==='network'){toast('El dictado necesita conexión a internet');this.stop()}
    };
    rec.onend=()=>{if(this.on){try{rec.start()}catch(e){this.stop()}}};
    this.rec=rec;this.on=true;this.interim='';
    try{rec.start()}catch(e){this.on=false;toast('No se pudo iniciar el micrófono');return}
    this.bar();this.mark();
  },
  stop(){
    this.on=false;try{this.rec&&this.rec.stop()}catch(e){}this.rec=null;
    const b=$('#dictbar');if(b)b.remove();this.mark();
  },
  toggle(){this.on?this.stop():this.start()},
  mark(){const b=$('.tb[title^="Dictar"]');if(b)b.classList.toggle('rec',this.on)},
  bar(){
    let b=$('#dictbar');
    if(!b){b=h('div',{id:'dictbar',class:'ttsbar dict',role:'status'});document.body.append(b)}
    b.innerHTML='';
    b.append(h('span',{class:'recdot'}),h('span',{class:'ttsl'},'Dictando'),
      h('span',{class:'dtmp'},this.interim||'habla con normalidad; di «punto» o «coma» para puntuar'),
      iconBtn('stop','Parar el dictado',()=>this.stop(),'ib sm'));
  }
};
addEventListener('pagehide',()=>Dict.stop());
