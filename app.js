const m=L.map('map',{crs:L.CRS.EPSG4326,zoomControl:false,zoomSnap:0,maxZoom:13,preferCanvas:true,maxBounds:[[-110,-220],[110,220]]})
m.attributionControl.setPrefix('Leaflet · Natural Earth · <a href="https://github.com/dr5hn/countries-states-cities-database">CSC (ODbL)</a>')
const base=()=>Math.log2(Math.min(innerWidth/486,(innerHeight-70)/216))
function home(){m.setMinZoom(base()-.35);m.setView([15,4],base(),{animate:false})}
home()
if(innerWidth<650&&innerHeight>innerWidth)m.setView([9,-60],Math.min(1.35,Math.log2(innerWidth/160),Math.log2((innerHeight-155)/205)),{animate:false})
window.addEventListener('resize',()=>{
 m.invalidateSize({animate:false})
 m.setMinZoom(Math.min(base()-.35,m.getZoom()))
})
let saved=[],db=[],regions=[],marks=L.layerGroup().addTo(m),labels=L.layerGroup().addTo(m),ready=false
const colors=['#009988','#3984ee','#8656d8','#ed5391','#f76c39','#ecb224'],names=new Intl.DisplayNames('pt',{type:'region'}),country=c=>/^[A-Z]{2}$/.test(c)?names.of(c):c
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function label(y,x,n,cl=''){L.marker([y,x],{interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[0,0],html:'<div class="label '+cl+'">'+esc(n)+'</div>'})}).addTo(labels)}
function drawLabels(){
labels.clearLayers()
if(m.getZoom()<3.1){
for(let a of [[49,-106,'AMÉRICA DO NORTE'],[-14,-60,'AMÉRICA DO SUL'],[52,18,'EUROPA'],[8,19,'ÁFRICA'],[49,91,'ÁSIA'],[-25,136,'OCEANIA'],[2,-129,'Oceano Pacífico','sea'],[23,-38,'Oceano Atlântico','sea'],[-23,77,'Oceano Índico','sea']]){
 if(m.getZoom()<1.5&&a[3]==='sea')continue
 if(m.getZoom()<1.5)a[2]=a[2].replace('AMÉRICA ','AMÉRICA\n')
 label(...a)
}
}else{
let used=[]
function place(y,x,n){if(!m.getBounds().contains([y,x]))return;let p=m.latLngToContainerPoint([y,x]);if(used.some(t=>Math.abs(p.x-t.x)<105&&Math.abs(p.y-t.y)<29))return;used.push(p);label(y,x,n,'country')}
if(m.getZoom()>=5)for(let r of db)if(r.i!=null||m.getZoom()>7)place(r.y,r.x,r.n)
for(let [y,x,c] of centers)place(y,x,country(c))
}}
let centers=[]
m.on('zoomend moveend',drawLabels);drawLabels()
const nations=new Map(),shapes=new Map(),regionIndex=[]
const level=r=>r.whole?0:r.i!=null?1:2
function render(){
marks.clearLayers()
for(let r of [...saved].sort((a,b)=>level(a)-level(b))){
if(r.whole){
 if(shapes.has(r.c))L.geoJSON(shapes.get(r.c),{interactive:false,style:{color:r.color,weight:1.2,fillOpacity:.68}}).addTo(marks)
 continue
}
let layer=r.i!=null?L.geoJSON(regions[r.i],{style:{color:r.color,weight:1.5,fillOpacity:.64}}):L.circleMarker([r.y,r.x],{color:'white',weight:2.5,radius:8,fillColor:r.color,fillOpacity:1})
layer.addTo(m).bindTooltip(esc(r.n)).on('click',e=>{L.DomEvent.stopPropagation(e);r.i!=null?mapChoice(e.latlng.lat,e.latlng.lng):edit(r)})
}
stats.innerHTML=['Países','Estados','Cidades'].map((t,i)=>'<div class=stat><i><img src="'+['earth','layers','map-pin'][i]+'.svg"></i><div><b>'+[new Set(saved.map(r=>r.c)).size,saved.filter(r=>r.i!=null).length,saved.filter(r=>level(r)===2).length][i]+'</b>'+t+'</div></div>').join('')
}
const get=f=>fetch(f+'.json').then(r=>r.json())
const worldReady=get('world2').then(data=>{
L.geoJSON(data,{interactive:false,style:{color:'#adbfc2',weight:.85,fillColor:'#faf9f2',fillOpacity:1}}).addTo(m).bringToBack()
for(let f of data.features){if(!f.geometry)continue;const c=f.properties.iso_a2
if(c==='-1')continue
shapes.set(c,f)
const p=L.geoJSON(f).getBounds().getCenter()
nations.set(c,{whole:true,c,n:country(c),x:p.lng,y:p.lat})
centers.push([p.lat,p.lng,c])}
drawLabels()
})
renderStats()
function renderStats(){if(!saved.length)render()}
Promise.all([get('regions2'),get('cities'),worldReady]).then(([a,b])=>{
regions=a.features
regions.forEach((f,i)=>{if(!f.geometry)return;let p=f.properties,v=L.geoJSON(f).getBounds().getCenter();db.push({i,n:p.name_pt||p.name||p.admin,c:p.iso_a2==='-1'?p.admin:p.iso_a2,y:v.lat,x:v.lng,alt:p.name})})
for(const place of db){
 const f=regions[place.i]
 regionIndex.push({place,bounds:L.geoJSON(f).getBounds(),geometry:f.geometry})
}
db.unshift(...nations.values())
for(let [n,c,s,y,x] of b)db.push({n,c,s,y,x})
for(let r of db)r.key=norm(r.n)
ready=true;render();drawLabels();if(q.value)q.oninput();if(document.getElementById('query'))query.oninput()
})
function dialog(t,html){title.textContent=t;panel.innerHTML=html;box.showModal()}
function info(r){if(r.whole)return "País inteiro";return (r.i!=null?'Estado / região':'Cidade')+' · '+[r.s,country(r.c)].filter(Boolean).join(', ')}
function row(r,fn,el){let b=document.createElement('button');b.innerHTML='<img src="'+(r.whole?'earth':r.i!=null?'layers':'map-pin')+'.svg"><div>'+esc(r.n)+'<small>'+esc(info(r))+'</small></div>';b.onclick=fn;el.append(b)}
function search(input,out,choose=edit){
input.oninput=()=>{let k=norm(input.value.trim());out.replaceChildren();if(!k)return
if(!ready){out.textContent='Carregando…';return}
let matches=db.filter(r=>r.key.startsWith(k)||(r.alt&&norm(r.alt).startsWith(k))).sort((a,b)=>(b.key===k)-(a.key===k)||a.key.length-b.key.length)
if(!matches.length)matches=db.filter(r=>r.key.includes(k))
for(let r of matches.slice(0,40))row(r,()=>{input.blur();input.value='';out.replaceChildren();choose(r)},out)
if(!matches.length&&choose!==edit){out.textContent='Nenhum resultado. Tente outro nome.';return}
if(!matches.length)out.innerHTML='<button onclick="box.close();q.value=\'\';hits.replaceChildren()">Clique no ponto desejado no mapa para cadastrar manualmente.</button>'
}}
search(q,hits)
document.addEventListener('click',e=>{if(!document.getElementById('find').contains(e.target))hits.replaceChildren()})
q.onfocus=()=>q.oninput()
function add(){dialog('Adicionar lugar','<input type=search id=query placeholder="Buscar país, estado ou cidade..."><div class=results id=options></div><p>Você também pode clicar diretamente no mapa para marcar uma cidade.</p>');search(query,options);query.focus()}
function list(){dialog('Meus lugares','<div class=results id=places></div><small>'+(user&&!localOnly?'Salvos na sua conta.':'Salvos neste navegador.')+'</small>');if(!saved.length)places.innerHTML='<p>Você ainda não marcou nenhum lugar.</p><button class=primary onclick="add()">Adicionar lugar</button>'
for(let r of saved)row(r,()=>{box.close();focusPlace(r);edit(r)},places)}
function focusPlace(r){if(r.whole){
 const bounds=L.geoJSON(shapes.get(r.c)).getBounds()
 if(!m.getBounds().contains(bounds.getCenter())||m.getZoom()>4)m.fitBounds(bounds,{maxZoom:6,padding:[30,60]})
 return
}if(r.i!=null)m.fitBounds(L.geoJSON(regions[r.i]).getBounds(),{padding:[Math.min(90,innerWidth*.12),Math.min(100,innerHeight*.18)],maxZoom:8});else m.setView([r.y,r.x],7)}
function edit(r,manual=false,nearby=null){
let idx=saved.findIndex(v=>placeKey(v)===placeKey(r))
let color=saved[idx]?.color||colors[0]
dialog(manual?'Marcar cidade':nearby?'Confirmar lugar':escTitle(r), (manual?'<input id=city placeholder="Nome da cidade" maxlength=80><select id=nation>'+[...new Set(db.map(v=>v.c))].sort((a,b)=>country(a).localeCompare(country(b),'pt')).map(c=>'<option value="'+esc(c)+'" '+(c===r.c?'selected':'')+'>'+esc(country(c))+'</option>').join('')+'</select>':'<small>'+esc(info(r))+'</small>')+'<p>Cor no mapa</p><div class=row id=palette></div><button class=primary id=save>'+(idx<0?'Marcar como visitado':'Salvar cor')+'</button>'+(idx<0?'':'<button id=correct style="width:100%;background:#e3f6f3;color:#00675d;margin-top:10px">Corrigir lugar</button><div class=row><button id=show>Ver no mapa</button><button id=del style="color:#b33">Remover</button></div>'))
if(nearby){
 const choice=document.createElement('select')
 choice.setAttribute('aria-label','Lugar a marcar')
 for(const {place,km} of nearby){
  const distance=km<1?'< 1':Math.round(km)
  choice.add(new Option(place.whole?'País inteiro · '+place.n:place.i!=null?'Região · '+place.n:place.n+' · '+distance+' km',choice.length))
 }
 choice.add(new Option('Digitar outro nome…','manual'))
 choice.value=String(nearby.findIndex(item=>item.place===r))
 choice.onchange=()=>choice.value==='manual'?edit({x:nearby.x,y:nearby.y,c:r.c},true):edit(nearby[choice.selectedIndex].place,false,nearby)
 const help=document.createElement('small')
 help.textContent=r.whole?'A cor preencherá o país inteiro.':'Confira o lugar antes de salvar.'
 panel.prepend(help,choice)
}
function paint(){palette.replaceChildren();colors.forEach((c,i)=>{let b=document.createElement('button');b.className='sw '+(color===c?'chosen':'');b.title=['Verde','Azul','Roxo','Rosa','Laranja','Amarelo'][i];b.style.background=c;b.onclick=()=>{color=c;paint()};palette.append(b)})}paint()
save.onclick=()=>{if(manual){if(!city.value.trim())return city.focus();r.n=city.value.trim();r.c=nation.value}persist({...r,color})}
if(idx>=0){const original=saved[idx]
document.querySelector('#correct').onclick=()=>correctPlace(original)
del.onclick=()=>persist(original,true);show.onclick=()=>{box.close();focusPlace(r)}}
}
function escTitle(r){return r.n}
m.on('click',e=>{if(!ready||hits.children.length)return;let {lat:y,lng:x}=e.latlng;if(Math.abs(y)>90||Math.abs(x)>180)return
mapChoice(y,x)
})
function insideRing(x,y,ring){
 let inside=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
 }
 return inside
}
function locateRegion(y,x){
 for(const {bounds,place,geometry} of regionIndex){
  if(!bounds.contains([y,x]))continue
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates
  if(polygons.some(([outer,...holes])=>insideRing(x,y,outer)&&!holes.some(h=>insideRing(x,y,h))))return place
 }
}
function mapChoice(y,x){
 const state=locateRegion(y,x)
 const nearby=nearestCities(y,x,state?.c)
 const nation=nations.get(state?.c)
 const city=nearby[0]?.place
 if(nation)nearby.unshift({place:nation})
 if(state)nearby.splice(nation?1:0,0,{place:state})
 if(!nearby.length){dialog('Lugar não identificado','<p>Aproxime o mapa e toque em terra ou procure o lugar pelo nome.</p><button class="primary" onclick="add()">Buscar lugar</button>');return}
 nearby.x=x
 nearby.y=y
 const first=m.getZoom()<5?nation||state||city:city||nation||state
 edit(first,false,nearby)
}
// Distância sobre a esfera, inclusive ao atravessar o meridiano de 180°.
function nearestCities(y,x,code){
 const rad=Math.PI/180, cosLat=Math.cos(y*rad)
 const candidates=[]
 for(const place of db){
  if(place.whole||(code&&place.c!==code)||place.i!=null||Math.abs(place.y-y)>0.91)continue
  const a=Math.sin((place.y-y)*rad/2)**2+
   cosLat*Math.cos(place.y*rad)*Math.sin((place.x-x)*rad/2)**2
  const km=12742*Math.asin(Math.sqrt(Math.min(1,a)))
  if(km<=100)candidates.push({place,km})
 }
 return candidates.sort((a,b)=>a.km-b.km).slice(0,6)
}

function correctPlace(original){
 dialog('Corrigir lugar','<p>Substituir <b>'+esc(original.n)+'</b> por qual lugar?</p><input id="replacement" type="search" placeholder="Buscar país, estado ou cidade" autocomplete="off"><div class="results" id="choices"></div><small role="status" id="feedback"></small>')
 const input=document.querySelector('#replacement'),out=document.querySelector('#choices')
 search(input,out,next=>{
  if(saved.some(p=>placeKey(p)===placeKey(next))){
   document.querySelector('#feedback').textContent='Esse lugar já está marcado. Escolha outro ou remova a marcação incorreta.'
   return
  }
  dialog('Confirmar correção','<p>De <b>'+esc(original.n)+'</b><small>'+esc(info(original))+'</small></p><p>Para <b>'+esc(next.n)+'</b><small>'+esc(info(next))+'</small></p><button class="primary" id="applyCorrection">Confirmar troca</button><button id="backToSearch">Escolher outro lugar</button>')
  document.querySelector('#applyCorrection').onclick=()=>persist({...next,color:original.color},false,original)
  document.querySelector('#backToSearch').onclick=()=>correctPlace(original)
 })
 input.focus()
}
