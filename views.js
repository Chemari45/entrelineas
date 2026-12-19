'use strict';
/* Vistas: tablero, esquema, inspector, instantáneas, búsqueda, objetivos, ajustes, inicio */

function ctxContainer(){
  const it=S.sel&&byId(S.sel);
  if(it&&it.kind==='folder')return {id:it.id,section:it.section,title:it.title||'Sin título'};
  if(it)return it.parent?{id:it.parent,section:it.section,title:byId(it.parent).title||'Sin título'}:{id:null,section:it.section,title:it.section==='ms'?'Manuscrito':'Fichas y notas'};
  return {id:null,section:'ms',title:'Manuscrito'};
}

function renderBoard(box){
  const c=ctxContainer();
  if(c.section==='fi')return renderFichaBoard(box,c);
  const list=kids(c.id,c.section);
  const head=h('div',{class:'vh'},h('h2',{},h('small',{},'Tablero'),c.title),
    h('button',{class:'btn sm',onclick:()=>createItem('text',c.section,c.id)},'+ Escena'),
    h('button',{class:'btn sm',onclick:()=>createItem('folder',c.section,c.id)},'+ Carpeta'));
  const grid=h('div',{class:'cork'});
  if(!list.length)grid.append(emptyArt('bookStack','Esta carpeta está vacía','Añade una escena y escribe su sinopsis para verla aquí como una ficha.',
    h('button',{class:'btn pri',onclick:()=>createItem('text',c.section,c.id)},'+ Escena')));
  list.forEach((it,i)=>{
    const syn=h('textarea',{class:'syn',rows:4,placeholder:'Sinopsis: qué pasa en esta escena…','aria-label':'Sinopsis de '+(it.title||'')},it.synopsis||'');
    syn.value=it.synopsis||'';
    syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
    const card=h('div',{class:'card'+(it.kind==='folder'?' fold':'')},
      h('div',{class:'ch'},
        h('button',{class:'ct',onclick:()=>{S.sel=it.id;if(it.kind==='text')S.view='edit';render()}},
          h('span',{html:ico(it.kind==='folder'?'folder':'file',15)}),it.title||'Sin título'),
        h('div',{class:'cm'},
          iconBtn('up','Subir',()=>shift(it,-1),'ib sm'),
          iconBtn('dn','Bajar',()=>shift(it,1),'ib sm'),
          iconBtn('more','Más acciones',()=>itemMenu(it),'ib sm'))),
      syn,
      h('div',{class:'cf'},
        h('span',{},nf(it.words)+' pal.'),
        h('select',{class:'sel','aria-label':'Estado',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},
          STAT.map(s=>h('option',{value:s},s||'Sin estado')))));
    card.querySelector('select').value=it.status||'';
    grid.append(card);
  });
  box.append(head,grid);
}

function renderOutline(box){
  const c=ctxContainer();
  const rows=[];
  const walk=(p,d)=>{for(const k of kids(p,c.section)){rows.push({it:k,d});if(k.kind==='folder')walk(k.id,d+1)}};
  walk(c.id,0);
  const tbl=h('table',{class:'otl'},
    h('thead',{},h('tr',{},h('th',{},'Título'),h('th',{},'Sinopsis'),h('th',{},'Estado'),h('th',{class:'num'},'Palabras'))));
  const tb=h('tbody');
  if(!rows.length)tb.append(h('tr',{},h('td',{colspan:4,style:'padding:0'},emptyArt('openBook','Nada que mostrar','Cuando haya escenas o capítulos, aparecerán aquí en forma de índice.'))));
  for(const {it,d} of rows){
    const syn=h('input',{class:'fld sm',value:it.synopsis||'',placeholder:'—','aria-label':'Sinopsis'});
    syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
    const st=h('select',{class:'sel',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},STAT.map(s=>h('option',{value:s},s||'—')));
    st.value=it.status||'';
    tb.append(h('tr',{},
      h('td',{style:`padding-left:${8+d*16}px`},h('button',{class:'lnk',onclick:()=>{S.sel=it.id;if(it.kind==='text')S.view='edit';render()}},
        h('span',{html:ico(tplIcon(it),14)}),' ',it.title||'Sin título')),
      h('td',{},syn),h('td',{},st),h('td',{class:'num'},nf(it.words))));
  }
  tbl.append(tb);
  box.append(h('div',{class:'vh'},h('h2',{},h('small',{},'Esquema'),c.title)),h('div',{class:'otlw'},tbl));
}

function renderCenter(){
  const box=$('#center');box.innerHTML='';
  box.className='center v-'+S.view;
  if(S.view==='board')renderBoard(box);
  else if(S.view==='plot')renderPlot(box);
  else if(S.view==='out')renderOutline(box);
  else if(S.view==='rel')renderRel(box);
  else if(S.view==='time')renderTime(box);
  else renderEdit(box);
}

/* ---------- panel lateral: ficha de la escena y Claude ---------- */
function renderSide(){
  const el=$('#side');el.innerHTML='';
  const mode=S.ui.side;
  el.classList.toggle('open',!!mode);
  const t=SIDE_TABS.find(x=>x.m===mode);
  if(t&&typeof window[t.f]==='function')window[t.f](el);
  if(typeof refreshHighlights==='function')refreshHighlights();
}
const SIDE_TABS=[
  {m:'insp',t:'Ficha',i:'file',f:'renderInspector'},
  {m:'claude',t:'IA',i:'spark',f:'renderClaude'},
  {m:'style',t:'Estilo',i:'list',f:'renderStyle'},
  {m:'marks',t:'Marcas',i:'comment',f:'renderMarks'},
  {m:'ref',t:'Consulta',i:'user',f:'renderRef'}];
function sideHead(title){
  const tabs=SIDE_TABS.filter(t=>typeof window[t.f]==='function');
  return h('div',{class:'sdhw'},
    h('div',{class:'sdh'},h('h2',{},title),iconBtn('x','Cerrar panel',()=>{S.ui.side='';render({keepCenter:true})})),
    h('div',{class:'stabs',role:'tablist'},tabs.map(t=>h('button',{class:'stab'+(S.ui.side===t.m?' on':''),role:'tab',title:t.t,'aria-selected':S.ui.side===t.m?'true':'false',
      onclick:()=>{S.ui.side=t.m;if(!wide())S.ui.binder=false;render({keepCenter:true})}},h('span',{html:ico(t.i,15)}),h('em',{},t.t)))));
}
function renderInspector(el){
  const it=byId(S.sel);
  el.append(sideHead('Ficha'));
  if(!it){el.append(h('p',{class:'pad'},'Selecciona una escena.'));return}
  const syn=h('textarea',{class:'fld',rows:5,placeholder:'Resumen de esta escena'});syn.value=it.synopsis||'';
  syn.addEventListener('input',()=>{it.synopsis=syn.value;saveItem(it)});
  const notes=h('textarea',{class:'fld',rows:7,placeholder:'Notas, ideas, dudas…'});notes.value=it.notes||'';
  notes.addEventListener('input',()=>{it.notes=notes.value;saveItem(it)});
  const st=h('select',{class:'fld',onchange:e=>{it.status=e.target.value;saveItem(it);renderBinder()}},STAT.map(s=>h('option',{value:s},s||'Sin estado')));st.value=it.status||'';
  const inc=h('input',{type:'checkbox',onchange:e=>{it.include=e.target.checked;saveItem(it)}});inc.checked=it.include!==false;
  el.append(h('div',{class:'pad'},
    h('label',{class:'lb'},'Título'),h('div',{class:'ro'},it.title||'Sin título'),
    h('label',{class:'lb'},'Sinopsis'),syn,
    h('label',{class:'lb'},'Notas'),notes,
    h('label',{class:'lb'},'Estado'),st,
    it.section==='ms'&&it.kind==='text'&&!it.tpl?h('label',{class:'lb'},'Personajes y lugares de esta escena'):null,
    it.section==='ms'&&it.kind==='text'&&!it.tpl?linksRow(it):null,
    it.section==='ms'?h('label',{class:'lb'},'Cuándo ocurre (línea temporal)'):null,
    it.section==='ms'?(()=>{const w=h('input',{class:'fld',value:it.when||'',placeholder:'1934-10-05, 1934 o Día 3'});w.addEventListener('change',()=>{it.when=w.value.trim();saveItem(it)});return w})():null,
    it.section==='ms'?h('label',{class:'chk'},inc,' Incluir al exportar'):null,
    h('div',{class:'lb'},'Instantáneas'),
    h('p',{class:'hint'},'Guardan una copia del texto para poder volver atrás.'),
    h('button',{class:'btn sm',onclick:()=>takeSnap(it)},'Hacer instantánea ahora'),
    h('div',{id:'snaps',class:'snaps'})));
  loadSnaps(it);
}
async function takeSnap(it,label){
  await flushSave();
  const s={id:uid(),item:it.id,project:S.p.id,ts:Date.now(),html:it.html||'',words:it.words||0,label:label||''};
  await DB.put('snaps',s);
  loadSnaps(it);toast('Instantánea guardada');
}
async function loadSnaps(it){
  const box=$('#snaps');if(!box)return;
  const list=(await DB.by('snaps','item',it.id)).sort((a,b)=>b.ts-a.ts);
  box.innerHTML='';
  if(!list.length){box.append(h('p',{class:'hint'},'Aún no hay ninguna.'));return}
  for(const s of list){
    box.append(h('div',{class:'snap'},
      h('div',{},h('b',{},fmtDate(s.ts)),h('small',{},' · '+nf(s.words)+' pal.'+(s.label?' · '+s.label:''))),
      h('div',{class:'sa'},
        h('button',{class:'btn sm',onclick:()=>viewSnap(s)},'Ver'),
        h('button',{class:'btn sm',onclick:()=>restoreSnap(it,s)},'Restaurar'),
        iconBtn('trash','Borrar instantánea',async()=>{await DB.del('snaps',s.id);loadSnaps(it)},'ib sm'))));
  }
}
function viewSnap(s){
  const d=h('div',{class:'snapview ed'});d.innerHTML=cleanHtml(s.html)||'<p><i>(vacío)</i></p>';
  modal('Instantánea · '+fmtDate(s.ts),d,[{t:'Cerrar'}]);
}
async function restoreSnap(it,s){
  if(!await ask('Se guardará una instantánea del texto actual y se restaurará esta versión.','Restaurar'))return;
  await takeSnap(it,'antes de restaurar');
  it.html=s.html;it.words=countWords(plainOf(s.html));await saveItem(it);
  render();toast('Versión restaurada');
}

/* ---------- búsqueda ---------- */
function openSearch(){
  const inp=h('input',{class:'fld',type:'search',placeholder:'Buscar en títulos, textos, sinopsis y notas…','aria-label':'Buscar'});
  const out=h('div',{class:'results'});
  const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const run=()=>{
    out.innerHTML='';
    const q=norm(inp.value.trim());if(q.length<2)return;
    let n=0;
    for(const it of S.items){
      if(it.trashed)continue;
      const text=it===byId(S.sel)&&$('#ed')?$('#ed').innerText:plainOf(it.html);
      const fields=[['Título',it.title],['Texto',text],['Sinopsis',it.synopsis],['Notas',it.notes],['Ficha',(it.fields||[]).map(f=>f.label+': '+f.value).join(' · ')]];
      for(const [lbl,val] of fields){
        const v=norm(val),i=v.indexOf(q);
        if(i<0)continue;
        const raw=val||'';
        const snip=(i>30?'…':'')+raw.slice(Math.max(0,i-30),i+q.length+50).replace(/\s+/g,' ')+'…';
        out.append(h('button',{class:'res',onclick:()=>{m.close();selectItem(it.id);
          if(lbl==='Texto')setTimeout(()=>{const r=findRange(inp.value.trim())||findRange(inp.value.trim().toLowerCase());r&&selectRange(r)},120)}},
          h('b',{},(it.title||'Sin título')),h('small',{},' · '+lbl),h('div',{class:'sn'},snip)));
        if(++n>=60)return;
        break;
      }
    }
    if(!n)out.append(h('p',{class:'hint'},'Sin resultados.'));
  };
  inp.addEventListener('input',debounce(run,160));
  const m=modal('Buscar',h('div',{},inp,out),[{t:'Cerrar'}]);
  setTimeout(()=>inp.focus(),40);
}

/* ---------- objetivos ---------- */
/* ---------- progreso: objetivos, fecha límite e historial ---------- */
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function recordDay(){
  const p=S.p;if(!p)return;
  ensureDay();
  const v=totalWords('ms')-p.day.base,k=today();
  p.hist=p.hist||{};
  if(p.hist[k]===v||(v===0&&p.hist[k]==null))return;
  p.hist[k]=v;
  const keys=Object.keys(p.hist).sort();
  if(keys.length>400)keys.slice(0,keys.length-400).forEach(x=>delete p.hist[x]);
}
function daysLeft(){
  if(!S.p||!S.p.deadline)return null;
  const [y,m,d]=S.p.deadline.split('-').map(Number),end=new Date(y,m-1,d),n=new Date();
  const t0=new Date(n.getFullYear(),n.getMonth(),n.getDate());
  return Math.round((end-t0)/864e5)+1;    // incluye hoy
}
/* palabras al día para llegar a la meta a tiempo (sin contar lo escrito hoy) */
function deadlineTarget(){
  const g=S.p&&S.p.goal,dl=daysLeft();
  if(!g||dl==null||dl<1)return 0;
  const before=totalWords('ms')-Math.max(0,wordsToday());
  return Math.max(0,Math.ceil((g-before)/dl));
}
function streakOf(hist){
  let n=0;const d=new Date();
  if(!(hist[dayKey(d)]>0))d.setDate(d.getDate()-1);
  while(hist[dayKey(d)]>0){n++;d.setDate(d.getDate()-1)}
  return n;
}
function progressChart(hist,target,days=30){
  const W=560,H=130,pad=20,lp=38,bw=(W-lp)/days;
  const vals=[],labels=[];const d=new Date();d.setDate(d.getDate()-(days-1));
  for(let i=0;i<days;i++){vals.push(Math.max(0,hist[dayKey(d)]||0));labels.push(new Date(d));d.setDate(d.getDate()+1)}
  const max=Math.max(target||0,...vals,100);
  const y=v=>H-pad-(v/max)*(H-pad-8);
  let svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Palabras escritas cada día en el último mes" class="pchart">';
  svg+='<line x1="'+lp+'" x2="'+W+'" y1="'+(H-pad)+'" y2="'+(H-pad)+'" stroke="var(--line)"/>';
  vals.forEach((v,i)=>{
    const x=lp+i*bw+bw*0.14,w=bw*0.72,hh=H-pad-y(v);
    if(v>0)svg+='<rect x="'+x.toFixed(1)+'" y="'+y(v).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" fill="'+(i===days-1?'var(--gold)':'var(--accent)')+'"><title>'+labels[i].toLocaleDateString('es-ES',{day:'numeric',month:'short'})+': '+nf(v)+' palabras</title></rect>';
  });
  if(target){const ty=y(target);svg+='<line x1="'+lp+'" x2="'+W+'" y1="'+ty.toFixed(1)+'" y2="'+ty.toFixed(1)+'" stroke="var(--gold)" stroke-dasharray="5 4"/><text x="'+(W-2)+'" y="'+(ty-4).toFixed(1)+'" text-anchor="end" font-size="10" fill="var(--gold)">objetivo '+nf(target)+'</text>'}
  svg+='<text x="'+lp+'" y="'+(H-5)+'" font-size="10" fill="var(--muted)">'+labels[0].toLocaleDateString('es-ES',{day:'numeric',month:'short'})+'</text>';
  svg+='<text x="'+(W-2)+'" y="'+(H-5)+'" text-anchor="end" font-size="10" fill="var(--muted)">hoy</text>';
  svg+='<text x="'+(lp-4)+'" y="12" text-anchor="end" font-size="10" fill="var(--muted)">'+(max>=10000?Math.round(max/1000)+'k':String(max))+'</text></svg>';
  return svg;
}
function openGoals(){
  recordDay();
  const g=h('input',{class:'fld',type:'number',min:0,step:1000,value:S.p.goal||''});
  const sg=h('input',{class:'fld',type:'number',min:0,step:100,value:S.p.sessionGoal||''});
  const dl=h('input',{class:'fld',type:'date',value:S.p.deadline||''});
  const calc=h('p',{class:'hint calc'});
  const upd=()=>{
    const goal=parseInt(g.value)||0,d=dl.value;
    if(!goal||!d){calc.textContent=goal?'Pon una fecha límite y te calculo cuántas palabras al día necesitas.':'';return}
    const [y,m,dd]=d.split('-').map(Number),n=new Date(),left=Math.round((new Date(y,m-1,dd)-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5)+1;
    const done=totalWords('ms')-Math.max(0,wordsToday()),rem=Math.max(0,goal-done);
    calc.textContent=left<1?'Esa fecha ya ha pasado.':rem===0?'Ya has llegado a la meta.':'Te faltan '+nf(rem)+' palabras y quedan '+left+' día'+(left>1?'s':'')+' (contando hoy): '+nf(Math.ceil(rem/left))+' palabras al día.';
  };
  [g,dl].forEach(x=>x.addEventListener('input',upd));upd();
  const hist=S.p.hist||{};
  const vals=Object.entries(hist).filter(([,v])=>v>0);
  const last7=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-i);return Math.max(0,hist[dayKey(d)]||0)});
  const best=vals.reduce((a,[k,v])=>v>a[1]?[k,v]:a,['',0]);
  const stats=h('div',{class:'lstats'},
    h('div',{},h('b',{},nf(Math.max(0,wordsToday()))),h('small',{},'hoy')),
    h('div',{},h('b',{},nf(last7.reduce((a,b)=>a+b,0))),h('small',{},'últimos 7 días')),
    h('div',{},h('b',{},String(streakOf(hist))),h('small',{},'días seguidos')));
  const tg=S.p.sessionGoal||deadlineTarget();
  modal('Objetivos y progreso',h('div',{},
    h('div',{class:'pchartw',html:progressChart(hist,tg)}),
    stats,
    best[1]?h('p',{class:'hint'},'Tu mejor día: '+nf(best[1])+' palabras ('+new Date(best[0]+'T12:00').toLocaleDateString('es-ES',{day:'numeric',month:'long'})+'). Se cuentan palabras netas por día.'):h('p',{class:'hint'},'El historial empieza a llenarse desde hoy.'),
    h('p',{class:'hint'},'Manuscrito: '+nf(totalWords('ms'))+' palabras.'),
    h('label',{class:'lb'},'Palabras del manuscrito completo (meta)'),g,
    h('label',{class:'lb'},'Fecha límite (opcional)'),dl,calc,
    h('label',{class:'lb'},'Palabras por día (si lo dejas vacío y hay fecha límite, se calcula solo)'),sg),
    [{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{
      S.p.goal=parseInt(g.value)||0;S.p.sessionGoal=parseInt(sg.value)||0;S.p.deadline=dl.value||'';
      await touchProject();updateBar();renderBinder()}}]);
}

/* ---------- ajustes de aspecto ---------- */
const FONTS={serif:'"Iowan Old Style","Palatino Linotype",Palatino,Georgia,"Times New Roman",serif',sans:'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',mono:'"SF Mono",Menlo,Consolas,"Roboto Mono",monospace'};
function applyPrefs(){
  const r=document.documentElement;
  let th=Pref.get('theme',null);
  if(!th)th=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  r.dataset.theme=th;
  r.style.setProperty('--ed-font',FONTS[Pref.get('font','serif')]||FONTS.serif);
  r.style.setProperty('--ed-size',Pref.get('size',19)+'px');
  r.style.setProperty('--ed-lh',Pref.get('lh',1.7));
  r.style.setProperty('--ed-w',Pref.get('width',680)+'px');
  document.body.classList.toggle('dropcap',!!Pref.get('dropcap',false));
  if(typeof focusAssist==='function')focusAssist();
  const m=$('meta[name=theme-color]');if(m)m.content={light:'#fbf9f4',sepia:'#f0e6cf',dark:'#1a1d22'}[th];
}
function openAppearance(){
  const range=(key,min,max,step,def,label)=>{
    const o=h('span',{class:'hint'},String(Pref.get(key,def)));
    const i=h('input',{type:'range',min,max,step,value:Pref.get(key,def),'aria-label':label,oninput:e=>{Pref.set(key,+e.target.value);o.textContent=e.target.value;applyPrefs()}});
    return h('div',{class:'rng'},i,o);
  };
  const mkSeg=(key,opts,def)=>{
    const w=h('div',{class:'segc'});
    const btns=opts.map(([v,l])=>h('button',{class:'sg'+(Pref.get(key,def)===v?' on':''),onclick:()=>{Pref.set(key,v);applyPrefs();btns.forEach(b=>b.classList.remove('on'));btns[opts.findIndex(o=>o[0]===v)].classList.add('on')}},l));
    w.append(...btns);return w;
  };
  const cur=Pref.get('theme',null)||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  const themeSeg=(()=>{const w=h('div',{class:'segc'});const bs=[['light','Claro'],['sepia','Sepia'],['dark','Oscuro']].map(([v,l])=>h('button',{class:'sg'+(cur===v?' on':''),onclick:()=>{Pref.set('theme',v);applyPrefs();bs.forEach(b=>b.classList.remove('on'));bs[['light','sepia','dark'].indexOf(v)].classList.add('on')}},l));w.append(...bs);return w})();
  modal('Aspecto',h('div',{},
    h('label',{class:'lb'},'Tema'),themeSeg,
    h('label',{class:'lb'},'Tipografía'),mkSeg('font',[['serif','Serif'],['sans','Sans'],['mono','Máquina']],'serif'),
    h('label',{class:'lb'},'Tamaño del texto'),range('size',14,28,1,19,'Tamaño'),
    h('label',{class:'lb'},'Interlineado'),range('lh',1.3,2.2,0.1,1.7,'Interlineado'),
    h('label',{class:'lb'},'Ancho de la columna'),range('width',480,980,20,680,'Ancho'),
    h('label',{class:'lb'},'Letra capitular (primera letra grande)'),mkSeg('dropcap',[[false,'No'],[true,'Sí']],false),
    h('label',{class:'lb'},'Modo concentración: mantener la línea que escribes en el centro'),mkSeg('typewriter',[[false,'No'],[true,'Sí']],false),
    h('label',{class:'lb'},'Modo concentración: atenuar el resto del texto'),mkSeg('dim',[[false,'No'],[true,'Sí']],false)),[{t:'Listo',cls:'pri'}]);
}

/* ---------- datos del proyecto ---------- */
function openProjectInfo(){
  const n=h('input',{class:'fld',value:S.p.name,maxlength:'120'});
  const a=h('input',{class:'fld',value:S.p.author||'',placeholder:'Nombre que aparecerá al exportar'});
  modal('Proyecto',h('div',{},h('label',{class:'lb'},'Título'),n,h('label',{class:'lb'},'Autor/a'),a),
    [{t:'Cancelar'},{t:'Guardar',cls:'pri',fn:async()=>{S.p.name=n.value.trim()||S.p.name;S.p.author=a.value.trim();await touchProject();render()}}]);
}

/* ---------- menú principal ---------- */
function mainMenu(){
  sheet(S.p.name,[
    {t:'Buscar',i:'search',fn:openSearch},
    {t:'Objetivos de palabras',i:'target',fn:openGoals},
    {t:'Análisis de estilo',i:'list',fn:()=>setSide('style')},
    {t:'Marcas del texto',i:'comment',fn:()=>setSide('marks')},
    {t:'Consultar una ficha mientras escribes',i:'user',fn:()=>setSide('ref')},
    {t:'Glosario del proyecto',i:'book',fn:openGlossary},
    {t:'Maquetación del libro',i:'book',fn:openBook},
    {t:'Exportar (Word, EPUB, PDF, texto)',i:'download',fn:openExport},
    {t:'Importar Word, texto o Markdown',i:'download',fn:openImport},
    {t:'Sincronizar entre dispositivos',i:'download',fn:openSync},
    {t:'Copia de seguridad',i:'book',fn:openBackup},
    {t:'Imprimir…',i:'download',fn:()=>openExport('pdf')},
    {t:'Recorrido de la aplicación',i:'quill',fn:openTour},
    {t:'Datos del proyecto',i:'edit',fn:openProjectInfo},
    {t:'Aspecto del editor',i:'gear',fn:openAppearance},
    {t:'Modo concentración',i:'expand',fn:()=>{S.ui.focus=true;render({keepCenter:true})}},
    {t:'Mis proyectos',i:'folder',fn:async()=>{await flushSave();showHome()}}]);
}

/* ---------- inicio: lista de proyectos ---------- */
async function showHome(){
  await flushSave();
  S.p=null;S.items=[];reindex();
  $('#app').hidden=true;
  const home=$('#home');home.hidden=false;home.innerHTML='';
  const projects=(await DB.all('projects')).sort((a,b)=>b.updated-a.updated);
  if(!projects.length&&!Pref.get('tourDone',false))setTimeout(openTour,500);
  const items=await DB.all('items');
  const wc={};for(const i of items)if(!i.trashed&&i.section==='ms')wc[i.project]=(wc[i.project]||0)+(i.words||0);
  const menu=p=>sheet(p.name,[
    {t:'Abrir',i:'book',fn:()=>openProject(p.id)},
    {t:'Descargar copia de seguridad',i:'download',fn:async()=>{await openProject(p.id);backupDownload()}},
    {t:'Borrar proyecto',i:'trash',cls:'danger',fn:()=>deleteProject(p)}]);
  home.append(
    h('section',{class:'hhero'},
      h('div',{class:'hbrand'},h('span',{html:ART.logo}),h('div',{},h('h1',{},'Entrelíneas'),h('p',{},'Tu taller de escritura'))),
      h('div',{class:'hupd'},Upd.btn()),
      h('div',{class:'hero-wrap',html:ART.hero}),
      quoteBlock()),
    h('section',{class:'hmain'},
      h('h2',{},projects.length?'Tus libros':'Empieza tu primer libro'),
      h('p',{class:'hsub'},projects.length?'Elige uno para seguir escribiendo.':'Una novela, un relato, un poemario… Crea el proyecto y ponte a escribir.'),
      h('div',{class:'hact'},
        h('button',{class:'btn pri',onclick:newProjectDialog},'Nuevo proyecto'),
        h('button',{class:'btn',onclick:openImport},'Importar Word o texto'),
        h('button',{class:'btn',onclick:importBackup},'Importar copia'),
        h('button',{class:'btn',onclick:openSync},Sync.on()?'Sincronización ✓':'Sincronizar dispositivos'),
        h('button',{class:'btn',onclick:createExample},'Proyecto de ejemplo'),
        h('button',{class:'btn',onclick:openTour},'Recorrido')),
      h('div',{class:'shelf'},
        projects.map(p=>h('div',{class:'pbook'},
          h('button',{onclick:()=>openProject(p.id),'aria-label':'Abrir '+p.name},coverEl(p,wc[p.id]||0)),
          h('div',{class:'meta'},
            h('small',{},nf(wc[p.id]||0)+' palabras',h('br'),'Editado '+fmtDate(p.updated)),
            iconBtn('more','Más acciones',()=>menu(p),'ib sm')))),
        h('button',{class:'pnew',onclick:newProjectDialog,html:ico('plus',26)+'<span>Nuevo libro</span>'})),
      h('p',{class:'foot'},'Todo se guarda en este dispositivo. Haz copias de seguridad de vez en cuando. · v'+VERSION)));
}
function newProjectDialog(){
  const n=h('input',{class:'fld',placeholder:'Título de la novela, relato…',maxlength:'120'});
  const a=h('input',{class:'fld',placeholder:'Autor/a (opcional)'});
  modal('Nuevo proyecto',h('div',{},h('label',{class:'lb'},'Título'),n,h('label',{class:'lb'},'Autor/a'),a),
    [{t:'Cancelar'},{t:'Crear',cls:'pri',fn:async()=>{
      if(!n.value.trim()){n.focus();return false}
      await createProject(n.value.trim(),a.value.trim());}}]);
  setTimeout(()=>n.focus(),40);
}
async function createProject(name,author,plan){
  const p={id:uid(),name,author,created:Date.now(),updated:Date.now(),goal:0,sessionGoal:0,
    styleNotes:'Evita tópicos y frases hechas. Prefiero una voz humana, cercana y con carga emocional.'};
  await DB.put('projects',p);S.p=p;S.items=[];
  const mk=(kind,section,parent,title)=>{const it=newItemObj(kind,section,parent,title);S.items.push(it);reindex();return it};
  let e1;
  if(plan){
    await insertChapters(plan);
    e1=S.items.find(i=>i.kind==='text');
  }else{
    const c1=mk('folder','ms',null,'Capítulo 1');
    e1=mk('text','ms',c1.id,'Escena 1');
  }
  mk('folder','fi',null,'Personajes');mk('folder','fi',null,'Lugares');mk('folder','fi',null,'Notas');
  await DB.putMany('items',S.items);
  if(e1)Pref.set('sel_'+p.id,e1.id);
  await openProject(p.id);
}
async function deleteProject(p){
  if(!await ask('¿Borrar el proyecto «'+p.name+'» con todo su contenido? No se puede deshacer. Si no tienes copia de seguridad, se pierde.','Borrar proyecto',true))return;
  const items=await DB.by('items','project',p.id);
  const snaps=(await DB.all('snaps')).filter(s=>s.project===p.id);
  await DB.delMany('items',items.map(i=>i.id));await DB.delMany('snaps',snaps.map(s=>s.id));
  await DB.del('projects',p.id);
  if(typeof Sync!=='undefined')Sync.projGone(p.id);
  showHome();
}
