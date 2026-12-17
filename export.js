'use strict';
/* Exportar (Word, EPUB, PDF, texto) y copias de seguridad */

/* ---------- zip sin compresión (lo justo para .docx y .epub) ---------- */
const Zip={
  tab:(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})(),
  crc(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=this.tab[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0},
  build(files,mime){
    const enc=new TextEncoder(),parts=[],central=[];let off=0;
    for(const f of files){
      const nm=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data,crc=this.crc(data);
      const l=new DataView(new ArrayBuffer(30));
      l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x0800,true);l.setUint16(8,0,true);
      l.setUint16(10,0,true);l.setUint16(12,0x21,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);
      l.setUint32(22,data.length,true);l.setUint16(26,nm.length,true);l.setUint16(28,0,true);
      parts.push(new Uint8Array(l.buffer),nm,data);
      const c=new DataView(new ArrayBuffer(46));
      c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);
      c.setUint16(10,0,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);
      c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
      central.push(new Uint8Array(c.buffer),nm);
      off+=30+nm.length+data.length;
    }
    const size=central.reduce((a,b)=>a+b.length,0);
    const e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);
    e.setUint32(12,size,true);e.setUint32(16,off,true);
    return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:mime});
  }
};

const X=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const slug=s=>(s||'texto').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 _-]+/g,'').trim().replace(/\s+/g,' ').slice(0,60)||'texto';

/* ---------- compilar el manuscrito ---------- */
function parseBlocks(html){
  const doc=new DOMParser().parseFromString('<body>'+cleanHtml(html||'')+'</body>','text/html');
  const out=[];
  const runs=(node,f,acc)=>{
    for(const n of node.childNodes){
      if(n.nodeType===3){if(n.nodeValue)acc.push({t:n.nodeValue,...f})}
      else if(n.nodeType===1){
        if(n.tagName==='BR'){acc.push({br:true});continue}
        const g={...f};
        if(n.tagName==='B')g.b=true;if(n.tagName==='I')g.i=true;if(n.tagName==='U')g.u=true;
        runs(n,g,acc);
      }
    }
    return acc;
  };
  const map={P:'p',H1:'h1',H2:'h2',H3:'h3',BLOCKQUOTE:'q'};
  for(const el of doc.body.children){
    const r=runs(el,{},[]).filter(x=>x.br||x.t.length);
    const txt=r.map(x=>x.t||'').join('').trim();
    if(!txt)continue;
    if(el.tagName==='P'&&/^(\*\s*\*\s*\*|\*{3}|⁂|#|~\s*~\s*~|❦)$/.test(txt)){out.push({s:'sep',manual:true});continue}
    out.push({s:map[el.tagName]||'p',runs:r});
  }
  return out;
}
function compile(rootId,opts){
  const entries=[];
  const visit=(it,depth)=>{
    if(it.include===false)return;
    const blocks=parseBlocks(it.html);
    entries.push({kind:it.kind,title:it.title||'',depth,blocks,top:depth===0});
    if(it.kind==='folder')for(const k of kids(it.id,'ms'))visit(k,depth+1);
  };
  if(rootId){visit(byId(rootId),0)}
  else for(const k of kids(null,'ms'))visit(k,0);
  return entries;
}
/* Convierte las entradas en una lista plana de bloques con tipo */
function flatten(entries,opts){
  const out=[];let chapters=0,prevScene=false;
  for(const e of entries){
    if(e.kind==='folder'){
      out.push({s:e.depth===0?'h1':'h2',text:e.title,chapter:e.depth===0,n:chapters});
      if(e.depth===0)chapters++;
      prevScene=false;
    }else{
      if(e.top&&opts.sceneTitles){out.push({s:'h1',text:e.title,chapter:true,n:chapters});chapters++;prevScene=false}
      else if(opts.sceneTitles)out.push({s:'h3',text:e.title});
      else if(prevScene&&!(out.length&&out[out.length-1].s==='sep'))out.push({s:'sep'});
      prevScene=true;
    }
    for(const b of e.blocks){if(b.s==='sep'&&out.length&&out[out.length-1].s==='sep')continue;out.push(b)}
    if(e.kind==='folder'&&e.blocks.length)prevScene=true;
  }
  return out;
}

/* ---------- texto y markdown ---------- */
function buildText(project,flat,md){
  const lines=[];
  lines.push(md?'# '+project.name:project.name.toUpperCase());
  if(project.author)lines.push(project.author);
  lines.push('');
  const runsTxt=runs=>runs.map(r=>{
    if(r.br)return'\n';
    if(!md)return r.t;
    let t=r.t;if(r.i)t='*'+t+'*';if(r.b)t='**'+t+'**';return t;
  }).join('');
  for(const b of flat){
    if(b.s==='h1')lines.push('',md?'## '+b.text:b.text.toUpperCase(),'');
    else if(b.s==='h2')lines.push('',md?'### '+b.text:b.text,'');
    else if(b.s==='h3')lines.push('',md?'#### '+b.text:b.text,'');
    else if(b.s==='sep')lines.push('','* * *','');
    else if(b.s==='q')lines.push((md?'> ':'    ')+runsTxt(b.runs),'');
    else lines.push(runsTxt(b.runs),'');
  }
  return new Blob([lines.join('\n').replace(/\n{3,}/g,'\n\n')],{type:'text/plain;charset=utf-8'});
}

/* ---------- diálogo de exportación ---------- */
async function openExport(){
  await flushSave();
  const sel=S.sel&&byId(S.sel);
  const scope=h('select',{class:'fld'},
    h('option',{value:'all'},'Todo el manuscrito'),
    sel&&sel.section==='ms'?h('option',{value:'sel'},'Solo «'+(sel.title||'Sin título')+'»'):null);
  const fmtSel=h('select',{class:'fld'},
    h('option',{value:'docx'},'Word (.docx)'),
    h('option',{value:'epub'},'Libro electrónico (.epub)'),
    h('option',{value:'pdf'},'PDF (abre el cuadro de imprimir)'),
    h('option',{value:'txt'},'Texto plano (.txt)'),
    h('option',{value:'md'},'Markdown (.md)'));
  const chk=(label,on)=>{const i=h('input',{type:'checkbox'});i.checked=on;return {i,el:h('label',{class:'chk'},i,' '+label)}};
  const front=chk('Incluir páginas preliminares (portada, derechos, dedicatoria…)',true),
    back=chk('Incluir agradecimientos y «sobre el autor»',true),
    st=chk('Mostrar títulos de las escenas',false);
  const cfg=bookCfg();
  const styleBox=h('div',{class:'exp-style'},
    h('div',{},h('b',{},'Estilo: '+cfg.st.name),h('small',{},cfg.trim.name)),
    h('button',{class:'btn sm',onclick:e=>{e.target.closest('dialog').close();setTimeout(openBook,50)}},'Ajustar maquetación…'));
  modal('Exportar',h('div',{},
    h('label',{class:'lb'},'Qué exportar'),scope,
    h('label',{class:'lb'},'Formato'),fmtSel,
    styleBox,front.el,back.el,st.el,
    h('p',{class:'hint'},'Word, EPUB y PDF usan el estilo de «Maquetación del libro». Se exportan las escenas y carpetas del manuscrito que tengan marcada la opción «Incluir al exportar». Las fichas y notas no se exportan.')),
    [{t:'Cancelar'},{t:'Exportar',cls:'pri',fn:()=>{
      const opts={sceneTitles:st.i.checked,pageBreak:true};
      const flat=flatten(compile(scope.value==='sel'?S.sel:null,opts),opts);
      if(!flat.length){toast('No hay nada que exportar');return false}
      const f=fmtSel.value,name=slug(S.p.name),c=bookCfg(),o={front:front.i.checked&&scope.value==='all',back:back.i.checked&&scope.value==='all'};
      if(f==='docx')download(buildDocxBook(S.p,flat,c,o),name+'.docx');
      else if(f==='epub')download(buildEpubBook(S.p,flat,c,o),name+'.epub');
      else if(f==='pdf')printBookStyled(S.p,flat,c,o);
      else download(buildText(S.p,flat,f==='md'),name+(f==='md'?'.md':'.txt'));
    }}]);
}

/* ---------- copias de seguridad ---------- */
async function backupDownload(){
  await flushSave();
  const snaps=(await DB.all('snaps')).filter(s=>s.project===S.p.id);
  const data={app:'entrelineas',version:1,exported:new Date().toISOString(),project:S.p,items:S.items,snaps};
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),slug(S.p.name)+' copia '+today()+'.json');
  Pref.set('lastBackup',Date.now());
  toast('Copia de seguridad descargada');
}
function openBackup(){
  const last=Pref.get('lastBackup',0);
  modal('Copia de seguridad',h('div',{},
    h('p',{},'Tus textos viven solo en este dispositivo. Una copia de seguridad es un archivo que puedes guardar en Drive, enviarte por correo o pasar a otro móvil.'),
    h('p',{class:'hint'},last?'Última copia descargada: '+fmtDate(last):'Todavía no has descargado ninguna copia.')),
    [{t:'Importar…',fn:()=>{importBackup();return false}},{t:'Descargar copia',cls:'pri',fn:backupDownload}]);
}
function importBackup(){
  const inp=h('input',{type:'file',accept:'.json,application/json',style:'display:none'});
  inp.onchange=async()=>{
    const f=inp.files[0];inp.remove();if(!f)return;
    try{
      const d=JSON.parse(await f.text());
      if(d.app!=='entrelineas'||!d.project||!Array.isArray(d.items))throw new Error('formato');
      const map={};d.items.forEach(i=>map[i.id]=uid());
      const pid=uid();
      const project={...d.project,id:pid,updated:Date.now(),name:d.project.name+(await DB.get('projects',d.project.id)?' (importado)':'')};
      const items=d.items.map(i=>({...i,id:map[i.id],project:pid,parent:i.parent?map[i.parent]||null:null}));
      const snaps=(d.snaps||[]).filter(s=>map[s.item]).map(s=>({...s,id:uid(),item:map[s.item],project:pid}));
      await DB.put('projects',project);await DB.putMany('items',items);await DB.putMany('snaps',snaps);
      toast('Proyecto importado');
      await openProject(pid);
    }catch(e){toast('Ese archivo no es una copia de Entrelíneas')}
  };
  document.body.append(inp);inp.click();
}
