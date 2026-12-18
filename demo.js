'use strict';
/* Recorrido inicial y proyecto de ejemplo */

const TOUR=[
  {t:'Bienvenida a Entrelíneas',i:'quill',p:[
    'Un taller de escritura que vive en tu navegador. No hay cuenta ni servidor: tus textos se guardan en este dispositivo.',
    'Funciona en ordenador y en el móvil, y se puede instalar como aplicación desde el menú del navegador.',
    'Pulsa Ctrl+K (o ⌘K) en cualquier momento para buscar cualquier orden.']},
  {t:'Escribe y organiza',i:'book',p:[
    'A la izquierda está el manuscrito: capítulos (carpetas) y escenas. Arrastra para reordenar, dobla o divide escenas desde el menú de cada una.',
    'Arriba cambias de vista: Texto, Tableros (corcho de fichas), Escaleta y Esquema. Alt+1 a Alt+4 también sirven.',
    'El modo concentración (icono de pantalla) deja solo el texto, con la línea centrada y el resto atenuado si lo activas en Aspecto.']},
  {t:'Fichas, relaciones y tiempo',i:'user',p:[
    'Personajes, lugares y objetos tienen su ficha con campos y foto. Vincúlalos a las escenas donde aparecen.',
    'Desde el editor puedes abrir el panel «Consulta» para leer una ficha o una escena mientras escribes otra.',
    'El mapa de relaciones dibuja cómo se conectan tus personajes; la línea temporal ordena las escenas y los hechos por fecha.']},
  {t:'Revisa',i:'list',p:[
    'El análisis de estilo señala repeticiones, adverbios en -mente, gerundios, frases largas y muletillas sin usar internet ni IA.',
    '«Revisar» usa Claude o Gemini como corrector y editor de estilo: propone cambios que tú aceptas o descartas uno a uno. Necesitas tu propia clave; se guarda solo en este dispositivo y solo se envía al proveedor que elijas.',
    'Las marcas te dejan anotar pasajes para volver luego, y el dictado transcribe tu voz.']},
  {t:'Cuida tu libro',i:'shield',p:[
    'Los datos viven en este navegador: si borras los datos del sitio, se pierden. Haz copias de seguridad desde el menú.',
    'En Chrome o Edge de ordenador puedes elegir una carpeta (de Drive, OneDrive o Dropbox) y la app guardará allí una copia automática.',
    'En el móvil, «Compartir copia» la manda a tu correo o a tu nube.']},
  {t:'Maqueta y publica',i:'book',p:[
    'En «Maquetación del libro» eliges estilo, tamaño de página, portada, páginas preliminares e imágenes.',
    'Exporta a Word, EPUB o PDF. El modo imprenta ajusta los márgenes a las exigencias de Amazon KDP.',
    'Si quieres verlo todo en funcionamiento, crea el proyecto de ejemplo: es corto, se puede borrar cuando quieras.']}
];

function openTour(){
  let n=0;
  const body=h('div',{class:'tour'});
  const dots=h('div',{class:'tdots'});
  const foot=h('div',{class:'mf'});
  const {dlg,close}=modal('Recorrido',body,[],{sticky:true,cls:'tourm'});
  dlg.querySelector('.mc').append(foot);
  const fin=()=>{Pref.set('tourDone',true);close()};
  dlg.addEventListener('close',()=>Pref.set('tourDone',true));
  function draw(){
    const s=TOUR[n];
    body.innerHTML='';
    body.append(h('div',{class:'tico',html:ico(s.i,30)}),h('h3',{},s.t),...s.p.map(x=>h('p',{},x)));
    dots.innerHTML='';TOUR.forEach((_,i)=>dots.append(h('i',{class:i===n?'on':''})));
    body.append(dots);
    foot.innerHTML='';
    foot.append(
      n>0?h('button',{class:'btn',onclick:()=>{n--;draw()}},'Atrás'):h('button',{class:'btn',onclick:fin},'Saltar'),
      n<TOUR.length-1
        ?h('button',{class:'btn pri',onclick:()=>{n++;draw()}},'Siguiente')
        :h('span',{class:'tend'},h('button',{class:'btn',onclick:fin},'Empezar vacío'),h('button',{class:'btn pri',onclick:async()=>{fin();await createExample()}},'Crear el proyecto de ejemplo')));
  }
  draw();
}

/* ---------- proyecto de ejemplo ---------- */
async function createExample(){
  const p={id:uid(),name:'Ejemplo · El taller de la calle Ancha',author:'Ejemplo',created:Date.now(),updated:Date.now(),goal:3000,sessionGoal:0,
    styleNotes:'Voz cercana y sobria. Frases cortas y concretas, sin adornos ni tópicos.',
    book:{style:'clasico',trim:'estandar',front:{title:true,subtitle:'Un relato de muestra',copyright:true,copyrightText:'',dedication:'Para quien deja cosas sin explicar.',epigraph:'',epigraphBy:'',toc:false},back:{ack:'',about:'',aboutTitle:'Sobre el autor'}}};
  await DB.put('projects',p);S.p=p;S.items=[];
  const mk=(kind,section,parent,title,tpl)=>{const it=newItemObj(kind,section,parent,title,tpl);S.items.push(it);reindex();return it};
  const setF=(it,vals)=>{for(const f of it.fields)if(vals[f.label]!=null)f.value=vals[f.label]};
  const P=s=>s.map(x=>'<p>'+x+'</p>').join('');

  const fPers=mk('folder','fi',null,'Personajes'),fLug=mk('folder','fi',null,'Lugares'),fNot=mk('folder','fi',null,'Notas');
  const amparo=mk('text','fi',fPers.id,'Amparo','character');
  setF(amparo,{'Rol en la historia':'Protagonista. Hija de Leandro; relojera casi sin querer.','Edad':'38',
    'Aspecto físico':'Manos pequeñas y firmes; un lápiz detrás de la oreja que olvida que lleva.',
    'Personalidad':'Terca, concreta, poco dada a preguntar lo que le duele.',
    'Qué quiere (motivación)':'Entender a su padre ahora que ya no puede preguntarle.',
    'Miedo o herida':'Que él nunca llegara a contarle quién era del todo.'});
  const leandro=mk('text','fi',fPers.id,'Leandro','character');
  setF(leandro,{'Rol en la historia':'Padre de Amparo, relojero. Ha muerto antes de que empiece el relato.','Personalidad':'Callado y meticuloso. Hombre de secretos pequeños.',
    'Pasado':'Hubo una Rosa antes de la madre de Amparo.'});
  const rosa=mk('text','fi',fPers.id,'Rosa','character');
  setF(rosa,{'Rol en la historia':'Misterio. Aparece en una etiqueta y en una fotografía.','Edad':'Joven en la foto; hoy, desconocida.'});
  const taller=mk('text','fi',fLug.id,'El taller de la calle Ancha','place');
  setF(taller,{'Tipo de lugar':'Taller de relojería, planta baja de un edificio de los años cincuenta.',
    'Atmósfera y sentidos':'Aceite de máquina, café recalentado, el tic-tac de relojes ajenos que esperan dueño.',
    'Importancia en la historia':'Es lo único que el padre dejó sin explicar.'});
  const reloj=mk('text','fi',fNot.id,'El reloj de bolsillo','object');
  setF(reloj,{'Descripción':'Reloj de bolsillo, con cadena. No funciona. Etiqueta de cartón: «Para Rosa. No funciona. Que no se lo arregle nadie.»',
    'Qué significa':'Lo que el padre guardó sin decirlo.','Dónde aparece':'Cajón de abajo del taller.'});
  const guia=mk('text','fi',fNot.id,'Cómo usar este ejemplo','note');
  setF(guia,{'Resumen':'Este proyecto es de muestra. Abre las escenas y mira cómo están vinculadas a sus fichas; prueba el análisis de estilo, el panel «Consulta», las marcas y la maquetación. Puedes borrarlo desde la pantalla de inicio cuando quieras.'});

  const c1=mk('folder','ms',null,'Capítulo 1');c1.synopsis='Amparo abre por fin el taller y encuentra el reloj.';
  const e1=mk('text','ms',c1.id,'Las llaves');
  e1.html=P(['El taller olía a aceite de máquina y a café recalentado, igual que cuando él vivía. Amparo dejó las llaves en el cuenco de latón y no encendió la luz.',
    'Fuera, la calle Ancha seguía con sus cosas: una persiana que subía a tirones, un motor sin ganas de arrancar, alguien llamando a gritos a un crío que no volvía.',
    'Hacía tres semanas del entierro y todavía no había abierto ni un cajón. Cada mañana pasaba por delante, miraba la cerradura y seguía hasta el trabajo, como quien rodea un charco.',
    '—Hoy sí —dijo en voz alta.',
    'Le sonó ridículo. En aquel sitio nadie había hablado nunca de más.']);
  e1.synopsis='Amparo entra en el taller de su padre por primera vez desde el entierro.';e1.status='Revisión';e1.links=[amparo.id,taller.id,leandro.id];
  const e2=mk('text','ms',c1.id,'Para Rosa');
  e2.html=P(['El cajón de abajo se atascaba; había que levantarlo un poco y tirar, un gesto que sus manos recordaban mejor que ella. Entre muelles sueltos y lupas con la goma reseca encontró un reloj de bolsillo, de esos que ya nadie quiere, con una etiqueta de cartón atada a la cadena.',
    'La letra de su padre, apretada, de quien escribe poco y piensa mucho:',
    '«Para Rosa. No funciona. Que no se lo arregle nadie.»',
    'Amparo se quedó con el reloj en la palma, notando el peso. No conocía a ninguna Rosa. Conocía a su madre, a sus tías, a la vecina del tercero, que lo sabía todo de todos. Ninguna se llamaba así.',
    'Y le dolió, tonta, que hubiera algo suyo que ella no sabía.']);
  e2.synopsis='El reloj y la etiqueta: un nombre que Amparo no conoce.';e2.status='Borrador';e2.links=[amparo.id,reloj.id,rosa.id,leandro.id];
  const c2=mk('folder','ms',null,'Capítulo 2');c2.synopsis='La fotografía.';
  const e3=mk('text','ms',c2.id,'La cuerda');
  e3.html=P(['Esa noche no durmió. A las siete ya estaba otra vez en el taller, con el reloj sobre el paño verde y la lámpara bien baja, como había aprendido a ponerla viéndolo trabajar.',
    '«Que no se lo arregle nadie.» Lo había escrito él, que arreglaba cualquier cosa y no soportaba ver un mecanismo parado.',
    'Le dio cuerda. Una sola vuelta, despacio, con dos dedos.',
    'El reloj siguió sin andar. Pero la tapa de atrás, floja de tantos años, se abrió con un clic pequeño y dejó ver una fotografía doblada en cuatro: una mujer joven que sonreía a alguien fuera del encuadre. Detrás, con la misma letra apretada, un nombre, Rosa, y una fecha.',
    'La fecha era de antes de que sus padres se conocieran.']);
  e3.synopsis='Amparo da cuerda al reloj y aparece una fotografía.';e3.status='Borrador';e3.links=[amparo.id,reloj.id,rosa.id,taller.id];
  for(const it of [e1,e2,e3])it.words=countWords(it.html);
  p.hist={};
  await DB.putMany('items',S.items);await DB.put('projects',p);
  Pref.set('sel_'+p.id,e1.id);
  S.exampleRefs={amparo,leandro,rosa,taller,reloj,e1,e2,e3,c1,c2};
  if(typeof seedExampleExtras==='function')await seedExampleExtras(S.exampleRefs);
  await openProject(p.id);
  toast('Proyecto de ejemplo creado. Puedes borrarlo desde la pantalla de inicio.');
}

/* relaciones y hechos del proyecto de ejemplo */
async function seedExampleExtras(r){
  r.e1.when='Día 1';r.e2.when='Día 1';r.e3.when='Día 2';
  S.p.rels=[
    {id:uid(),a:r.amparo.id,b:r.leandro.id,type:'familia',note:'hija de'},
    {id:uid(),a:r.leandro.id,b:r.rosa.id,type:'secreto',note:'un pasado que no contó'},
    {id:uid(),a:r.amparo.id,b:r.rosa.id,type:'otro',note:'la busca sin conocerla'}
  ];
  S.p.events=[
    {id:uid(),title:'Rosa posa para la fotografía',when:'1979',note:'Alguien fuera del encuadre sostiene la cámara.',links:[r.rosa.id,r.leandro.id]},
    {id:uid(),title:'Entierro de Leandro',when:'Día -21',note:'Amparo no abre el taller en tres semanas.',links:[r.amparo.id,r.leandro.id]}
  ];
  await DB.putMany('items',[r.e1,r.e2,r.e3]);await DB.put('projects',S.p);
}
