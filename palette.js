'use strict';
/* Paleta de comandos (Ctrl+K): saltar a cualquier escena o ficha y lanzar acciones */

const normTxt=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

function fichaFolder(re){
  const f=S.items.find(i=>i.section==='fi'&&i.kind==='folder'&&!i.parent&&!i.trashed&&re.test(i.title||''));
  return f?f.id:null;
}
function goView(k){flushSave();S.view=k;if(!wide())S.ui.binder=false;render()}

function paletteCommands(){
  return [
    {g:'Vistas',t:'Ir a Texto',i:'quill',k:'Alt 1',fn:()=>goView('edit')},
    {g:'Vistas',t:'Ir al Tablero',i:'grid',k:'Alt 2',fn:()=>goView('board')},
    {g:'Vistas',t:'Ir a la Escaleta',i:'cols',k:'Alt 3',fn:()=>goView('plot')},
    {g:'Vistas',t:'Ir al Esquema',i:'list',k:'Alt 4',fn:()=>goView('out')},
    {g:'Vistas',t:'Ir al Mapa de relaciones',i:'network',k:'Alt 5',fn:()=>goView('rel')},
    {g:'Vistas',t:'Ir a la Línea temporal',i:'clock',k:'Alt 6',fn:()=>goView('time')},
    {g:'Herramientas',t:'Añadir una relación entre personajes',i:'network',fn:()=>relDialog(null)},
    {g:'Herramientas',t:'Añadir un hecho a la línea temporal',i:'clock',fn:()=>eventDialog(null)},
    {g:'Crear',t:'Nueva escena',i:'file',fn:()=>quickAdd('text')},
    {g:'Crear',t:'Nuevo capítulo o carpeta',i:'folder',fn:()=>quickAdd('folder')},
    {g:'Crear',t:'Nuevo personaje',i:'user',fn:()=>createItem('text','fi',fichaFolder(/personaj/i),null,null,'character')},
    {g:'Crear',t:'Nuevo lugar',i:'pin',fn:()=>createItem('text','fi',fichaFolder(/lugar/i),null,null,'place')},
    {g:'Crear',t:'Nuevo objeto o símbolo',i:'gem',fn:()=>createItem('text','fi',fichaFolder(/nota|objeto/i),null,null,'object')},
    {g:'Crear',t:'Plantilla de estructura (tres actos, viaje del héroe…)',i:'cols',fn:openStructure},
    {g:'Herramientas',t:'Revisar con IA (Claude o Gemini)',i:'spark',fn:()=>{if(S.ui.side!=='claude')setSide('claude')}},
    {g:'Herramientas',t:'Buscar dentro del texto',i:'search',k:'Ctrl F',fn:openSearch},
    {g:'Herramientas',t:'Mostrar u ocultar la ficha de la escena',i:'panel',fn:()=>setSide('insp')},
    {g:'Herramientas',t:'Mostrar u ocultar el archivador',i:'menu',k:'Ctrl \\',fn:()=>{S.ui.binder=!S.ui.binder;render({keepCenter:true})}},
    {g:'Herramientas',t:'Modo concentración',i:'expand',fn:()=>{S.ui.focus=true;render({keepCenter:true})}},
    {g:'Proyecto',t:'Objetivos de palabras',i:'target',fn:openGoals},
    {g:'Proyecto',t:'Maquetación del libro (estilo Vellum)',i:'book',fn:openBook},
    {g:'Proyecto',t:'Importar Word, texto o Markdown',i:'download',fn:openImport},
    {g:'Proyecto',t:'Imprimir el libro o la escena…',i:'download',k:'Ctrl P',fn:()=>openExport('pdf')},
    {g:'Proyecto',t:'Recorrido de la aplicación',i:'quill',fn:openTour},
    {g:'Proyecto',t:'Crear el proyecto de ejemplo',i:'book',fn:createExample},
    {g:'Herramientas',t:'Análisis de estilo (repeticiones, muletillas…)',i:'list',fn:()=>setSide('style')},
    {g:'Herramientas',t:'Leer la escena en voz alta',i:'speaker',fn:()=>{goView('edit');setTimeout(()=>TTS.start(),150)}},
    {g:'Proyecto',t:'Glosario del proyecto',i:'book',fn:openGlossary},
    {g:'Herramientas',t:'Añadir una marca al texto seleccionado',i:'comment',fn:()=>{goView('edit');setTimeout(addMark,150)}},
    {g:'Herramientas',t:'Ver las marcas pendientes',i:'comment',fn:()=>setSide('marks')},
    {g:'Herramientas',t:'Consultar una ficha o escena (vista dividida)',i:'user',fn:()=>setSide('ref')},
    {g:'Herramientas',t:'Dictar por voz',i:'mic',fn:()=>{goView('edit');setTimeout(()=>Dict.start(),150)}},
    {g:'Proyecto',t:'Exportar (Word, EPUB, PDF, texto)',i:'download',fn:openExport},
    {g:'Proyecto',t:'Sincronizar entre dispositivos',i:'download',fn:openSync},
    {g:'Proyecto',t:'Copia de seguridad',i:'book',fn:openBackup},
    {g:'Proyecto',t:'Datos del proyecto',i:'edit',fn:openProjectInfo},
    {g:'Proyecto',t:'Mis proyectos',i:'home',fn:async()=>{await flushSave();showHome()}},
    {g:'Aspecto',t:'Ajustes de aspecto del texto',i:'gear',fn:openAppearance},
    {g:'Aspecto',t:'Tema claro',i:'moon',fn:()=>{Pref.set('theme','light');applyPrefs()}},
    {g:'Aspecto',t:'Tema sepia',i:'moon',fn:()=>{Pref.set('theme','sepia');applyPrefs()}},
    {g:'Aspecto',t:'Tema oscuro',i:'moon',fn:()=>{Pref.set('theme','dark');applyPrefs()}},
  ];
}

function openPalette(){
  if(!S.p||$('dialog.pal'))return;
  const inp=h('input',{type:'text',placeholder:'Escribe una escena, una ficha o una acción…','aria-label':'Buscar o ir a',autocomplete:'off',spellcheck:'false'});
  const list=h('div',{class:'plist2',role:'listbox'});
  const dlg=h('dialog',{class:'pal'});
  const close=()=>{try{dlg.close()}catch(e){}};
  dlg.addEventListener('close',()=>dlg.remove());
  dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
  dlg.append(h('div',{class:'pc'},
    h('div',{class:'pin'},h('span',{html:ico('search',18)}),inp),
    list,
    h('div',{class:'pfoot'},h('span',{},h('kbd',{},'↑'),' ',h('kbd',{},'↓'),' moverse'),h('span',{},h('kbd',{},'Intro'),' abrir'),h('span',{},h('kbd',{},'Esc'),' cerrar'))));
  document.body.append(dlg);dlg.showModal();

  const cmds=paletteCommands();
  const place=it=>{
    const names=[];let c=it.parent?byId(it.parent):null;
    while(c){names.unshift(c.title||'Sin título');c=c.parent?byId(c.parent):null}
    return (it.section==='fi'?'Fichas':'Manuscrito')+(names.length?' › '+names.join(' › '):'');
  };
  const entries=()=>S.items.filter(i=>!i.trashed).map(it=>({
    g:it.section==='fi'?'Fichas y notas':'Manuscrito',t:it.title||'Sin título',s:place(it),i:tplIcon(it),
    fn:()=>selectItem(it.id),_u:it.updated||0,_n:normTxt((it.title||'')+' '+(it.synopsis||''))}));
  let rows=[],cur=0;
  const draw=()=>{
    list.innerHTML='';
    let lastG=null;
    rows.forEach((r,idx)=>{
      if(r.g!==lastG){list.append(h('div',{class:'pgrp'},r.g));lastG=r.g}
      const b=h('button',{class:'pit'+(idx===cur?' on':''),role:'option','data-i':idx,
        onclick:()=>run(idx),onmousemove:()=>{if(cur!==idx){cur=idx;mark()}}},
        h('span',{html:ico(r.i||'file',17)}),
        h('span',{class:'pt'},r.t,r.s?h('small',{},r.s):null),
        r.k?h('kbd',{},r.k):null);
      list.append(b);
    });
    if(!rows.length)list.append(h('div',{class:'bempty',style:'padding:18px'},'Nada coincide con lo que has escrito.'));
  };
  const mark=()=>{
    $$('.pit',list).forEach((b,i)=>b.classList.toggle('on',i===cur));
    const on=$('.pit.on',list);if(on)on.scrollIntoView({block:'nearest'});
  };
  const compute=()=>{
    const q=normTxt(inp.value.trim());
    if(!q){
      const recent=entries().sort((a,b)=>b._u-a._u).slice(0,5).map(r=>({...r,g:'Recientes'}));
      rows=[...recent,...cmds];
    }else{
      const words=q.split(/\s+/);
      const ok=s=>words.every(w=>s.includes(w));
      const c=cmds.filter(x=>ok(normTxt(x.t+' '+x.g))).slice(0,8);
      const e=entries().filter(x=>ok(x._n)).sort((a,b)=>b._u-a._u).slice(0,14);
      rows=[...e,...c];
    }
    cur=0;draw();
  };
  const run=idx=>{
    const r=rows[idx];if(!r)return;
    close();setTimeout(()=>r.fn(),30);
  };
  inp.addEventListener('input',compute);
  inp.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();cur=Math.min(rows.length-1,cur+1);mark()}
    else if(e.key==='ArrowUp'){e.preventDefault();cur=Math.max(0,cur-1);mark()}
    else if(e.key==='Enter'){e.preventDefault();run(cur)}
  });
  compute();
  setTimeout(()=>inp.focus(),20);
}
