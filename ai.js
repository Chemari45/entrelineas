'use strict';
/* Claude o Gemini como corrector y editor de estilo. Las claves se guardan solo en este dispositivo. */

const MODELS={
  'claude-sonnet-5-5':{p:'claude',name:'Claude Sonnet 5.5',note:'Recomendado para estilo',inp:2,out:10},
  'claude-haiku-5-5':{p:'claude',name:'Claude Haiku 5.5',note:'Rápido y barato, para corregir',inp:0.10,out:0.50},
  'gemini-3.8-flash':{p:'gemini',name:'Gemini 3.8 Flash',note:'El más capaz de los gratuitos'},
  'gemini-3.5-flash-lite':{p:'gemini',name:'Gemini 3.5 Flash-Lite',note:'Más rápido, para corregir'}
};
const PROV={claude:{name:'Claude',def:'claude-sonnet-5-5',key:'key',pref:'model'},gemini:{name:'Gemini',def:'gemini-3.8-flash',key:'gkey',pref:'gmodel'}};
const aiProv=()=>Pref.get('provider','claude')==='gemini'?'gemini':'claude';
const TIPOS={ortografia:'Ortografía',puntuacion:'Puntuación',gramatica:'Gramática',estilo:'Estilo',observacion:'Observación',coherencia:'Coherencia'};
const SOLO_NOTA=['observacion','coherencia'];
const AUTO=['ortografia','puntuacion','gramatica'];
S.ai={mode:'ambas',scope:'all',busy:false,results:[],item:null,msg:'',cost:0,selText:'',ctl:null};

const AIKEY={get:()=>Pref.get(PROV[aiProv()].key,''),set:v=>Pref.set(PROV[aiProv()].key,v),clear:()=>Pref.del(PROV[aiProv()].key)};
const aiModel=()=>{const P=PROV[aiProv()],m=Pref.get(P.pref,'');return MODELS[m]&&MODELS[m].p===aiProv()?m:P.def};
const GSCHEMA={type:'OBJECT',properties:{propuestas:{type:'ARRAY',items:{type:'OBJECT',properties:{
  original:{type:'STRING',description:'Fragmento EXACTO copiado del texto, lo más corto posible pero inequívoco, dentro de un solo párrafo.'},
  reemplazo:{type:'STRING',description:'Cómo quedaría el fragmento. Vacío si es solo una observación.'},
  tipo:{type:'STRING',enum:Object.keys(TIPOS)},
  motivo:{type:'STRING',description:'Una frase breve y concreta en español.'}},
  required:['original','reemplazo','tipo','motivo']}}},required:['propuestas']};

const TOOL={
  name:'propuestas',
  description:'Devuelve la lista de propuestas de corrección y de edición del fragmento.',
  input_schema:{type:'object',properties:{propuestas:{type:'array',items:{type:'object',properties:{
    original:{type:'string',description:'Fragmento EXACTO copiado del texto, lo más corto posible pero inequívoco, dentro de un solo párrafo.'},
    reemplazo:{type:'string',description:'Cómo quedaría el fragmento. Vacío si es solo una observación.'},
    tipo:{type:'string',enum:Object.keys(TIPOS)},
    motivo:{type:'string',description:'Una frase breve y concreta en español.'}},
    required:['original','reemplazo','tipo','motivo']}}},required:['propuestas']}
};

function aiSystem(mode,styleNotes,terms){
  const base=`Eres un corrector ortotipográfico y editor de estilo profesional de textos literarios en español de España. Aplicas la Ortografía de la lengua española (RAE, 2010), la Gramática y el Diccionario panhispánico de dudas.

Respetas la voz, el registro, el ritmo y las decisiones del autor, incluidos los usos deliberadamente irregulares (diálogos, regionalismos, fragmentos, repeticiones intencionadas, versos). No reescribes por gusto: propones solo lo que mejora el texto de forma defendible. Si algo está bien, lo dejas. No inventes problemas; es preferible devolver pocas propuestas acertadas que muchas dudosas.

Formato de cada propuesta:
- original: fragmento EXACTO tal como aparece en el texto (mismos caracteres, tildes y signos), lo más corto posible pero inequívoco, dentro de un único párrafo y sin cortar palabras.
- reemplazo: cómo quedaría. Cadena vacía si es solo una observación (tipo "observacion").
- tipo: ortografia | puntuacion | gramatica | estilo | observacion.
- motivo: una frase breve y concreta.

Cuando propongas un cambio de estilo, que sea mínimo y conserve el significado y el tono. Si no hay una alternativa clara, usa tipo "observacion" sin reemplazo.`;
  const modos={
    correccion:'\n\nTAREA: solo corrección. Ortografía y tildes, puntuación, concordancia, régimen preposicional, leísmo/laísmo/loísmo, dequeísmo/queísmo, gerundios incorrectos, tipografía de diálogos (raya, comillas), mayúsculas, signos de apertura. NO propongas cambios de estilo.',
    estilo:'\n\nTAREA: solo edición de estilo. Repeticiones cercanas de palabras, muletillas, abuso de adverbios en -mente, cacofonías, frases pesadas o ambiguas, tópicos y frases hechas, anglicismos innecesarios, ritmo, claridad, explicar en lugar de mostrar. NO corrijas ortografía ni puntuación salvo que afecte al sentido.',
    ambas:'\n\nTAREA: corrección y edición de estilo. Primero lo que es error (ortografía, puntuación, gramática); después lo que es mejorable en estilo (repeticiones, muletillas, tópicos, ritmo, claridad).',
    beta:'\n\nTAREA: lector beta y corrector de estilo, SIN cambiar el texto. Recibirás CONTEXTO DEL PROYECTO (escaleta, fichas, notas y escenas anteriores si están en la aplicación) y el TEXTO de una escena. Tu prioridad es la congruencia narrativa: incongruencias que rechinen, choques con el contexto o con escenas anteriores, cosas que desubiquen al lector, pasajes que no se entienden, revelaciones que llegan pronto o tarde y partes innecesarias. Después, errores de puntuación, sintaxis y gramática y problemas de estilo. Di también qué funciona, con tipo observacion, solo si es concreto. Nada de complacencia: si algo no funciona, dilo claramente y explica por qué y qué cambio sugerirías, sin reescribir el pasaje. Cada propuesta: original = fragmento EXACTO del TEXTO; reemplazo = cadena vacía SIEMPRE; tipo = coherencia u observacion; motivo = explicación concreta que cite el contexto o la escena anterior cuando choque con ellos. No inventes datos que el contexto no dé; si falta contexto para juzgar algo, dilo en el motivo.',
    coherencia:'\n\nTAREA: comprobar la coherencia. Recibirás FICHAS del autor (personajes, lugares, objetos) y el TEXTO de una escena. Señala solo contradicciones reales: datos del texto que chocan con una ficha (edad, aspecto, nombre, parentesco, lugar, objeto, hechos del pasado) y contradicciones internas del propio texto (por ejemplo, un personaje cambia de ropa o de lugar sin explicación). No señales nada que las fichas no digan ni inventes datos. Cada propuesta: original = fragmento EXACTO del TEXTO donde aparece la contradicción; reemplazo = cadena vacía; tipo = "coherencia"; motivo = qué dice la ficha (o el otro pasaje) y qué dice el texto. Si no hay contradicciones, devuelve una lista vacía.'
  };
  const notes=(styleNotes||'').trim();
  const fin=aiProv()==='gemini'
    ?'\n\nResponde únicamente con un objeto JSON con la clave "propuestas" (lista de propuestas). Máximo 40 propuestas por fragmento, ordenadas según aparecen en el texto.'
    :'\n\nResponde siempre llamando a la herramienta "propuestas". Máximo 40 propuestas por fragmento, ordenadas según aparecen en el texto.';
  const tm=(terms||[]).slice(0,150).join(', ');
  return base+modos[mode]+(notes?'\n\nNotas del autor sobre su estilo (respétalas y úsalas como criterio):\n'+notes:'')+
    (tm&&mode!=='coherencia'?'\n\nNombres propios y términos del autor que NO debes corregir ni proponer cambiar (están escritos así a propósito): '+tm+'.':'')+fin;
}

class AIError extends Error{constructor(status,msg,prov){super(msg);this.status=status;this.prov=prov||aiProv()}}
function aiErrorText(e){
  if(e.name==='AbortError')return 'Revisión cancelada.';
  const P=PROV[e.prov||aiProv()].name;
  if(e instanceof AIError){
    if(e.status===401||(e.prov==='gemini'&&e.status===400&&/api key/i.test(e.message||'')))return 'La clave no es válida. Revísala en los ajustes de '+P+'.';
    if(e.status===403)return 'Esa clave no tiene permiso para usar este modelo.';
    if(e.status===429)return e.prov==='gemini'?'Has llegado al límite de uso gratuito de Gemini (por minuto o por día). Espera un poco o prueba con el otro modelo.':'Demasiadas peticiones seguidas. Espera un minuto y vuelve a intentarlo.';
    if(e.status===400&&/credit|balance/i.test(e.message||''))return 'Tu cuenta de la API no tiene saldo. Añade crédito en console.anthropic.com.';
    if(e.status===404&&e.prov==='gemini')return 'Google no reconoce ese modelo. Prueba con el otro en los ajustes.';
    if(e.status>=500)return 'El servicio de '+P+' está saturado. Inténtalo de nuevo en un momento.';
    return 'Error de '+P+' ('+e.status+'): '+(e.message||'sin detalle');
  }
  if(e instanceof SyntaxError)return P+' ha devuelto una respuesta que no he podido leer. Inténtalo otra vez o con un fragmento más corto.';
  if(!navigator.onLine)return 'Sin conexión a internet.';
  return 'No se pudo contactar con '+P+'. Comprueba la conexión.';
}
async function callClaude(system,user,signal){
  const r=await fetch('https://api.anthropic.com/v1/messages',{
    method:'POST',signal,
    headers:{'content-type':'application/json','x-api-key':AIKEY.get(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model:aiModel(),max_tokens:8000,system,messages:[{role:'user',content:user}],tools:[TOOL],tool_choice:{type:'tool',name:'propuestas'}})
  });
  if(!r.ok){let m='';try{const j=await r.json();m=(j.error&&j.error.message)||''}catch(e){}throw new AIError(r.status,m,'claude')}
  const j=await r.json();
  const tu=(j.content||[]).find(c=>c.type==='tool_use');
  return {proposals:(tu&&tu.input&&Array.isArray(tu.input.propuestas)?tu.input.propuestas:[]),usage:j.usage||{},truncated:j.stop_reason==='max_tokens'};
}
async function callGemini(system,user,signal){
  const model=aiModel();
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
    method:'POST',signal,
    headers:{'content-type':'application/json','x-goog-api-key':AIKEY.get()},
    body:JSON.stringify({
      systemInstruction:{parts:[{text:system}]},
      contents:[{role:'user',parts:[{text:user}]}],
      generationConfig:{responseMimeType:'application/json',responseSchema:GSCHEMA,temperature:0.2,maxOutputTokens:16384}})
  });
  if(!r.ok){let m='';try{const j=await r.json();m=(j.error&&j.error.message)||''}catch(e){}throw new AIError(r.status,m,'gemini')}
  const j=await r.json();
  const cand=(j.candidates||[])[0];
  if(!cand||!cand.content){
    const why=(j.promptFeedback&&j.promptFeedback.blockReason)||(cand&&cand.finishReason)||'';
    throw new AIError(422,'Gemini no ha devuelto texto'+(why?' ('+why+')':'')+'.','gemini');
  }
  let txt=(cand.content.parts||[]).map(p=>p.text||'').join('').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  const data=txt?JSON.parse(txt):{};
  const u=j.usageMetadata||{};
  return {proposals:Array.isArray(data.propuestas)?data.propuestas:[],usage:{input_tokens:u.promptTokenCount||0,output_tokens:u.candidatesTokenCount||0},truncated:cand.finishReason==='MAX_TOKENS'};
}
const callAI=(system,user,signal)=>aiProv()==='gemini'?callGemini(system,user,signal):callClaude(system,user,signal);

function fichasContext(text,it){
  const low=norm(text);
  const rel=S.items.filter(f=>!f.trashed&&f.section==='fi'&&f.kind==='text'&&f.tpl&&(
    (it.links||[]).includes(f.id)||(f.title&&f.title.trim().length>=3&&low.includes(norm(f.title.trim())))));
  let out='',words=0;
  for(const f of rel){
    const lines=(f.fields||[]).filter(x=>(x.value||'').trim()).map(x=>'- '+x.label+': '+x.value.trim().replace(/\s+/g,' '));
    if(!lines.length)continue;
    const block='FICHA ('+(TPL[f.tpl]?TPL[f.tpl].label:'Ficha')+'): '+f.title.trim()+'\n'+lines.join('\n')+'\n\n';
    const w=countWords(block);if(words+w>5000)break;
    out+=block;words+=w;
  }
  return out;
}
function betaContext(it){
  let out='',words=0;const cap=9000;
  const add=(title,body)=>{const b=title+'\n'+body.trim()+'\n\n';const w=countWords(b);if(body.trim()&&words+w<=cap){out+=b;words+=w}};
  for(const f of S.items.filter(x=>!x.trashed&&x.section==='fi'&&x.kind==='text')){
    const fields=(f.fields||[]).filter(x=>(x.value||'').trim()).map(x=>'- '+x.label+': '+x.value.trim()).join('\n');
    add('CONTEXTO ('+(f.title||'Sin título')+'):',[fields,plainOf(f.html||'')].filter(Boolean).join('\n'));
  }
  const ms=S.items.filter(x=>!x.trashed&&x.section==='ms'&&x.kind==='text'&&x.id!==it.id);
  for(const x of ms){const t=plainOf(x.html||'');if(t.trim())add('ESCENA ANTERIOR O DEL PROYECTO ('+(x.title||'Sin título')+'):',t.slice(0,6000))}
  return out;
}
function chunkParagraphs(paras,maxWords=2200){
  const chunks=[];let cur=[],w=0;
  for(const p of paras){
    const n=countWords(p);
    if(cur.length&&w+n>maxWords){chunks.push(cur);cur=[];w=0}
    cur.push(p);w+=n;
  }
  if(cur.length)chunks.push(cur);
  return chunks;
}
function editorParagraphs(){
  return edBlocks().map(b=>b.textContent.replace(/ /g,' ')).filter(t=>t.trim());
}

async function runReview(){
  const A=S.ai;
  if(A.busy)return;
  const it=byId(S.sel);
  if(!it||!$('#ed')){A.msg='Abre una escena en la vista de texto para revisarla.';renderSide();return}
  await flushSave();
  const paras=A.scope==='sel'&&A.mode!=='coherencia'&&A.mode!=='beta'&&A.selText.trim()?A.selText.replace(/\r/g,'').split(/\n+/).filter(t=>t.trim()):editorParagraphs();
  if(!paras.length){A.msg='No hay texto que revisar.';renderSide();return}
  if(aiProv()==='gemini'&&!Pref.get('gok',false)){
    if(!await ask('Con la capa gratuita de Gemini, Google puede usar lo que envíes para mejorar sus productos (así lo indica su página de precios). Se enviará el texto que vas a revisar. No uses este motor con textos que no quieras compartir. ¿Continuar?','Continuar'))return;
    Pref.set('gok',true);
  }
  let pre='';
  if(A.mode==='beta'){
    const ctx=betaContext(it);
    pre=(ctx?'CONTEXTO DEL PROYECTO:\n\n'+ctx:'(Sin escaleta ni fichas en la aplicación: revisa solo el texto.)\n\n')+'TEXTO DE LA ESCENA:\n\n';
  }
  if(A.mode==='coherencia'){
    pre=fichasContext(paras.join('\n'),it);
    if(!pre){A.msg='No hay fichas con datos vinculadas o mencionadas en esta escena. Rellena las fichas de los personajes y lugares que aparecen.';renderSide();return}
    pre='FICHAS DEL AUTOR:\n\n'+pre+'TEXTO DE LA ESCENA:\n\n';
  }
  const chunks=chunkParagraphs(paras,(A.mode==='coherencia'||A.mode==='beta')?4500:2200);
  A.busy=true;A.msg='';A.results=[];A.item=it.id;A.cost=0;A.ctl=new AbortController();
  renderSide();
  const sys=aiSystem(A.mode,S.p.styleNotes,protectedTerms());
  let dropped=0,trunc=false;
  try{
    for(let i=0;i<chunks.length;i++){
      A.msg=chunks.length>1?'Revisando parte '+(i+1)+' de '+chunks.length+'…':'Revisando…';
      renderSide();
      const {proposals,usage,truncated}=await callAI(sys,pre+chunks[i].join('\n\n'),A.ctl.signal);
      trunc=trunc||truncated;
      const m=MODELS[aiModel()];
      if(m.inp!=null)A.cost+=((usage.input_tokens||0)*m.inp+(usage.output_tokens||0)*m.out)/1e6;
      for(const p of proposals){
        if(!p||typeof p.original!=='string'||!p.original.trim()||!TIPOS[p.tipo]){dropped++;continue}
        if(!SOLO_NOTA.includes(p.tipo)&&p.reemplazo===p.original){continue}
        if(!findRange(p.original)){dropped++;continue}
        A.results.push({id:uid(),original:p.original,reemplazo:p.reemplazo||'',tipo:p.tipo,motivo:p.motivo||''});
      }
    }
    A.msg=A.results.length?A.results.length+' propuesta(s).':'No he encontrado nada que cambiar.';
    if(dropped)A.msg+=' ('+dropped+' descartada(s) por no coincidir con el texto.)';
    if(trunc)A.msg+=' La respuesta se cortó: prueba con un fragmento más corto.';
  }catch(e){A.msg=aiErrorText(e)}
  A.busy=false;A.ctl=null;renderSide();
}
function dismissResult(id){S.ai.results=S.ai.results.filter(r=>r.id!==id);renderSide()}
function acceptResult(r){
  if(SOLO_NOTA.includes(r.tipo))return dismissResult(r.id);
  if(replaceInEditor(r.original,r.reemplazo)){dismissResult(r.id)}
  else toast('No encuentro ese fragmento: el texto ha cambiado.');
}
function gotoResult(r){
  const rg=findRange(r.original);
  if(!rg){toast('No encuentro ese fragmento: el texto ha cambiado.');return}
  if(!wide()){S.ui.side='';render({keepCenter:true})}
  selectRange(rg);
}
async function acceptAllAuto(){
  const list=S.ai.results.filter(r=>AUTO.includes(r.tipo));
  if(!list.length)return;
  if(!await ask('Se aplicarán '+list.length+' corrección(es) de ortografía, puntuación y gramática. Podrás deshacer con Ctrl+Z.','Aplicar todas'))return;
  let ok=0;
  for(const r of list){if(replaceInEditor(r.original,r.reemplazo)){ok++;S.ai.results=S.ai.results.filter(x=>x.id!==r.id)}}
  toast(ok+' aplicada(s)'+(ok<list.length?' · '+(list.length-ok)+' no se encontraron':''));
  renderSide();
}

/* ---------- panel de revisión con IA ---------- */
function renderClaude(el){
  const A=S.ai,prov=aiProv(),PN=PROV[prov].name;
  el.append(sideHead('Revisión con IA'));
  const pad=h('div',{class:'pad'});el.append(pad);
  const put=(...xs)=>pad.append(...xs.flat().filter(Boolean));
  const provSw=h('div',{class:'segc',style:'margin-top:6px'},
    ['claude','gemini'].map(v=>h('button',{class:'sg'+(prov===v?' on':''),disabled:A.busy?'':null,onclick:()=>{Pref.set('provider',v);A.results=[];A.msg='';A.cost=0;renderSide()}},PROV[v].name)));
  put(h('label',{class:'lb',style:'margin-top:8px'},'Motor'),provSw);
  if(!AIKEY.get()){
    const k=h('input',{class:'fld',type:'password',placeholder:prov==='gemini'?'AQ.… o AIza…':'sk-ant-…',autocomplete:'off',autocapitalize:'off',spellcheck:'false','aria-label':'Clave de la API'});
    const ok=v=>prov==='gemini'?/^(AIza[\w-]{20,}|AQ\.[\w-]{20,})$/.test(v):/^sk-ant-/.test(v);
    put(
      h('p',{style:'margin-top:14px'},prov==='gemini'?'Para que Gemini revise tus textos necesitas una clave gratuita de Google AI Studio.':'Para que Claude revise tus textos necesitas una clave de la API de Anthropic.'),
      prov==='gemini'?h('ol',{class:'steps'},
        h('li',{},'Entra en ',h('a',{href:'https://aistudio.google.com/apikey',target:'_blank',rel:'noopener'},'aistudio.google.com/apikey'),' con tu cuenta de Google.'),
        h('li',{},'Pulsa «Crear clave de API». No hace falta tarjeta.'),
        h('li',{},'Copia la clave y pégala aquí.')):
      h('ol',{class:'steps'},
        h('li',{},'Entra en ',h('a',{href:'https://console.anthropic.com/settings/keys',target:'_blank',rel:'noopener'},'console.anthropic.com'),' y crea una cuenta.'),
        h('li',{},'Añade unos euros de crédito (con 5 $ revisas muchísimo texto).'),
        h('li',{},'Crea una clave en «API keys» y pégala aquí.')),
      k,
      h('button',{class:'btn pri',style:'margin-top:8px',onclick:()=>{const v=k.value.trim();if(!ok(v)){toast('Esa clave no parece correcta');return}AIKEY.set(v);renderSide()}},'Guardar clave'),
      h('p',{class:'hint'},'La clave se guarda solo en este dispositivo y se envía únicamente a '+(prov==='gemini'?'Google':'Anthropic')+'. Al revisar, el texto de la escena también se envía allí.'+(prov==='gemini'?' Con la capa gratuita, Google puede usar lo que envíes para mejorar sus productos.':'')));
    return;
  }
  const segs=(key,opts)=>{
    const w=h('div',{class:'segc wrap'});
    opts.forEach(([v,l,dis])=>w.append(h('button',{class:'sg'+(A[key]===v?' on':''),disabled:dis?'':null,onclick:()=>{A[key]=v;renderSide()}},l)));
    return w;
  };
  const selWords=countWords(A.selText);
  put(
    h('label',{class:'lb'},'Qué revisar'),
    segs('mode',[['correccion','Corrección'],['estilo','Estilo'],['ambas','Ambas'],['coherencia','Coherencia con las fichas'],['beta','Lector beta']]),
    h('label',{class:'lb'},'Dónde'),
    segs('scope',[['all','Toda la escena'],['sel','Selección'+(selWords?' ('+selWords+')':''),!selWords||A.mode==='coherencia'||A.mode==='beta']]),
    A.mode==='coherencia'?h('p',{class:'hint'},'Compara la escena con las fichas de los personajes y lugares que aparecen en ella. Solo señala contradicciones; no cambia nada.'):A.mode==='beta'?h('p',{class:'hint'},'Lector beta: lee antes la escaleta, las fichas, las notas y las demás escenas que haya en la aplicación, y señala incongruencias, pasajes que no se entienden y errores, explicando el porqué. No cambia tu texto.'):null,
    A.busy?h('button',{class:'btn',style:'margin-top:10px;width:100%',onclick:()=>A.ctl&&A.ctl.abort()},'Cancelar')
      :h('button',{class:'btn pri',style:'margin-top:10px;width:100%',onclick:runReview},A.mode==='beta'?'Lector beta con '+PN:'Revisar con '+PN),
    A.msg?h('p',{class:'aimsg',role:'status'},A.msg):null,
    A.cost>0?h('p',{class:'hint'},'Coste aproximado de esta revisión: '+(A.cost<0.01?'menos de 0,01':A.cost.toFixed(2).replace('.',','))+' $'):null,
    prov==='gemini'?h('p',{class:'hint'},'Capa gratuita de Gemini: sin coste, con límites de uso. Google puede usar lo que envíes para mejorar sus productos.'):null);
  if(A.item&&A.item!==S.sel&&A.results.length)put(h('p',{class:'hint'},'Estas propuestas son de otra escena.'));
  const auto=A.results.filter(r=>AUTO.includes(r.tipo)).length;
  if(auto>1)put(h('button',{class:'btn sm',style:'margin:6px 0',onclick:acceptAllAuto},'Aplicar las '+auto+' correcciones'));
  const list=h('div',{class:'airs'});
  for(const r of A.results){
    const can=!SOLO_NOTA.includes(r.tipo);
    list.append(h('div',{class:'air t-'+r.tipo},
      h('div',{class:'ait'},h('span',{class:'badge'},TIPOS[r.tipo]),
        h('button',{class:'lnk sm',onclick:()=>gotoResult(r)},'Ver en el texto')),
      h('div',{class:'aiq'},h('s',{},r.original),can?[' → ',h('b',{},r.reemplazo||'(quitar)')]:null),
      h('div',{class:'aim'},r.motivo),
      h('div',{class:'aia'},
        can?h('button',{class:'btn sm pri',onclick:()=>acceptResult(r)},'Aceptar'):null,
        h('button',{class:'btn sm',onclick:()=>dismissResult(r.id)},can?'Ignorar':'Entendido'))));
  }
  put(list);
  const notes=h('textarea',{class:'fld',rows:4,placeholder:'Ej.: voz cercana, frases cortas, sin cultismos…','aria-label':'Notas de estilo'});notes.value=S.p.styleNotes||'';
  notes.addEventListener('input',debounce(()=>{S.p.styleNotes=notes.value;touchProject()},400));
  const model=h('select',{class:'fld',onchange:e=>Pref.set(PROV[prov].pref,e.target.value)},
    Object.entries(MODELS).filter(([,m])=>m.p===prov).map(([id,m])=>h('option',{value:id},m.name+' — '+m.note)));
  model.value=aiModel();
  put(h('details',{class:'adv'},h('summary',{},'Ajustes de '+PN),
    h('label',{class:'lb'},'Tu estilo (la IA lo tiene en cuenta)'),notes,
    h('label',{class:'lb'},'Modelo'),model,
    h('button',{class:'btn sm',style:'margin-top:10px',onclick:async()=>{if(await ask('¿Quitar la clave de '+PN+' de este dispositivo?','Quitar')){AIKEY.clear();S.ai.results=[];renderSide()}}},'Quitar la clave de '+PN)));
}
document.addEventListener('selectionchange',()=>{
  const s=getSelection(),e=$('#ed');
  if(e&&s&&s.rangeCount&&s.isCollapsed&&e.contains(s.anchorNode)&&S.ai.selText){
    S.ai.selText='';if(S.ai.scope==='sel')S.ai.scope='all';
  }
  if(e&&s&&s.rangeCount&&!s.isCollapsed&&e.contains(s.anchorNode)){
    const t=s.toString();
    if(t!==S.ai.selText){S.ai.selText=t;if(S.ui.side==='claude'&&!S.ai.busy){clearTimeout(S.ai._t);S.ai._t=setTimeout(()=>{if(S.ui.side==='claude')renderSide()},250)}}
  }
});
