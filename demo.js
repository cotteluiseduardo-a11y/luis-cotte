const localDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const nowDay=()=>localDay(new Date())
const shift=(date,n)=>{let d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDay(d)}
const format=d=>new Date(d+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'short'})
const meta={speed:['Velocidad media','km/h'],load:['Carga de sesión','UA'],hydration:['Sudoración','L/h'],bmr:['Gasto en reposo','kcal/día']}
const catalog=Promise.all(['./catalog.json','./titles.json'].map(url=>fetch(url).then(r=>r.json())))
let tab='Semana',date=nowDay(),series='load',uid=0,epoch=0
const text=x=>esc(x).replaceAll('"','&quot;')
const amount=(s,r,k)=>s+' × '+r+' · '+k+' kg'
const controls=(x={})=>`<div class="nums">${[['sets','Series',100],['reps','Reps',10000],['kg','Carga (kg)',2000]].map(([k,l,m])=>`<label>${l}<input name="${k}" type="number" min="${k==='kg'?0:1}" step="${k==='kg'?'any':1}" max="${m}" value="${x[k]??''}" required></label>`).join('')}</div><label>Notas<input name="note" maxlength="500" value="${text(x.note||'')}"></label>`
async function panel(u,admin){
 const version=++epoch,box=document.querySelector('#space')
 if(!u||!box)return
 const result=await api('ficha',{id:u.id}),[items,titles]=await catalog
 if(!result||version!==epoch||!box.isConnected)return
 uid=u.id
 const records=result.records,kind=k=>records.filter(r=>r.kind===k)
 const tasks=kind('task'),logs=kind('log'),metrics=kind('metric'),sub=kind('sub').at(-1)
 const by=new Map(items.map(x=>[x.id,x])),name=id=>esc(by.get(id)?.n||id)
 const tabs=['Semana','Progreso','Mediciones','Mensajes','Cuenta']
 function draw(){
 const start=shift(date,-((new Date(date+'T12:00:00').getDay()+6)%7)),days=Array.from({length:7},(_,i)=>shift(start,i))
 const daily=tasks.filter(t=>t.date===date)
 const tabsHTML=tabs.map(k=>`<button data-tab="${k}" aria-pressed="${k===tab}">${k}</button>`).join('')
 let html=''
 if(tab==='Semana'){
 html=`<div class="row"><button data-day="${shift(date,-7)}" aria-label="Semana anterior">←</button><b>${format(start)} – ${format(days[6])} · ${date.slice(0,4)}</b><button data-day="${shift(date,7)}" aria-label="Semana siguiente">→</button></div><div class="days">${days.map((d,i)=>`<button data-day="${d}" aria-pressed="${d===date}">${'LMXJVSD'[i]}<strong>${+d.slice(-2)}</strong>${tasks.some(t=>t.date===d)?'●':'·'}</button>`).join('')}</div><div class="row"><h2>${date===nowDay()?'Hoy':format(date)}</h2><button data-day="${nowDay()}">Hoy</button></div>`
 if(!daily.length)html+='<p>Sin ejercicios asignados para este día.</p>'
 html+=daily.map(t=>{
 const log=logs.find(x=>x.task===t.id),videos=by.get(t.exercise).v
 return `<article><small>${log?'COMPLETADO ✓':'PROGRAMADO'} · ${t.exercise}</small><h3>${name(t.exercise)}</h3><b>${amount(t.sets,t.reps,t.kg)}</b><pre>${esc(t.note)}</pre>${videos.map(([type,id],i)=>`<button data-video="${type}" data-src="${id}">▶ Ver técnica${videos.length>1?' '+(i+1):''}</button>`).join('')||'<p>Sin video asociado</p>'}<div class="player"></div>${log?'<p>Realizado · '+amount(log.sets,log.reps,log.kg)+'</p><pre>'+esc(log.note)+'</pre>':''}
 ${admin?(!log?'<button class="plain" data-remove="'+t.id+'">Quitar</button>':''):`<details><summary>${log?'Editar registro':'Registrar lo realizado'}</summary><form data-action="registro"><input type="hidden" name="task" value="${t.id}">${controls(log||{...t,note:''})}<button>Guardar registro</button></form></details>`}</article>`
 }).join('')
 if(u.plan)html+='<article class="plan"><h2>Indicaciones generales</h2><pre>'+esc(u.plan)+'</pre></article>'
 }
 if(tab==='Progreso'||tab==='Mediciones'){
 const metric=tab==='Mediciones',keys=metric?Object.keys(meta):[...new Set(logs.map(l=>l.exercise))]
 if(!keys.includes(series))series=keys[0]
 const points=(metric?metrics.filter(m=>m.key===series).map(m=>[localDay(new Date(m.stamp)),m.value,'']):logs.filter(l=>l.exercise===series).map(l=>[l.date,l.kg,l.sets+' × '+l.reps])).sort((a,b)=>a[0].localeCompare(b[0]))
 const unit=metric?meta[series][1]:'kg'
 html='<h2>'+(metric?'Mediciones guardadas':'Carga por ejercicio')+'</h2>'
 if(keys.length)html+='<label>Elegí una serie<select id="series">'+keys.map(k=>'<option value="'+k+'" '+(series===k?'selected':'')+'>'+(metric?meta[k][0]:name(k))+'</option>').join('')+'</select></label>'
 if(metric&&!admin)html+='<a class="go" href="/?'+series+'#lab">Abrir calculadora ↗</a>'
 if(!points.length)html+='<p>Todavía no hay registros para mostrar.</p>'
 else{
 const tail=points.slice(-10),max=Math.max(...tail.map(x=>x[1]),1)
 html+='<p>Últimos '+tail.length+' registros · '+unit+'</p><div class="chart">'+tail.map(([d,v])=>'<div><b>'+v+'</b><span style="height:'+Math.max(2,Math.round(108*v/max))+'px"></span>'+d.slice(8)+'/'+d.slice(5,7)+'</div>').join('')+'</div><h3>Historial completo</h3>'+points.reverse().map(([d,v,f])=>'<div class="row"><span>'+d.split('-').reverse().join('/')+'</span><span>'+f+'</span><b>'+v+' '+unit+'</b></div>').join('')
 }
 }
 if(tab==='Mensajes')html='<div class="row"><h2>Conversación</h2><button data-refresh>Actualizar</button></div>'+kind('msg').map(m=>'<article class="'+(m.from===(admin?'admin':'client')?'mine':'')+'"><small>'+esc(m.from==='admin'?'Luis Cotté':u.name)+' · '+new Date(m.stamp).toLocaleString('es-AR')+'</small><pre>'+esc(m.text)+'</pre></article>').join('')+'<form id="mensaje"><label>Mensaje para '+esc(admin?u.name:'Luis')+'<textarea name="text" rows="3" required maxlength="1200"></textarea></label><button>Enviar</button></form>'
 if(tab==='Cuenta'){
 const topics=(u.interests+' '+u.plan).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const ids=[...new Set([/futbol|velocidad|sprint/.test(topics)?'sprint':'agenda',/nutri|comida|alimenta/.test(topics)?'comida':/hidrata|sudor/.test(topics)?'tasa-de-sudoracion':/velocidad|futbol/.test(topics)?'velocidad-media':'carga-de-sesion',...metrics.slice(-1).map(m=>({speed:'velocidad-media',load:'carga-de-sesion',hydration:'tasa-de-sudoracion',bmr:'gasto-en-reposo'})[m.key])])]
 html='<h2>Suscripción</h2><p>'+(sub?esc(sub.name)+' · '+(sub.status==='Activo'&&sub.until<nowDay()?'Vencido':sub.status)+' · hasta '+sub.until:'Sin plan registrado')+'</p>'
 html+='<h2>Lecturas sugeridas</h2>'+ids.map(id=>'<a class="go" href="./#leer-'+id+'">'+esc(titles[id])+' ↗</a>').join('')
 }
 let pending=[]
 if(!admin)try{const saved=JSON.parse(sessionStorage.getItem('lc-pending'));if(Array.isArray(saved))pending=saved.filter(x=>typeof x==='string').slice(0,22)}catch{}
 const badge='<article><b>'+(sub?esc(sub.name)+' · '+(sub.status==='Activo'&&sub.until<nowDay()?'Vencido':esc(sub.status))+' · '+sub.until:'Sin suscripción activa')+'</b>'+
 (pending.length?'<p>Selección sin confirmar · '+pending.map(esc).join(' · ')+'</p><a data-resume href="./#performance">Volver a mi selección →</a>':'')+'</article>'
 if(tab==='Cuenta')html+=kind('purchase').map(x=>'<article>'+esc(x.items.join(' · '))+' · ARS '+x.total.toLocaleString('es-AR')+' · '+esc(x.status)+'</article>').join('')
 box.innerHTML=badge+'<nav>'+tabsHTML+'</nav><section>'+html+'</section>'
 const resume=box.querySelector('[data-resume]');if(resume)resume.onclick=()=>sessionStorage.setItem('lc-resume','1')
 const term=box.querySelector('#term')
 if(term){const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 term.oninput=()=>{box.querySelector('#exercise').innerHTML=items.filter(x=>norm(x.id+' '+x.n).includes(norm(term.value))).map(x=>'<option value="'+x.id+'">'+x.id+' · '+esc(x.n)+'</option>').join('')};term.oninput()}
 const select=box.querySelector('#series');if(select)select.onchange=()=>{series=select.value;draw()}
 }
 box.onclick=e=>{
 const el=e.target.closest('button');if(!el||el.form)return
 const d=el.dataset;msg.textContent=''
 if(d.tab)tab=d.tab
 else if(d.day)date=d.day
 else if(d.video){
 const wrap=el.closest('article').querySelector('.player')
 if(wrap.dataset.src===d.src){wrap.replaceChildren();wrap.dataset.src='';return}
 const frame=document.createElement('iframe')
 frame.src=d.video==='Drive'?'https://drive.google.com/file/d/'+d.src+'/preview':'https://www.youtube-nocookie.com/embed/'+d.src+'?playsinline=1'
 frame.title='Demostración del ejercicio';frame.allowFullscreen=true;wrap.dataset.src=d.src;wrap.replaceChildren(frame);return
 }else if(d.remove){if(confirm('¿Quitar el ejercicio programado?'))action('borrar',{task:+d.remove});return}
 else if('refresh' in d){show();return}
 else return
 draw()
 }
 draw()
}

const root=document.querySelector('#root'),msg=document.querySelector('#status'),exit=document.querySelector('#exit')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

const profile={id:1,name:'Usuario',interests:'Fútbol y fuerza',plan:'Semana de ejemplo · Podés explorar las secciones y registrar tu entrenamiento. Los cambios se borran al recargar.'}
const records=[{id:1,kind:'task',exercise:'LC0001',date:nowDay(),sets:3,reps:8,kg:12,note:'Ejemplo de sesión'},{id:2,kind:'sub',name:'Seguimiento',status:'Activo',until:shift(nowDay(),20)},{id:3,kind:'msg',text:'¿Cómo te sentiste esta semana?',from:'admin',stamp:Date.now()},{id:4,kind:'metric',key:'speed',value:21.6,stamp:Date.now()},...[8,10,12].map((kg,i)=>({id:i+5,kind:'log',task:i+10,exercise:'LC0001',date:shift(nowDay(),7*i-21),sets:3,reps:8,kg}))]
async function api(){return {records}}
function show(){panel(profile,false)}
function action(k,x){if(k==='mensaje')records.push({kind:'msg',text:x.text,from:'client',stamp:Date.now()})
if(k==='registro'){let old=records.find(y=>y.kind==='log'&&y.task===1);if(old)Object.assign(old,x);else records.push({...x,kind:'log',exercise:'LC0001',date:nowDay()})}
show()}

const code='',reset=false
function login(mode=code?(reset?'reset':'activar'):'login'){
 exit.hidden=true;msg.textContent=''
 const reg=mode==='registro',forgot=mode==='recovery',active=mode==='activar'||mode==='reset',newPass=reg||active
 const demo=typeof demoStart==='function'
 const title=forgot?'Recuperar contraseña':reg?'Crear mi cuenta':mode==='reset'?'Elegí una nueva contraseña':active?'Activá tu cuenta':'Iniciar sesión'
 const field=(title,name,type,auto,extra='')=>`<label>${title}<input type="${type}" name="${name}" required autocomplete="${demo?'off':auto}" ${extra} ${demo?'readonly value="'+({name:'Usuario',username:'usuario.demo',email:'usuario@example.org',password:'ClaveDeDemostracion',repeat:'ClaveDeDemostracion'})[name]+'"':''}></label>`
 const mail=field('Correo electrónico','email','email','email','maxlength="200"')
 const ident=field('Usuario o correo electrónico','email','text','username','autocapitalize="none" spellcheck="false" maxlength="200"')
 const pass=field(newPass?'Nueva contraseña':'Contraseña','password','password',newPass?'new-password':'current-password','minlength="15" maxlength="256"')
 const help='https://wa.me/5491123017942?text='+encodeURIComponent('Hola, Luis. Necesito recuperar el acceso a mi cuenta de entrenamiento. ¿Me ayudás a verificar mi identidad?')
 const recovery=`<p>Escribime por WhatsApp. Cuando confirme tu identidad, te voy a pasar un enlace de un solo uso para crear una contraseña nueva.</p><p>El enlace dura 15 minutos. Nunca me envíes tu contraseña.</p>${demo?'<button type="button" data-screen="reset">Simular recepción del enlace</button>':'<a class="recoverLink" target="_blank" rel="noopener noreferrer" href="'+help+'">Pedir ayuda a Luis por WhatsApp</a>'}<button class="plain" type="button" data-screen="login">Volver a iniciar sesión</button>`
 root.innerHTML=`<div class="login"><h1>Mi entrenamiento</h1><section>${!active&&!forgot?`<div class="authnav"><button type="button" data-screen="login" aria-pressed="${!reg}">Iniciar sesión</button><button type="button" data-screen="registro" aria-pressed="${reg}">Registrarse</button></div>`:''}
 ${active||forgot?'<h2>'+title+'</h2>':''}${demo?'<p class="info">Demostración con datos ficticios. No se crean cuentas ni se envían mensajes.</p>':''}
 ${forgot?recovery:`<form id="${active?'activar':mode}" method="post" autocomplete="${demo?'off':'on'}">
 ${reg?field('Nombre','name','text','given-name','maxlength="80"')+field('Usuario','username','text','username','minlength="3" maxlength="32" autocapitalize="none" pattern="[a-zA-Z0-9._]{3,32}" title="Entre 3 y 32 letras sin acentos, números, puntos o guiones bajos"')+'<small>3 a 32 letras sin acentos, números, puntos o guiones bajos.</small>':''}
 ${newPass?mail:ident}${pass}${newPass?'<p>Usá al menos 15 caracteres.</p>'+field('Repetí la contraseña','repeat','password','new-password','minlength="15" maxlength="256"'):''}
 <label class="reveal"><input type="checkbox" id="reveal"> Mostrar contraseña</label>
 <button class="primary" type="submit">${mode==='reset'?'Guardar nueva contraseña':reg?'Crear cuenta de alumno':active?'Activar mi cuenta':'Ingresar'}</button>
 </form>${newPass?'':'<button class="plain" data-screen="recovery">Recuperar contraseña</button>'}`}</section><a class="back" href="./">Volver al inicio</a></div>`
 root.querySelectorAll('[data-screen]').forEach(b=>b.onclick=()=>login(b.dataset.screen))
 const toggle=root.querySelector('#reveal')
 if(toggle)toggle.onchange=()=>root.querySelectorAll('[name=password],[name=repeat]').forEach(el=>el.type=toggle.checked?'text':'password')
 const form=root.querySelector('form')
 if(form)form.addEventListener('submit',e=>{
 e.preventDefault()
 if(newPass&&form.elements.password.value!==form.elements.repeat.value){e.stopPropagation();msg.textContent='Las contraseñas no coinciden.';form.elements.repeat.focus();return}
 if(demo){e.stopPropagation();demoStart(mode)}
 })
}

function demoStart(mode){
 if(mode==='reset'){login();msg.textContent='Simulación completada. Podés volver a ingresar.';return}
 exit.hidden=false;exit.textContent='Cerrar sesión';exit.onclick=()=>{for(const k of ['lc-pending','lc-cart-v279','lc-resume','lc-sports'])try{sessionStorage.removeItem(k)}catch{};location.reload()}
 if(mode==='registro'){records.length=0;profile.plan='Tu entrenador todavía no asignó una rutina.';profile.interests=''}
 root.innerHTML='<h1>Hola, Usuario</h1><p>Vista de alumno · Datos ficticios. Los mensajes no se envían y los cambios son temporales.</p><div id="space"></div>'
root.onsubmit=e=>{e.preventDefault();const f=e.target,x=Object.fromEntries(new FormData(f));for(const k of ['sets','reps','kg','task'])if(k in x)x[k]=Number(x[k]);action(f.dataset.action||f.id,x)}
show()
}
login()