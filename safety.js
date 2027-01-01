'use strict';
/* Seguridad de los datos: almacenamiento protegido, copia automática a una carpeta, copia manual y recordatorios */

const Meta={
  get:k=>DB.get('meta',k).then(r=>r?r.v:undefined),
  set:(k,v)=>DB.put('meta',{k,v}),
  del:k=>DB.del('meta',k)
};
const DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const HAS_DIR=typeof window.showDirectoryPicker==='function';

/* ---------- datos de la copia ---------- */
async function backupBlob(){
  await flushSave();
  const snaps=(await DB.all('snaps')).filter(s=>s.project===S.p.id);
  const data={app:'entrelineas',version:1,exported:new Date().toISOString(),project:S.p,items:S.items,snaps};
  return new Blob([JSON.stringify(data)],{type:'application/json'});
}
const backupName=()=>slug(S.p.name)+' copia '+today()+'.json';
const lastBackupAny=()=>Math.max(Pref.get('lastBackup',0),Auto.last||0);

async function backupDownload(){
  const blob=await backupBlob();
  download(blob,backupName());
  Pref.set('lastBackup',Date.now());
  toast('Copia de seguridad descargada');
}
async function backupShare(){
  const blob=await backupBlob();
  const file=new File([blob],backupName(),{type:'application/json'});
  try{
    await navigator.share({files:[file],title:'Copia de «'+S.p.name+'»'});
    Pref.set('lastBackup',Date.now());toast('Copia enviada');
  }catch(e){if(e&&e.name!=='AbortError')toast('No se pudo compartir; usa «Descargar copia»')}
}
const canShareFile=()=>{try{return !!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'a.json',{type:'application/json'})]}))}catch(e){return false}};

/* ---------- copia automática en una carpeta (Chrome/Edge de escritorio) ---------- */
const Auto={
  dir:null,state:'off',last:0,error:'',
  async load(){
    if(!HAS_DIR)return;
    try{this.dir=(await Meta.get('autoDir'))||null;this.last=(await Meta.get('autoLast'))||0}catch(e){this.dir=null}
    if(!this.dir){this.state='off';return}
    await this.check();
  },
  async check(){
    try{this.state=(await this.dir.queryPermission({mode:'readwrite'}))==='granted'?'ok':'needs'}catch(e){this.state='error'}
  },
  async choose(){
    const d=await window.showDirectoryPicker({id:'entrelineas',mode:'readwrite'});
    this.dir=d;await Meta.set('autoDir',d);this.state='ok';this.error='';
    await this.run(true);
  },
  async reactivate(){
    try{this.state=(await this.dir.requestPermission({mode:'readwrite'}))==='granted'?'ok':'needs'}catch(e){this.state='error'}
    if(this.state==='ok')await this.run(true);
  },
  async stop(){this.dir=null;this.state='off';await Meta.del('autoDir')},
  async run(force){
    if(this.state!=='ok'||!this.dir||!S.p||this._busy)return;
    this._busy=true;
    try{
      const blob=await backupBlob();
      const name=slug(S.p.name)+' - copia '+DIAS[new Date().getDay()]+'.json';
      const fh=await this.dir.getFileHandle(name,{create:true});
      const w=await fh.createWritable();await w.write(blob);await w.close();
      this.last=Date.now();this.error='';await Meta.set('autoLast',this.last);
    }catch(e){this.state='error';this.error=(e&&e.message)||'';if(force)toast('No se pudo escribir en la carpeta')}
    this._busy=false;
  },
  schedule:debounce(()=>Auto.run(),45000)
};
/* cada guardado programa una copia (con espera para no escribir en cada tecla) */
(()=>{
  const tp=touchProject,si=saveItem;
  touchProject=function(){const r=tp.apply(this,arguments);Auto.schedule();return r};
  saveItem=function(){const r=si.apply(this,arguments);Auto.schedule();return r};
})();

/* ---------- recordatorio ---------- */
let _nag=false;
function backupNag(){
  if(_nag||!S.p)return;
  if(Auto.state==='needs'){_nag=true;toast('La copia automática necesita que le des permiso otra vez','Activar',()=>Auto.reactivate().then(()=>toast(Auto.state==='ok'?'Copia automática activada':'No se activó')));return}
  const words=totalWords('ms');
  if(words<800)return;
  const age=Date.now()-lastBackupAny();
  if(age>7*864e5){
    _nag=true;
    toast(lastBackupAny()?'Hace más de una semana que no haces copia de seguridad':'Aún no has hecho ninguna copia de seguridad','Copiar',()=>canShareFile()&&!HAS_DIR?backupShare():backupDownload());
  }
}
/* ---------- diálogo ---------- */
async function openBackup(){
  const persisted=navigator.storage&&navigator.storage.persisted?await navigator.storage.persisted().catch(()=>false):null;
  let est='';
  try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();est=' · Ocupa '+(e.usage/1048576).toFixed(1).replace('.',',')+' MB'}}catch(e){}
  const lastM=Pref.get('lastBackup',0);
  const box=h('div',{});
  const draw=()=>{
    box.innerHTML='';
    const autoTxt={off:'Desactivada',ok:'Activada · última copia '+(Auto.last?fmtDate(Auto.last):'—'),needs:'Hace falta permiso tras reiniciar el navegador',error:'Error al escribir'+(Auto.error?': '+Auto.error:'')}[Auto.state];
    box.append(
      h('p',{},'Tus textos viven solo en este dispositivo. Una copia es un archivo con todo el proyecto; si guardas una fuera del navegador, no pierdes el libro aunque se borren los datos.'),
      h('div',{class:'bk-row'},
        h('button',{class:'btn pri',onclick:async()=>{await backupDownload();draw()}},'Descargar copia'),
        canShareFile()?h('button',{class:'btn',onclick:backupShare},'Compartir (Drive, correo…)'):null,
        h('button',{class:'btn',onclick:()=>{importBackup()}},'Importar copia…')),
      h('p',{class:'hint'},lastM?'Última copia descargada: '+fmtDate(lastM):'Todavía no has descargado ninguna copia.'),
      h('div',{class:'lb'},'Copia automática en una carpeta'),
      HAS_DIR?h('div',{},
        h('p',{class:'hint'},'Elige una carpeta (por ejemplo, una de Google Drive, OneDrive o Dropbox) y la app guardará allí tu proyecto cada pocos minutos. Mantiene una copia por día de la semana. Estado: '+autoTxt+'.'),
        h('div',{class:'bk-row'},
          Auto.state==='off'||Auto.state==='error'?h('button',{class:'btn',onclick:async()=>{try{await Auto.choose();draw()}catch(e){if(e&&e.name!=='AbortError')toast('No se pudo usar esa carpeta')}}},Auto.state==='error'?'Elegir otra carpeta':'Elegir carpeta…'):null,
          Auto.state==='needs'?h('button',{class:'btn pri',onclick:async()=>{await Auto.reactivate();draw()}},'Dar permiso'):null,
          Auto.state==='ok'?h('button',{class:'btn',onclick:async()=>{await Auto.run(true);draw();toast('Copia guardada')}},'Copiar ahora'):null,
          Auto.state!=='off'?h('button',{class:'btn',onclick:async()=>{await Auto.stop();draw()}},'Desactivar'):null))
      :h('p',{class:'hint'},'Este navegador no permite guardar solo en una carpeta (es lo normal en el móvil). Usa «Compartir» para mandarte la copia a Drive o al correo cuando termines de escribir.'),
      h('div',{class:'lb'},'Protección del navegador'),
      persisted===true?h('p',{class:'hint'},'Los datos de la app están protegidos: el navegador no los borrará por falta de espacio.'+est):
      persisted===false?h('div',{},h('p',{class:'hint'},'El navegador podría borrar estos datos si se queda sin espacio.'+est),
        h('button',{class:'btn sm',onclick:async()=>{const ok=await navigator.storage.persist().catch(()=>false);toast(ok?'Datos protegidos':'El navegador no lo ha concedido; instala la app o usa copias');openBackup();}},'Pedir protección')):null);
  };
  draw();
  modal('Copia de seguridad',box,[{t:'Cerrar',cls:'pri'}]);
}

/* ---------- importar una copia ---------- */
async function importBackupFile(f){
  try{
    const d=JSON.parse(await f.text());
    if(d.app!=='entrelineas'||!d.project||!Array.isArray(d.items))throw new Error('formato');
    const exists=!!(await DB.get('projects',d.project.id));
    const map={};d.items.forEach(i=>map[i.id]=uid());
    const pid=uid();map[d.project.id]=pid;
    /* se reasignan todos los identificadores, también los que aparecen dentro de vínculos, relaciones o marcas */
    const js=JSON.stringify({project:d.project,items:d.items,snaps:d.snaps||[]}).replace(/"([0-9a-z]{12,16})"/g,(m,id)=>map[id]?'"'+map[id]+'"':m);
    const c=JSON.parse(js);
    const project={...c.project,id:pid,updated:Date.now(),name:c.project.name+(exists?' (importado)':'')};
    const items=c.items.map(i=>({...i,project:pid}));
    const snaps=c.snaps.filter(s=>map[s.item]).map(s=>({...s,id:uid(),project:pid}));
    await DB.put('projects',project);await DB.putMany('items',items);await DB.putMany('snaps',snaps);
    toast('Proyecto importado');
    await openProject(pid);
  }catch(e){toast('Ese archivo no es una copia de Entrelíneas')}
}
function importBackup(){
  const inp=h('input',{type:'file',accept:'.json,application/json',style:'display:none'});
  inp.onchange=()=>{const f=inp.files[0];inp.remove();if(f)importBackupFile(f)};
  document.body.append(inp);inp.click();
}

Auto.load().catch(()=>{});


/* ---------- ¿hay una versión nueva? (verde = al día, rojo = actualización disponible) ---------- */
const Upd={
  state:'unk',latest:'',btns:new Set(),
  btn(){
    const b=h('button',{class:'upd unk',type:'button',onclick:()=>this.click()},h('i'),h('span',{class:'ut'}));
    this.btns.add(b);this.paint(b);return b;
  },
  paint(b){
    b.className='upd '+this.state;
    const t={ok:'Al día · '+BUILD,new:'Actualizar · '+BUILD,unk:'Sin comprobar · '+BUILD}[this.state];
    b.querySelector('.ut').textContent=t;
    const tip={ok:'Tienes la última versión ('+VERSION+'). Pulsa para volver a comprobar.',new:'Hay una versión nueva. Pulsa para instalarla (se recarga la página; tu trabajo se guarda antes).',unk:'No se pudo comprobar (¿sin conexión?). Pulsa para reintentar.'}[this.state];
    b.title=tip;b.setAttribute('aria-label',tip);
  },
  set(s){this.state=s;this.btns.forEach(b=>{if(b.isConnected)this.paint(b);else this.btns.delete(b)})},
  async check(){
    try{
      const r=await fetch('sw.js?c='+Date.now(),{cache:'no-store'});
      const m=/CACHE\s*=\s*'entrelineas-([\w.-]+)'/.exec(await r.text());
      if(!m)return this.set('unk');
      this.latest=m[1];this.set(m[1]===BUILD?'ok':'new');
    }catch(e){this.set('unk')}
  },
  async click(){
    if(this.state==='new'){
      try{await Promise.race([flushSave(),new Promise(r=>setTimeout(r,3000))])}catch(e){}
      toast('Actualizando…');
      try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(e){}
      try{const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}catch(e){}
      location.replace(location.pathname+'?v='+Date.now());
    }else{await this.check();toast(this.state==='ok'?'Estás al día (versión '+VERSION+')':'No se pudo comprobar la versión')}
  }
};
function mountUpd(){
  const slot=document.getElementById('updSlot');
  if(slot&&!slot.firstChild)slot.append(Upd.btn());
}
mountUpd();Upd.check();
setInterval(()=>Upd.check(),20*60*1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')Upd.check()});
