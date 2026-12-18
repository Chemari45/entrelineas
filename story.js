'use strict';
/* Mapa de relaciones entre personajes y línea temporal */

const REL_TYPES={
  familia:{n:'Familia',c:'#b0663e',d:''},
  pareja:{n:'Pareja',c:'#c0457a',d:''},
  amistad:{n:'Amistad',c:'#4f8a5b',d:''},
  rivalidad:{n:'Rivalidad',c:'#c28a1e',d:'7 4'},
  conflicto:{n:'Conflicto',c:'#b3372f',d:'7 4'},
  mentor:{n:'Mentoría',c:'#4a6fa5',d:''},
  trabajo:{n:'Trabajo',c:'#6b6f7a',d:'2 4'},
  secreto:{n:'Secreto',c:'#7a52a3',d:'2 4'},
  otro:{n:'Otra',c:'#8a7f6a',d:''}
};
const SVGNS='http://www.w3.org/2000/svg';
const sv=(tag,attrs={},...kids)=>{const e=document.createElementNS(SVGNS,tag);for(const k in attrs)if(attrs[k]!=null)e.setAttribute(k,attrs[k]);kids.forEach(c=>c!=null&&e.append(c));return e};

const fichasAll=()=>S.items.filter(i=>i.section==='fi'&&i.kind==='text'&&!i.trashed);
function relList(){const ok=new Set(fichasAll().map(i=>i.id));return(S.p.rels||[]).filter(r=>ok.has(r.a)&&ok.has(r.b))}
function relNodes(){const used=new Set(relList().flatMap(r=>[r.a,r.b]));return fichasAll().filter(i=>i.tpl==='character'||used.has(i.id))}

const RW=1000,RH=620;
function relLayout(nodes,rels){
  const pos=S.p.relPos||(S.p.relPos={});
  const fresh=nodes.filter(n=>!pos[n.id]);
  if(!fresh.length)return pos;
  nodes.forEach((n,i)=>{if(!pos[n.id]){const a=i/nodes.length*Math.PI*2-Math.PI/2;pos[n.id]={x:RW/2+Math.cos(a)*RW*.36,y:RH/2+Math.sin(a)*RH*.34}}});
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  for(let k=0;k<140;k++){
    for(const n of fresh){
      const p=pos[n.id];let fx=0,fy=0;
      for(const m of nodes){if(m===n)continue;const q=pos[m.id];const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy)||1;const f=45000/(d*d);fx+=dx/d*f;fy+=dy/d*f}
      for(const r of rels){const o=r.a===n.id?r.b:r.b===n.id?r.a:null;if(!o||!pos[o])continue;const q=pos[o];const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1;fx+=dx/d*(d-(250+nodes.length*10))*.03;fy+=dy/d*(d-(250+nodes.length*10))*.03}
      fx+=(RW/2-p.x)*.003;fy+=(RH/2-p.y)*.003;
      p.x=clamp(p.x+clamp(fx,-14,14),70,RW-70);p.y=clamp(p.y+clamp(fy,-14,14),60,RH-70);
    }
  }
  return pos;
}

function renderRel(box){
  const nodes=relNodes(),rels=relList();
  const fichasNew=nodes.some(n=>!(S.p.relPos&&S.p.relPos[n.id]));
  const pos=relLayout(nodes,rels);
  if(nodes.length&&fichasNew)touchProject();
  S.ui.relHide=S.ui.relHide||{};
  if(S.relSel&&!nodes.find(n=>n.id===S.relSel))S.relSel=null;
  const head=h('div',{class:'vh'},h('h2',{},h('small',{},'Personajes'),'Mapa de relaciones'),
    h('div',{class:'vact'},
      h('button',{class:'btn pri sm',onclick:()=>relDialog(null,S.relSel)},h('span',{html:ico('plus',14)}),' Relación'),
      h('button',{class:'btn sm',title:'Recoloca los personajes automáticamente',onclick:()=>{S.p.relPos={};touchProject();render()}},'Reordenar')));
  box.append(head);
  if(!nodes.length){
    box.append(h('div',{class:'empty'},h('p',{},'Aquí se dibujan las relaciones entre tus personajes.'),
      h('p',{class:'hint'},'Crea fichas de personaje en el Tablero (carpeta Fichas) y vuelve.'),
      h('button',{class:'btn',onclick:()=>{S.view='board';render()}},'Ir al Tablero')));
    return;
  }
  const layout=h('div',{class:'relw'});
  const svg=sv('svg',{viewBox:`0 0 ${RW} ${RH}`,class:'relsvg',role:'img','aria-label':'Mapa de relaciones'});
  const gE=sv('g'),gN=sv('g');svg.append(gE,gN);
  const panel=h('aside',{class:'relp'});
  layout.append(h('div',{class:'relcv'},svg),panel);
  box.append(layout);

  const nameOf=id=>{const it=byId(id);return it?it.title||'Sin título':'?'};
  const nodeEls={};
  const visible=r=>!S.ui.relHide[r.type];

  function drawEdges(){
    gE.innerHTML='';
    const seen={};
    for(const r of rels){
      if(!visible(r))continue;
      const A=pos[r.a],B=pos[r.b];if(!A||!B)continue;
      const key=[r.a,r.b].sort().join('|');const idx=seen[key]=(seen[key]||0)+1;
      const total=rels.filter(q=>visible(q)&&[q.a,q.b].sort().join('|')===key).length;
      const off=(idx-(total+1)/2)*56;
      const dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy)||1;
      const cx=(A.x+B.x)/2-dy/d*off,cy=(A.y+B.y)/2+dx/d*off;
      const T=REL_TYPES[r.type]||REL_TYPES.otro;
      const dim=S.relSel&&r.a!==S.relSel&&r.b!==S.relSel;
      const g=sv('g',{class:'rl'+(dim?' dim':''),tabindex:0,role:'button','aria-label':`${nameOf(r.a)} y ${nameOf(r.b)}: ${T.n}`});
      g.append(sv('path',{d:`M${A.x},${A.y} Q${cx},${cy} ${B.x},${B.y}`,fill:'none',stroke:T.c,'stroke-width':3,'stroke-dasharray':T.d||null,'stroke-linecap':'round'}),
        sv('path',{d:`M${A.x},${A.y} Q${cx},${cy} ${B.x},${B.y}`,fill:'none',stroke:'transparent','stroke-width':16}));
      const tt=total>1?(idx%2?.42:.58):.5,lx=(1-tt)*(1-tt)*A.x+2*tt*(1-tt)*cx+tt*tt*B.x,ly=(1-tt)*(1-tt)*A.y+2*tt*(1-tt)*cy+tt*tt*B.y;
      const txt=T.n+(r.note?': '+(r.note.length>16?r.note.slice(0,15)+'…':r.note):'');
      const t=sv('text',{x:lx,y:ly+4,'text-anchor':'middle',class:'rlt',fill:T.c});t.textContent=txt;
      g.append(t);
      if(r.note){const ti=sv('title');ti.textContent=r.note;g.append(ti)}
      g.addEventListener('click',()=>relDialog(r));
      g.addEventListener('keydown',e=>{if(e.key==='Enter')relDialog(r)});
      gE.append(g);
    }
  }
  nodes.forEach((n,i)=>{
    const p=pos[n.id];
    const g=sv('g',{class:'rn'+(S.relSel===n.id?' sel':''),transform:`translate(${p.x},${p.y})`,tabindex:0,role:'button','aria-label':n.title||'Sin título'});
    const cid='rcp'+i;
    g.append(sv('circle',{r:34,class:'rnring'}));
    if(n.img){
      const cp=sv('clipPath',{id:cid},sv('circle',{r:30}));
      const im=sv('image',{href:n.img,x:-30,y:-30,width:60,height:60,'clip-path':`url(#${cid})`,preserveAspectRatio:'xMidYMid slice'});
      g.append(cp,im);
    }else{
      g.append(sv('circle',{r:30,fill:`hsl(${hue(n.title)} 35% 45%)`}));
      const t=sv('text',{y:9,'text-anchor':'middle',class:'rni'});t.textContent=(n.title||'?').trim().charAt(0).toUpperCase();g.append(t);
    }
    const lb=sv('text',{y:56,'text-anchor':'middle',class:'rnl'});lb.textContent=n.title||'Sin título';g.append(lb);
    nodeEls[n.id]=g;gN.append(g);
    let drag=null;
    g.addEventListener('pointerdown',e=>{
      g.setPointerCapture(e.pointerId);
      const m=svg.getScreenCTM().inverse();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(m);
      drag={dx:p.x-q.x,dy:p.y-q.y,moved:false,sx:e.clientX,sy:e.clientY};
    });
    g.addEventListener('pointermove',e=>{
      if(!drag)return;
      if(!drag.moved&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;
      drag.moved=true;
      const m=svg.getScreenCTM().inverse();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(m);
      p.x=Math.min(RW-40,Math.max(40,q.x+drag.dx));p.y=Math.min(RH-50,Math.max(40,q.y+drag.dy));
      g.setAttribute('transform',`translate(${p.x},${p.y})`);drawEdges();
    });
    const up=()=>{
      if(!drag)return;
      if(drag.moved)touchProject();
      else{S.relSel=S.relSel===n.id?null:n.id;renderRelPanelAndMarks()}
      drag=null;
    };
    g.addEventListener('pointerup',up);g.addEventListener('pointercancel',()=>{drag=null});
    g.addEventListener('dblclick',()=>{flushSave();S.sel=n.id;S.view='board';render()});
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();S.relSel=S.relSel===n.id?null:n.id;renderRelPanelAndMarks()}});
  });

  function renderRelPanelAndMarks(){
    for(const id in nodeEls)nodeEls[id].classList.toggle('sel',S.relSel===id);
    drawEdges();drawPanel();
  }
  function drawPanel(){
    panel.innerHTML='';
    const sel=S.relSel&&byId(S.relSel);
    if(sel){
      const mine=rels.filter(r=>r.a===sel.id||r.b===sel.id);
      panel.append(h('div',{class:'rph'},avatar(sel,44),h('div',{},h('b',{},sel.title||'Sin título'),h('div',{class:'hint'},mine.length+(mine.length===1?' relación':' relaciones')))),
        h('div',{class:'rpb'},
          h('button',{class:'btn sm',onclick:()=>{flushSave();S.sel=sel.id;S.view='board';render()}},'Abrir ficha'),
          h('button',{class:'btn sm pri',onclick:()=>relDialog(null,sel.id)},'+ Relación')));
      const ul=h('div',{class:'rpl'});
      mine.forEach(r=>{
        const o=r.a===sel.id?r.b:r.a,T=REL_TYPES[r.type]||REL_TYPES.otro;
        ul.append(h('button',{class:'rpi',onclick:()=>relDialog(r)},
          h('i',{style:`background:${T.c}`}),h('span',{},h('b',{},T.n),' · '+nameOf(o),r.note?h('small',{},r.note):null)));
      });
      if(!mine.length)ul.append(h('p',{class:'hint'},'Sin relaciones todavía.'));
      panel.append(ul);
    }else{
      panel.append(h('p',{class:'hint'},'Pulsa un personaje para ver sus relaciones. Arrástralo para colocarlo; doble clic abre su ficha. Pulsa una línea para editarla.'));
    }
    const lg=h('div',{class:'rleg'},h('div',{class:'lb'},'Tipos (pulsa para ocultar)'));
    const used=new Set(rels.map(r=>r.type));
    for(const k in REL_TYPES){
      if(!used.has(k))continue;
      const T=REL_TYPES[k];
      lg.append(h('button',{class:'rlc'+(S.ui.relHide[k]?' off':''),onclick:()=>{S.ui.relHide[k]=!S.ui.relHide[k];drawEdges();drawPanel()}},
        h('i',{style:`border-top:3px ${T.d?'dashed':'solid'} ${T.c}`}),T.n));
    }
    if(used.size)panel.append(lg);
  }
  drawEdges();drawPanel();
}

function relDialog(rel,preA){
  const chars=fichasAll();
  if(chars.length<2){toast('Necesitas al menos dos fichas para relacionarlas');return}
  const opt=(sel)=>chars.map(c=>h('option',{value:c.id,...(sel===c.id?{selected:''}:{})},(TPL[c.tpl]?TPL[c.tpl].label+' · ':'')+(c.title||'Sin título')));
  const A=h('select',{class:'fld'},opt(rel?rel.a:(preA||chars.find(c=>c.tpl==='character')?.id||chars[0].id)));
  const B=h('select',{class:'fld'},opt(rel?rel.b:(chars.find(c=>c.id!==A.value&&c.tpl==='character')||chars.find(c=>c.id!==A.value)).id));
  const T=h('select',{class:'fld'},Object.entries(REL_TYPES).map(([k,v])=>h('option',{value:k,...((rel?rel.type:'amistad')===k?{selected:''}:{})},v.n)));
  const N=h('input',{class:'fld',value:rel?rel.note||'':'',placeholder:'p. ej. «hija de», «le debe un favor», «se conocieron en la guerra»',maxlength:120});
  const body=h('div',{class:'fgrid'},h('label',{class:'lb'},'Personaje'),A,h('label',{class:'lb'},'Con'),B,h('label',{class:'lb'},'Tipo de relación'),T,h('label',{class:'lb'},'Matiz'),N);
  const btns=[{t:'Cancelar'}];
  if(rel)btns.push({t:'Eliminar',cls:'danger',fn:async()=>{S.p.rels=(S.p.rels||[]).filter(r=>r.id!==rel.id);await touchProject();render()}});
  btns.push({t:'Guardar',cls:'pri',fn:async()=>{
    if(A.value===B.value){toast('Elige dos fichas distintas');return false}
    S.p.rels=S.p.rels||[];
    if(rel){Object.assign(S.p.rels.find(r=>r.id===rel.id),{a:A.value,b:B.value,type:T.value,note:N.value.trim()})}
    else S.p.rels.push({id:uid(),a:A.value,b:B.value,type:T.value,note:N.value.trim()});
    await touchProject();S.relSel=A.value;S.view='rel';render();
  }});
  modal(rel?'Editar relación':'Nueva relación',body,btns);
}

/* ---------- línea temporal ---------- */
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function parseWhen(s){
  s=(s||'').trim();if(!s)return null;
  let m=/^d[ií]a\s*(-?\d+)$/i.exec(s);
  if(m)return {k:'r',v:+m[1],label:'Día '+(+m[1])};
  let y,mo,d;
  if(m=/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/.exec(s)){y=+m[1];mo=m[2]?+m[2]:0;d=m[3]?+m[3]:0}
  else if(m=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s)){d=+m[1];mo=+m[2];y=+m[3]}
  else if(m=/^(\d{1,2})[\/.-](\d{4})$/.exec(s)){mo=+m[1];y=+m[2];d=0}
  else return null;
  if(mo>12||d>31)return null;
  const v=Date.UTC(y,(mo||1)-1,d||1)/864e5;
  return {k:'a',v,label:d?`${d} ${MES[mo-1]} ${y}`:mo?`${MES[mo-1]} ${y}`:String(y)};
}
function gapText(a,b){
  const n=Math.round(b-a);if(n<=0)return '';
  if(n>=730)return '+'+Math.round(n/365)+' años';
  if(n>=60)return '+'+Math.round(n/30.4)+' meses';
  return '+'+n+(n===1?' día':' días');
}
function timeEntries(){
  const out=[];
  const ms=treeOrder('ms').map(x=>x.it||x).filter(i=>i.kind==='text'&&!i.trashed);
  ms.forEach((it,i)=>out.push({type:'scene',id:it.id,it,title:it.title||'Sin título',when:it.when||'',w:parseWhen(it.when),n:i,syn:it.synopsis||'',links:it.links||[]}));
  (S.p.events||[]).forEach((ev,i)=>out.push({type:'event',id:ev.id,ev,title:ev.title||'Hecho sin título',when:ev.when||'',w:parseWhen(ev.when),n:1e6+i,syn:ev.note||'',links:ev.links||[]}));
  return out;
}

function renderTime(box){
  const mode=S.ui.tmode||'chrono',who=S.ui.tchar||'';
  let list=timeEntries();
  if(who)list=list.filter(e=>e.links.includes(who));
  const chars=fichasAll().filter(i=>i.tpl==='character');
  const head=h('div',{class:'vh'},h('h2',{},h('small',{},'Historia'),'Línea temporal'),
    h('div',{class:'vact'},
      h('div',{class:'seg sm'},
        h('button',{class:mode==='chrono'?'on':'',onclick:()=>{S.ui.tmode='chrono';render()}},'Cronológico'),
        h('button',{class:mode==='narr'?'on':'',onclick:()=>{S.ui.tmode='narr';render()}},'Orden del libro')),
      chars.length?h('select',{class:'fld sm','aria-label':'Filtrar por personaje',onchange:e=>{S.ui.tchar=e.target.value;render()}},
        h('option',{value:''},'Todos los personajes'),chars.map(c=>h('option',{value:c.id,...(who===c.id?{selected:''}:{})},c.title||'Sin título'))):null,
      h('button',{class:'btn pri sm',onclick:()=>eventDialog(null)},h('span',{html:ico('plus',14)}),' Hecho')));
  box.append(head);
  const wrap=h('div',{class:'tlw'});
  box.append(wrap);
  if(!list.length){wrap.append(h('div',{class:'empty'},h('p',{},'Aún no hay nada que ordenar.'),h('p',{class:'hint'},'Escribe escenas, o añade hechos que ocurren fuera del libro (la infancia de un personaje, una guerra…).')));return}
  const card=e=>{
    const inp=h('input',{class:'tlin',value:e.when,placeholder:'1934-10-05, 1934 o Día 3','aria-label':'Cuándo ocurre: '+e.title});
    inp.addEventListener('click',ev=>ev.stopPropagation());
    inp.addEventListener('change',async()=>{
      if(inp.value.trim()&&!parseWhen(inp.value))toast('Formato no reconocido: usa 1934-10-05, 10/1934, 1934 o «Día 3». Se guarda como nota.');
      if(e.type==='scene'){e.it.when=inp.value.trim();await saveItem(e.it)}else{e.ev.when=inp.value.trim();await touchProject()}
      render();
    });
    const who=e.links.map(id=>byId(id)).filter(Boolean);
    const c=h('div',{class:'tlc '+e.type,tabindex:0,role:'button',onclick:()=>{if(e.type==='scene'){selectItem(e.id)}else eventDialog(e.ev)},
      onkeydown:ev=>{if(ev.key==='Enter')c.click()}},
      h('div',{class:'tlt'},h('span',{html:ico(e.type==='scene'?'file':'clock',14)}),h('b',{},e.title),e.type==='event'?h('span',{class:'tag'},'Hecho'):null),
      e.syn?h('div',{class:'tls'},e.syn.length>150?e.syn.slice(0,149)+'…':e.syn):null,
      h('div',{class:'tlf'},inp,who.length?h('span',{class:'tlav'},who.slice(0,5).map(x=>avatar(x,20))):null));
    return c;
  };
  const row=(e,extra)=>h('div',{class:'tlr'},
    h('div',{class:'tld'},e.w?e.w.label:(e.when||'Sin fecha')),h('div',{class:'tlp'},h('i',{class:e.type})),
    h('div',{class:'tlx'},extra||null,card(e)));
  const sec=(t,hint)=>h('div',{class:'tlh'},t,hint?h('small',{},hint):null);
  if(mode==='narr'){
    const sc=list.filter(e=>e.type==='scene').sort((a,b)=>a.n-b.n);
    let prev={};
    sc.forEach(e=>{
      let flag=null;
      if(e.w&&prev[e.w.k]!=null&&e.w.v<prev[e.w.k])flag=h('div',{class:'tlj'},'↺ Salto atrás en el tiempo '+gapText(e.w.v,prev[e.w.k]).replace('+','de '));
      if(e.w)prev[e.w.k]=e.w.v;
      wrap.append(row(e,flag));
    });
    if(!sc.length)wrap.append(h('p',{class:'hint'},'No hay escenas para este filtro.'));
    return;
  }
  const A=list.filter(e=>e.w&&e.w.k==='a').sort((a,b)=>a.w.v-b.w.v||a.n-b.n);
  const R=list.filter(e=>e.w&&e.w.k==='r').sort((a,b)=>a.w.v-b.w.v||a.n-b.n);
  const U=list.filter(e=>!e.w).sort((a,b)=>a.n-b.n);
  const emit=(arr,title,hint)=>{
    if(!arr.length)return;
    wrap.append(sec(title,hint));
    arr.forEach((e,i)=>wrap.append(row(e,i&&arr[i-1].w.v!==e.w.v?h('div',{class:'tlg'},gapText(arr[i-1].w.v,e.w.v)):null)));
  };
  emit(A,'Fechas','Ordenadas por fecha');
  emit(R,'Días relativos','«Día 1» es el principio de tu historia; los negativos son antes');
  if(U.length){wrap.append(sec('Sin fecha','Escribe una fecha en la caja de cada tarjeta para colocarla'));U.forEach(e=>wrap.append(row(e)))}
}

function eventDialog(ev){
  const T=h('input',{class:'fld',value:ev?ev.title||'':'',placeholder:'p. ej. Muerte del padre'});
  const W=h('input',{class:'fld',value:ev?ev.when||'':'',placeholder:'1934-10-05, 1934 o Día 3'});
  const N=h('textarea',{class:'fld',rows:3,placeholder:'Qué ocurre y por qué importa'});N.value=ev?ev.note||'':'';
  const chars=fichasAll().filter(i=>i.tpl==='character');
  const sel=new Set(ev?ev.links||[]:[]);
  const boxes=chars.map(c=>{const cb=h('input',{type:'checkbox',onchange:()=>{cb.checked?sel.add(c.id):sel.delete(c.id)}});cb.checked=sel.has(c.id);return h('label',{class:'chk'},cb,' '+(c.title||'Sin título'))});
  const body=h('div',{},h('label',{class:'lb'},'Hecho'),T,h('label',{class:'lb'},'Cuándo'),W,
    h('p',{class:'hint'},'Admite 1934-10-05, 10/1934, 1934 o «Día 3» (relativo al principio de la historia; «Día -20» es antes).'),
    h('label',{class:'lb'},'Notas'),N,chars.length?h('label',{class:'lb'},'Personajes implicados'):null,h('div',{class:'chks'},boxes));
  const btns=[{t:'Cancelar'}];
  if(ev)btns.push({t:'Eliminar',cls:'danger',fn:async()=>{S.p.events=S.p.events.filter(x=>x.id!==ev.id);await touchProject();render()}});
  btns.push({t:'Guardar',cls:'pri',fn:async()=>{
    if(!T.value.trim()){toast('Ponle un nombre al hecho');return false}
    S.p.events=S.p.events||[];
    const v={title:T.value.trim(),when:W.value.trim(),note:N.value.trim(),links:[...sel]};
    if(ev)Object.assign(S.p.events.find(x=>x.id===ev.id),v);else S.p.events.push({id:uid(),...v});
    await touchProject();render();
  }});
  modal(ev?'Editar hecho':'Nuevo hecho',body,btns);
}

/* relaciones de una ficha, para mostrarlas en la propia ficha */
function relSection(it){
  const mine=relList().filter(r=>r.a===it.id||r.b===it.id);
  const wrap=h('div',{},h('div',{class:'lb'},'Relaciones'));
  if(!mine.length)wrap.append(h('p',{class:'hint'},'Sin relaciones registradas.'));
  else wrap.append(h('div',{class:'chips'},mine.map(r=>{const o=byId(r.a===it.id?r.b:r.a),T=REL_TYPES[r.type]||REL_TYPES.otro;
    return h('button',{class:'chip',title:r.note||'',onclick:()=>relDialog(r)},h('i',{class:'rdot',style:`background:${T.c}`}),T.n+' · '+(o?o.title||'Sin título':'?'))})));
  wrap.append(h('div',{class:'rpb'},
    h('button',{class:'btn sm',onclick:()=>relDialog(null,it.id)},'+ Relación'),
    mine.length?h('button',{class:'btn sm',onclick:()=>{flushSave();S.relSel=it.id;S.view='rel';render()}},'Ver en el mapa'):null));
  return wrap;
}
