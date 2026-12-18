'use strict';
/* Editor de texto: edición, guardado, barra de formato, contadores */

let dirtyItem=null,saveTimer=null;

function cleanHtml(html){
  const doc=new DOMParser().parseFromString('<body>'+html+'</body>','text/html');
  const keep={P:'p',H1:'h1',H2:'h2',H3:'h3',BLOCKQUOTE:'blockquote',B:'b',STRONG:'b',I:'i',EM:'i',U:'u',BR:'br'};
  const block=new Set(['p','h1','h2','h3','blockquote']);
  const walk=(node,out)=>{
    for(const n of [...node.childNodes]){
      if(n.nodeType===3){out.append(doc.createTextNode(n.nodeValue));continue}
      if(n.nodeType!==1)continue;
      if(n.tagName==='IMG'){
        const src=n.getAttribute('src')||'';
        if(/^data:image\/(jpeg|png|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(src)){
          const im=doc.createElement('img');im.setAttribute('src',src);
          const al=n.getAttribute('alt');if(al)im.setAttribute('alt',al.slice(0,300));
          out.append(im);
        }
        continue;
      }
      let tag=keep[n.tagName];
      if(!tag&&n.tagName==='DIV')tag='p';
      if(!tag){
        const st=(n.getAttribute('style')||'');
        const wrap=[];
        if(/font-weight:\s*(bold|[6-9]00)/i.test(st))wrap.push('b');
        if(/font-style:\s*italic/i.test(st))wrap.push('i');
        if(/underline/i.test(st))wrap.push('u');
        let cur=out;
        for(const w of wrap){const e=doc.createElement(w);cur.append(e);cur=e}
        walk(n,cur);continue;
      }
      const e=doc.createElement(tag);
      out.append(e);walk(n,e);
    }
  };
  const tmp=doc.createElement('div');walk(doc.body,tmp);
  // texto suelto o inline en la raíz => párrafos
  const res=doc.createElement('div');let cur=null;
  for(const n of [...tmp.childNodes]){
    const isBlock=n.nodeType===1&&block.has(n.tagName.toLowerCase());
    if(isBlock){cur=null;res.append(n)}
    else{if(!cur){cur=doc.createElement('p');res.append(cur)}cur.append(n)}
  }
  // bloques anidados (p dentro de p) -> aplanar
  $$('p p,blockquote p',res).forEach(x=>{x.replaceWith(...x.childNodes)});
  return res.innerHTML.replace(/<p><\/p>/g,'<p><br></p>');
}

function plainOf(html){
  const d=document.createElement('div');d.innerHTML=html||'';
  d.querySelectorAll('p,h1,h2,h3,blockquote,br').forEach(e=>e.append('\n'));
  return d.textContent;
}

function flushSave(){
  clearTimeout(saveTimer);
  if(!dirtyItem)return Promise.resolve();
  const it=dirtyItem;dirtyItem=null;
  const e=$('#ed');
  if(e&&S.sel===it.id){it.html=cleanHtml(e.innerHTML);it.words=countWords(e.innerText)}
  it.updated=Date.now();
  touchProject();
  return DB.put('items',it);
}
function onEdInput(){
  const it=byId(S.sel);if(!it)return;
  const e=$('#ed');
  it.words=countWords(e.innerText);
  it.html=e.innerHTML;
  dirtyItem=it;
  clearTimeout(saveTimer);saveTimer=setTimeout(flushSave,700);
  e.classList.toggle('empty',!e.textContent.length);
  updateBar();
  if(typeof onTextChanged==='function')onTextChanged();
  if(S.ui.focus&&typeof focusAssist==='function')focusAssist(true);
  const w=$('#bsw');if(w)w.textContent=nf(it.words)+' pal.';
}
addEventListener('pagehide',flushSave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()});

function fmt(cmd,val){
  const e=$('#ed');if(!e)return;
  e.focus();
  if(cmd==='block'){
    const cur=document.queryCommandValue('formatBlock').toLowerCase().replace(/[<>]/g,'');
    document.execCommand('formatBlock',false,cur===val?'p':val);
  }else document.execCommand(cmd,false,val||null);
  onEdInput();
}

function renderEdit(box){
  const it=byId(S.sel);
  if(!it){
    box.append(emptyArt('quillInk','Un folio en blanco','Elige una escena en el archivador o crea una nueva para empezar a escribir.',
      h('button',{class:'btn pri',onclick:()=>quickAdd('text')},'Nueva escena')));
    return;
  }
  const crumbs=[];let c=it.parent?byId(it.parent):null;
  while(c){crumbs.unshift(c.title||'Sin título');c=c.parent?byId(c.parent):null}
  const title=h('input',{id:'itTitle',class:'itTitle',value:it.title,placeholder:'Título',maxlength:'160','aria-label':'Título'});
  title.addEventListener('input',()=>{it.title=title.value;saveItem(it);renderBinder()});
  title.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#ed').focus()}});
  const ed=h('div',{id:'ed',class:'ed',contenteditable:'true',spellcheck:'true',lang:'es',autocapitalize:'sentences',role:'textbox','aria-multiline':'true','aria-label':'Texto'});
  ed.innerHTML=it.html&&it.html.trim()?it.html:'<p><br></p>';
  ed.classList.toggle('empty',!ed.textContent.length);
  ed.addEventListener('input',onEdInput);
  ed.addEventListener('paste',e=>{
    e.preventDefault();
    const t=(e.clipboardData||window.clipboardData).getData('text/plain').replace(/\r/g,'');
    const lines=t.split('\n');
    lines.forEach((ln,i)=>{
      if(i>0)document.execCommand('insertParagraph');
      if(ln)document.execCommand('insertText',false,ln);
    });
  });
  ed.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='s'){e.preventDefault();flushSave();toast('Guardado')}
  });
  box.append(h('div',{class:'edtools'},toolbar()));
  box.append(h('div',{class:'edwrap'+(it.tpl?' isficha':'')},
    crumbs.length?h('div',{class:'crumbs'},crumbs.join(' › ')):null,
    title,
    h('div',{class:'ttl-orn',html:ART.fleuron}),
    it.tpl&&TPL[it.tpl]?sheetView(it):null,
    !it.tpl&&it.section==='ms'&&it.kind==='text'?linksRow(it):null,
    ed));
}

function sceneBreak(){
  const ed=$('#ed');if(!ed)return;ed.focus();
  const sel=getSelection();let n=sel.anchorNode;
  while(n&&n!==ed&&!(n.nodeType===1&&/^(P|H1|H2|H3|BLOCKQUOTE|DIV)$/.test(n.tagName)))n=n.parentNode;
  const empty=!n||n===ed||!n.textContent.trim();
  if(!empty)document.execCommand('insertParagraph');
  document.execCommand('insertText',false,'* * *');
  document.execCommand('insertParagraph');
  onEdInput();
}
function toolbar(){
  const b=(i,l,fn)=>h('button',{class:'tb',html:i.startsWith('<')?i:ico(i,18),'aria-label':l,title:l,
    onpointerdown:e=>{e.preventDefault();fn()}});
  return h('div',{class:'tbar'},
    b('<b>N</b>','Negrita (Ctrl+B)',()=>fmt('bold')),
    b('<i>K</i>','Cursiva (Ctrl+I)',()=>fmt('italic')),
    b('<u>S</u>','Subrayado (Ctrl+U)',()=>fmt('underline')),
    h('span',{class:'tsep'}),
    b('<span class="tx">T1</span>','Título grande',()=>fmt('block','h1')),
    b('<span class="tx">T2</span>','Subtítulo',()=>fmt('block','h2')),
    b('<span class="tx">❝</span>','Cita',()=>fmt('block','blockquote')),
    b('<span class="tx">—</span>','Raya de diálogo',()=>{$('#ed').focus();document.execCommand('insertText',false,'—');onEdInput()}),
    b('<span class="tx">❦</span>','Salto de escena (separador)',sceneBreak),
    h('span',{class:'tsep'}),
    b('image','Insertar una imagen',insertImage),
    b('comment','Añadir marca al texto seleccionado',addMark),
    b('mic','Dictar (por voz)',()=>Dict.toggle()),
    b('speaker','Leer en voz alta (desde el cursor)',()=>TTS.on?TTS.stop():TTS.start()),
    h('span',{class:'tsep'}),
    b('undo','Deshacer',()=>fmt('undo')),
    b('redo','Rehacer',()=>fmt('redo')));
}

function updateBar(){
  const w=$('#barw');if(!w)return;
  recordDay();
  const goal=S.p.goal||0,tot=totalWords('ms'),td=wordsToday(),dt=deadlineTarget(),sg=S.p.sessionGoal||dt;
  const it=byId(S.sel);
  w.innerHTML='';
  if(it&&S.view==='edit')w.append(h('span',{id:'bsw',class:'bi t-sc'},nf(it.words)+' pal.'));
  const dlft=daysLeft();
  w.append(h('span',{class:'bi t-tot',title:'Palabras del manuscrito'+(dlft!=null?(dlft>0?' · quedan '+dlft+' días':' · fecha límite pasada'):'')},'Total '+nf(tot)+(goal?' / '+nf(goal):'')+(dlft!=null&&dlft>0?' · '+dlft+' d':'')));
  w.append(h('span',{class:'bi t-day',title:'Palabras de hoy'},'Hoy '+(td>0?'+':'')+nf(td)+(sg?' / '+nf(sg):'')));
  const pct=goal?Math.min(100,tot/goal*100):(sg?Math.min(100,Math.max(0,td)/sg*100):0);
  $('#barp').style.width=pct+'%';
  $('#barp').parentElement.hidden=!(goal||sg);
}
function renderBar(){
  const bar=$('#bar');bar.innerHTML='';
  const prog=h('div',{class:'prog'},h('i',{id:'barp'}));
  bar.append(prog);
  const row=h('div',{class:'brow'});
  if(S.view==='edit'&&S.sel)row.append(toolbar());
  row.append(h('div',{id:'barw',class:'barw',onclick:openGoals,role:'button',tabindex:'0',title:'Objetivos'}));
  bar.append(row);
  updateBar();
}

/* ---------- localizar y sustituir texto en el editor (usado por Claude y la búsqueda) ---------- */
function edBlocks(){
  const e=$('#ed');if(!e)return[];
  const blocks=[];
  const walkNode=n=>{
    for(const c of n.childNodes){
      if(c.nodeType===1&&/^(P|H1|H2|H3|BLOCKQUOTE|DIV)$/.test(c.tagName)&&!c.querySelector('p,div,h1,h2,h3,blockquote'))blocks.push(c);
      else if(c.nodeType===1&&c.tagName!=='BR')walkNode(c);
    }
  };
  walkNode(e);
  if(!blocks.length)blocks.push(e);
  return blocks;
}
function findRange(str,from=0){
  if(!str)return null;
  const needle=str.replace(/ /g,' ');
  let seen=0;
  for(const b of edBlocks()){
    const nodes=[];const tw=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
    let n;while(n=tw.nextNode())nodes.push(n);
    const text=nodes.map(x=>x.nodeValue).join('').replace(/ /g,' ');
    let idx=text.indexOf(needle);
    while(idx!==-1){
      if(seen>=from){
        const loc=pos=>{let acc=0;for(const nd of nodes){const l=nd.nodeValue.length;if(pos<=acc+l)return[nd,pos-acc];acc+=l}const last=nodes[nodes.length-1];return[last,last.nodeValue.length]};
        const [sn,so]=loc(idx),[en,eo]=loc(idx+needle.length);
        const r=document.createRange();r.setStart(sn,so);r.setEnd(en,eo);return r;
      }
      seen++;idx=text.indexOf(needle,idx+1);
    }
  }
  return null;
}
function selectRange(r){
  const s=getSelection();s.removeAllRanges();s.addRange(r);
  const el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;
  el&&el.scrollIntoView({block:'center',behavior:'smooth'});
}
function replaceInEditor(original,replacement){
  const e=$('#ed');if(!e)return false;
  const r=findRange(original);if(!r)return false;
  e.focus();selectRange(r);
  if(replacement==='')document.execCommand('delete');
  else document.execCommand('insertText',false,replacement);
  onEdInput();return true;
}


/* ---------- imágenes dentro del texto ---------- */
function insertImage(){
  const inp=h('input',{type:'file',accept:'image/*',style:'display:none'});
  inp.onchange=async()=>{
    const f=inp.files[0];inp.remove();if(!f)return;
    try{
      const url=await resizeImage(f,1400,.85);
      const ed=$('#ed');if(!ed)return;
      ed.focus();if(typeof restoreCaret==='function')restoreCaret();
      document.execCommand('insertHTML',false,'<p><img src="'+url+'" alt=""></p><p><br></p>');
      onEdInput();
      toast('Imagen insertada. Pulsa sobre ella para ponerle texto alternativo o quitarla.');
    }catch(err){toast('No se pudo leer esa imagen')}
  };
  document.body.append(inp);inp.click();
}
function imageMenu(img){
  sheet('Imagen',[
    {t:'Texto alternativo (para lectores de pantalla y EPUB)',i:'edit',fn:async()=>{
      const v=await askText('Texto alternativo',img.getAttribute('alt')||'','Describe la imagen en una frase');
      if(v!=null){img.setAttribute('alt',v);onEdInput()}}},
    {t:'Quitar imagen',i:'trash',cls:'danger',fn:()=>{
      const p=img.parentElement;img.remove();
      if(p&&p!==$('#ed')&&!p.textContent.trim()&&!p.querySelector('img'))p.innerHTML='<br>';
      onEdInput()}}]);
}
document.addEventListener('click',e=>{
  const t=e.target;
  if(t&&t.tagName==='IMG'&&t.closest&&t.closest('#ed'))imageMenu(t);
});
