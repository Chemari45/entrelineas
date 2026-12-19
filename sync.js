'use strict';
/* Sincronización entre dispositivos.
   Guarda cada proyecto como un archivo JSON en un repositorio PRIVADO de GitHub (carpeta «proyectos»).
   El token y el nombre del repositorio viven solo en este dispositivo (localStorage): nunca van en copias,
   exportaciones ni en el código. Fusión por elemento: gana la edición más reciente; los borrados se
   propagan con «lápidas»; antes de sustituir un texto local por otro remoto se guarda una instantánea. */

const Sync={
  st:'off',err:'',last:Pref.get('syncLast',0),busy:false,again:false,_lastRun:0,
  cfg(){return Pref.get('sync',null)},
  on(){const c=this.cfg();return !!(c&&c.token&&c.repo)},
  setSt(s,e){this.st=s;this.err=e||'';if(typeof Upd!=='undefined'&&Upd.paint)try{Upd.paint()}catch(x){}if(this._ui)this._ui()},

  async api(path,o={}){
    const c=this.cfg();
    const headers={Authorization:'Bearer '+c.token,Accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    if(o.body)headers['Content-Type']='application/json';
    return fetch('https://api.github.com/repos/'+c.repo+path,{method:o.method||'GET',body:o.body,headers,cache:'no-store'});
  },
  fail(r,what){
    const m=r.status===401?'El token no es válido o ha caducado':r.status===403?'GitHub ha rechazado la petición (permisos del token o límite de uso)':r.status===404?'No se encuentra el repositorio (revisa el nombre y que el token tenga acceso a él)':'GitHub respondió '+r.status+(what?' ('+what+')':'');
    const e=new Error(m);e.status=r.status;return e;
  },
  b64(s){const b=new TextEncoder().encode(s);let o='';for(let i=0;i<b.length;i+=0x8000)o+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(o)},

  async shas(){
    const r=await this.api('/contents/proyectos?t='+Date.now());
    if(r.status===404)return {};
    if(!r.ok)throw this.fail(r,'lista');
    const out={};(await r.json()).forEach(f=>{if(f.type==='file')out[f.name]=f.sha});return out;
  },
  async read(name){
    const r=await this.api('/contents/proyectos/'+name+'?t='+Date.now(),{raw:1});
    if(!r.ok)throw this.fail(r,'leer');
    try{return JSON.parse(await r.text())}catch(e){return null}
  },
  put(name,obj,sha){
    return this.api('/contents/proyectos/'+name,{method:'PUT',body:JSON.stringify({message:'Entrelíneas · sincronización',content:this.b64(JSON.stringify(obj)),...(sha?{sha}:{})})});
  },
  async del(name,sha){
    const r=await this.api('/contents/proyectos/'+name,{method:'DELETE',body:JSON.stringify({message:'Entrelíneas · proyecto borrado',sha})});
    if(!r.ok&&r.status!==404&&r.status!==409&&r.status!==422)throw this.fail(r,'borrar');
  },

  /* fusiona remoto y local de un proyecto; aplica lo local y dice si hay que subir */
  async merge(id,rem){
    await flushSave();
    const lp=await DB.get('projects',id);
    const litems=lp?await DB.by('items','project',id):[];
    const mk=(p,items,del)=>({v:1,project:{...p,del},items,del,saved:Date.now()});
    if(!rem||!rem.project){
      if(!lp)return {push:false,changed:false};
      return {push:true,changed:false,doc:mk(lp,litems,lp.del||{})};
    }
    const rp=rem.project,rit=rem.items||[];
    let push=false,changed=false;
    const ldel=(lp&&lp.del)||{},rdel=rem.del||rp.del||{};
    const del={...ldel};
    for(const k in rdel)if((del[k]||0)<rdel[k])del[k]=rdel[k];
    for(const k in ldel)if((rdel[k]||0)<ldel[k])push=true;
    for(const k in rdel)if((ldel[k]||0)<rdel[k])changed=true;
    const L=new Map(litems.map(i=>[i.id,i])),R=new Map(rit.map(i=>[i.id,i]));
    const out=[],toPut=[],toDel=[],snaps=[];
    for(const iid of new Set([...L.keys(),...R.keys()])){
      const l=L.get(iid),r=R.get(iid),d=del[iid]||0;
      const alive=x=>x&&!(d&&d>=(x.updated||0));
      const la=alive(l),ra=alive(r);
      if(!la&&!ra){if(l)toDel.push(iid);if(r)push=true;continue}
      let w;
      if(la&&ra){
        const lu=l.updated||0,ru=r.updated||0;
        if(ru>lu){w=r;toPut.push(r);changed=true;
          if((l.html||'')!==(r.html||''))snaps.push({id:uid(),item:l.id,project:id,ts:Date.now(),html:l.html||'',words:l.words||0,label:'Antes de sincronizar'});
        }else{w=l;if(lu>ru)push=true}
      }else if(la){w=l;push=true}
      else{w=r;toPut.push(r);changed=true}
      out.push(w);
    }
    let fp=lp;
    if(!lp){fp=rp;changed=true}
    else if((rp.updated||0)>(lp.updated||0)){fp=rp;changed=true}
    else if((lp.updated||0)>(rp.updated||0))push=true;
    fp={...fp,del};
    if(changed||!lp){
      if(toPut.length)await DB.putMany('items',toPut);
      if(toDel.length)await DB.delMany('items',toDel);
      if(snaps.length)await DB.putMany('snaps',snaps);
      await DB.put('projects',fp);
    }
    return {push,changed,doc:mk(fp,out,del),ids:toPut.map(x=>x.id),removed:toDel};
  },

  async one(id,shas){
    for(let k=0;k<3;k++){
      const name=id+'.json',sha=shas[name];
      const rem=sha?await this.read(name):null;
      const res=await this.merge(id,rem);
      if(!res.push)return res;
      const w=await this.put(name,res.doc,sha);
      if(w.ok){const j=await w.json();shas[name]=j.content&&j.content.sha;return res}
      if(w.status===409||w.status===422){const n=await this.shas();for(const x in shas)delete shas[x];Object.assign(shas,n);continue}
      throw this.fail(w,'subir');
    }
    throw new Error('Otro dispositivo estaba guardando a la vez; se reintentará en un momento');
  },

  async all(o={}){
    const shas=await this.shas();
    /* proyectos borrados */
    let tombs={},tsha=shas['_borrados.json'];
    if(tsha){const t=await this.read('_borrados.json');if(t&&typeof t==='object')tombs=t}
    const pend=(await Meta.get('syncDel'))||{};
    let tchg=false;
    for(const k in pend)if((tombs[k]||0)<pend[k]){tombs[k]=pend[k];tchg=true}
    const locals=await DB.all('projects');
    const gone=[];
    for(const id in tombs){
      const p=locals.find(x=>x.id===id);
      if(p&&(p.updated||0)>tombs[id]){delete tombs[id];tchg=true;continue}
      if(p)gone.push(p);
      if(shas[id+'.json']){await this.del(id+'.json',shas[id+'.json']);delete shas[id+'.json']}
    }
    if(tchg){
      const w=await this.put('_borrados.json',tombs,tsha);
      if(!w.ok&&w.status!==409&&w.status!==422)throw this.fail(w,'borrados');
    }
    if(Object.keys(pend).length)await Meta.set('syncDel',{});
    let wentHome=false;
    for(const p of gone){
      const its=await DB.by('items','project',p.id);
      const sn=(await DB.all('snaps')).filter(s=>s.project===p.id);
      await DB.delMany('items',its.map(i=>i.id));await DB.delMany('snaps',sn.map(s=>s.id));
      await DB.del('projects',p.id);
      if(S.p&&S.p.id===p.id)wentHome=true;
    }
    const ids=new Set();
    Object.keys(shas).forEach(n=>{if(/\.json$/.test(n)&&n!=='_borrados.json')ids.add(n.replace(/\.json$/,''))});
    (await DB.all('projects')).forEach(p=>ids.add(p.id));
    for(const id of tombs&&Object.keys(tombs))ids.delete(id);
    let refresh=false,newOnes=0;
    const hadLocal=new Set((await DB.all('projects')).map(p=>p.id));
    for(const id of ids){
      if(o.only&&id!==o.only&&hadLocal.has(id))continue;
      const res=await this.one(id,shas);
      if(!hadLocal.has(id)&&res.changed)newOnes++;
      if(res.changed&&S.p&&S.p.id===id)refresh={sel:S.sel&&(res.ids||[]).includes(S.sel)||(res.removed||[]).includes(S.sel)};
      else if(res.changed&&!S.p)refresh=refresh||{home:true};
    }
    if(wentHome){showHome();toast('Un proyecto se borró desde otro dispositivo');return}
    if(refresh&&refresh.home||newOnes&&!S.p){await showHome();if(newOnes)toast('Proyectos traídos de tus otros dispositivos: '+newOnes);return}
    if(refresh){
      const id=S.p.id;
      S.p=await DB.get('projects',id);S.items=await DB.by('items','project',id);reindex();
      if(!S.sel||!byId(S.sel)){const f=treeOrder('ms').find(x=>x.it.kind==='text');S.sel=f?f.it.id:null}
      render(refresh.sel?{}:{keepCenter:true});
      toast('Cambios de otro dispositivo aplicados');
    }
  },

  async run(o={}){
    if(!this.on())return;
    if(this.busy){this.again=true;return}
    this.busy=true;this._lastRun=Date.now();this.setSt('busy');
    try{
      await this.all(o);
      this.last=Date.now();Pref.set('syncLast',this.last);this.setSt('ok');
      if(o.toast)toast('Sincronizado');
    }catch(e){
      const off=e instanceof TypeError||(typeof navigator!=='undefined'&&navigator.onLine===false);
      this.setSt('err',off?'Sin conexión':(e.message||'Error'));
      if(o.toast)toast('No se pudo sincronizar: '+this.err);
    }finally{
      this.busy=false;
      if(this.again){this.again=false;this.schedule()}
    }
  },
  schedule:debounce(()=>{if(Sync.on())Sync.run({only:S.p&&S.p.id})},20000),

  /* un proyecto borrado a propósito debe desaparecer también de los demás dispositivos */
  async projGone(id){
    if(!this.on())return;
    const m=(await Meta.get('syncDel'))||{};m[id]=Date.now();await Meta.set('syncDel',m);
    this.run();
  },

  start(){
    if(this._wired)return;this._wired=true;
    if(this.on())setTimeout(()=>this.run(),1500);
    document.addEventListener('visibilitychange',()=>{
      if(!this.on())return;
      if(document.visibilityState==='visible'&&Date.now()-this._lastRun>60000)this.run();
      if(document.visibilityState==='hidden')this.run({only:S.p&&S.p.id});
    });
    addEventListener('online',()=>this.run());
    setInterval(()=>{if(this.on()&&document.visibilityState==='visible'&&Date.now()-this._lastRun>170000)this.run()},60000);
  },

  async connect(repo,token){
    repo=(repo||'').trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/+$/,'');
    token=(token||'').trim();
    if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw new Error('El repositorio debe tener la forma usuario/nombre');
    if(!token)throw new Error('Falta el token');
    const prev=this.cfg();
    Pref.set('sync',{repo,token});
    try{
      const r=await this.api('');
      if(!r.ok)throw this.fail(r);
      const j=await r.json();
      if(j.private!==true){Pref.del('sync');if(prev)Pref.set('sync',prev);throw new Error('Ese repositorio es PÚBLICO. Tus textos quedarían visibles para cualquiera: crea uno privado.')}
      if(j.permissions&&j.permissions.push===false){Pref.del('sync');if(prev)Pref.set('sync',prev);throw new Error('El token solo puede leer; necesita permiso de escritura en «Contents»')}
    }catch(e){
      if(!prev)Pref.del('sync');else Pref.set('sync',prev);
      throw e;
    }
    this.start();
    return true;
  },
  disconnect(){Pref.del('sync');this.setSt('off')}
};

/* cada guardado programa una sincronización (con espera) */
(()=>{
  const tp=touchProject,si=saveItem;
  touchProject=function(){const r=tp.apply(this,arguments);if(Sync.on())Sync.schedule();return r};
  saveItem=function(){const r=si.apply(this,arguments);if(Sync.on())Sync.schedule();return r};
})();

function openSync(){
  const box=h('div',{});
  const fmt=t=>t?new Date(t).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'—';
  const draw=()=>{
    box.innerHTML='';
    if(Sync.on()){
      const c=Sync.cfg();
      const stTxt={busy:'Sincronizando…',ok:'Todo al día · última sincronización '+fmt(Sync.last),err:'Error: '+Sync.err,idle:'Conectado',off:'Conectado'}[Sync.st]||'Conectado';
      box.append(
        h('p',{},'Este dispositivo está conectado a ',h('b',{},c.repo),'. Tus proyectos se sincronizan solos al abrir la app, cada pocos minutos y unos segundos después de escribir.'),
        h('p',{class:'hint'},stTxt),
        h('div',{class:'bk-row'},
          h('button',{class:'btn pri',onclick:()=>Sync.run({toast:true})},'Sincronizar ahora'),
          h('button',{class:'btn',onclick:async()=>{if(await ask('¿Desconectar este dispositivo? Tus proyectos se quedan aquí; solo dejan de sincronizarse.','Desconectar')){Sync.disconnect();draw()}}},'Desconectar')),
        h('p',{class:'hint'},'Si dos dispositivos editan a la vez el mismo texto, se queda la edición más reciente y la otra versión se guarda como instantánea del texto («Antes de sincronizar»).'));
    }else{
      const repo=h('input',{class:'inp',placeholder:'tu-usuario/mis-libros',autocapitalize:'off',autocomplete:'off',spellcheck:'false'});
      const tok=h('input',{class:'inp',type:'password',placeholder:'github_pat_…',autocomplete:'off'});
      const msg=h('p',{class:'hint'},'');
      box.append(
        h('p',{},'Para tener los mismos libros en el ordenador y en el móvil, la app guarda una copia en un repositorio privado de tu cuenta de GitHub y cada dispositivo la mantiene al día.'),
        h('ol',{class:'syncsteps'},
          h('li',{},'En github.com crea un repositorio nuevo, ',h('b',{},'privado'),' (por ejemplo «mis-libros»).'),
          h('li',{},'Entra en Settings → Developer settings → Personal access tokens → ',h('b',{},'Fine-grained tokens'),' → Generate new token.'),
          h('li',{},'En «Repository access» elige ',h('b',{},'Only select repositories'),' y marca solo ese repositorio. En «Permissions → Repository permissions» pon ',h('b',{},'Contents: Read and write'),'.'),
          h('li',{},'Copia el token y pégalo aquí con el nombre del repositorio. Repite en cada dispositivo (el token se guarda solo en ese dispositivo).')),
        h('div',{class:'lb'},'Repositorio'),repo,
        h('div',{class:'lb'},'Token'),tok,msg,
        h('div',{class:'bk-row'},h('button',{class:'btn pri',onclick:async e=>{
          msg.textContent='Comprobando…';
          try{await Sync.connect(repo.value,tok.value);msg.textContent='';draw();Sync.run({toast:true})}
          catch(x){msg.textContent=x.message||'No se pudo conectar'}
        }},'Conectar y sincronizar')),
        h('p',{class:'hint'},'Los textos se guardan en tu repositorio privado, sin cifrar, y GitHub puede verlos como cualquier archivo alojado allí. El token no entra en copias de seguridad ni en exportaciones.'));
    }
  };
  Sync._ui=draw;
  draw();
  modal('Sincronizar entre dispositivos',box,[{t:'Cerrar',cls:'pri'}],{onclose:()=>{Sync._ui=null}});
}

setTimeout(()=>Sync.start(),0);
