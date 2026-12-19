'use strict';
/* Arranque y orquestación */

function render(o={}){
  document.body.dataset.binder=S.ui.binder?'open':'closed';
  document.body.dataset.side=S.ui.side||'';
  document.body.classList.toggle('focus',!!S.ui.focus);
  $$('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.view));
  {const on=$('#viewSeg button.on');if(on&&on.scrollIntoView&&!wide())on.scrollIntoView({inline:'nearest',block:'nearest'})}
  $('#projName').textContent=S.p?S.p.name:'';
  renderBinder();if(!o.keepCenter)renderCenter();renderBar();renderSide();
  if(typeof focusAssist==='function')focusAssist();
}

function showApp(){$('#home').hidden=true;$('#app').hidden=false}

async function openProject(id){
  await flushSave();
  const p=await DB.get('projects',id);
  if(!p)return showHome();
  S.p=p;S.items=await DB.by('items','project',id);reindex();
  ensureDay();
  Pref.set('lastProject',id);
  let sel=Pref.get('sel_'+id,null);
  if(!sel||!byId(sel)||byId(sel).trashed){
    const first=treeOrder('ms').find(x=>x.it.kind==='text')||treeOrder('fi').find(x=>x.it.kind==='text');
    sel=first?first.it.id:null;
  }
  S.sel=sel;S.view='edit';S.ai.results=[];S.ai.msg='';
  S.ui.binder=wide();S.ui.side='';
  showApp();render();
  setTimeout(backupNag,3500);
}

function setSide(mode){
  S.ui.side=S.ui.side===mode?'':mode;
  if(S.ui.side&&!wide())S.ui.binder=false;
  render({keepCenter:true});
}

function wireHeader(){
  $$('[data-i]').forEach(e=>{e.innerHTML=ico(e.dataset.i,+e.dataset.s||16)});
  $('#logo').innerHTML=ART.logo;
  $('#bHome').onclick=async()=>{await flushSave();showHome()};
  $('#bSearch').onclick=openPalette;
  $('#bBinder').onclick=()=>{S.ui.binder=!S.ui.binder;if(S.ui.binder&&!wide())S.ui.side='';render({keepCenter:true})};
  $('#scrim').onclick=()=>{S.ui.binder=false;S.ui.side='';render({keepCenter:true})};
  $('#bClaude').onclick=()=>setSide('claude');
  $('#bInsp').onclick=()=>setSide('insp');
  $('#bMenu').onclick=mainMenu;
  $$('#viewSeg button').forEach(b=>b.onclick=()=>{flushSave();S.view=b.dataset.v;if(!wide())S.ui.binder=false;render()});
  $('#bExitFocus').onclick=()=>{S.ui.focus=false;render({keepCenter:true})};
  $('#bAddScene').onclick=()=>quickAdd('text');
  $('#bAddFolder').onclick=()=>quickAdd('folder');
  document.addEventListener('keydown',e=>{
    if(!S.p)return;
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key.toLowerCase()==='f'&&!e.shiftKey){e.preventDefault();openSearch()}
    else if(mod&&e.key.toLowerCase()==='k'){e.preventDefault();openPalette()}
    else if(mod&&e.key.toLowerCase()==='p'&&!e.shiftKey&&S.p&&!$('#app').hidden){e.preventDefault();openExport('pdf')}
    else if(mod&&e.key==='\\'){e.preventDefault();S.ui.binder=!S.ui.binder;render({keepCenter:true})}
    else if(e.altKey&&!mod&&'123456'.includes(e.key)){e.preventDefault();goView(['edit','board','plot','out','rel','time'][+e.key-1])}
    if(e.key==='Escape'&&S.ui.focus){S.ui.focus=false;render({keepCenter:true})}
  });
  addEventListener('resize',debounce(()=>{if(S.p){document.body.dataset.wide=wide()?'1':'0'}},150));
}

async function boot(){
  applyPrefs();
  wireHeader();
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js',{scope:'./'}).catch(()=>{});
  }
  try{
    const last=Pref.get('lastProject',null);
    const projects=await DB.all('projects');
    if(last&&projects.some(p=>p.id===last))await openProject(last);
    else if(projects.length===1)await openProject(projects[0].id);
    else await showHome();
  }catch(e){
    $('#home').hidden=false;
    $('#home').innerHTML='';
    $('#home').append(h('div',{class:'hwrap'},h('h1',{},'No se puede guardar aquí'),
      h('p',{},'Este navegador no permite guardar datos (¿modo privado?). Abre la app en una ventana normal de Chrome.')));
  }
}
boot();
