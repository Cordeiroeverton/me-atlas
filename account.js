const client=atlasConfig.url&&atlasConfig.key?supabase.createClient(atlasConfig.url,atlasConfig.key):null
let localOnly=true,loading=!!client,user=null, version=0, writing=false
const placeKey=p=>p.i!=null?'region:'+p.i:JSON.stringify([p.n,p.y,p.x])
const localKey='meu-atlas:guest'
const accountButton=document.querySelector('#account')
function account(){
 if(!client){dialog('Modo local','<p>As marcações ficam neste navegador. A sincronização ainda não foi configurada.</p>');return}
 if(user){
 dialog('Minha conta','<p>'+esc(user.email)+'</p><p>'+(localOnly?'As marcações estão salvas somente neste navegador.':'As marcações desta conta são privadas.')+'</p><button class=primary id=refresh>Atualizar mapa</button><button id=logout>Sair da conta</button>')
 document.querySelector('#refresh').onclick=()=>{box.close();loadPlaces(user)}
 document.querySelector('#logout').onclick=async()=>{const {error}=await client.auth.signOut({scope:'local'});if(error)alert('Não foi possível sair. Tente novamente.')}
 return
 }
 dialog('Entrar no Meu Atlas','<form id=auth><input type=email placeholder="E-mail" autocomplete=email required><p><input type=password placeholder="Senha" autocomplete=current-password required minlength=8></p><button class=primary>Entrar</button><button value=new>Criar conta</button><small role=status></small></form>')
 document.querySelector('#auth').onsubmit=async e=>{
 e.preventDefault()
 const form=e.target,msg=form.querySelector('small'),signup=e.submitter?.value==='new'
 const credentials={email:form.elements[0].value.trim(),password:form.elements[1].value}
 msg.textContent='Aguarde…'
 const {data,error}=signup?await client.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+location.pathname}}):await client.auth.signInWithPassword(credentials)
 msg.textContent=error?'Não foi possível continuar. Confira e-mail, senha e confirmação do cadastro.':!data.session?'Confirme o cadastro pelo e-mail. Depois volte a esta página e entre com sua senha.':''
 }
}
accountButton.onclick=account
async function loadPlaces(next){
 const request=++version
 loading=!!next;localOnly=true;box.close();user=next;saved=[];render()
 accountButton.textContent=next?'Conta':client?'Entrar':'Local'
 if(!next){saved=JSON.parse(localStorage.getItem(localKey)||'[]');if(ready)render();return}
 const all=[]
 for(;;){
 const {data,error}=await client.from('atlas_places').select('place').eq('owner_id',next.id).order('place_id').range(all.length,all.length+499)
 if(request!==version)return
 if(error){
 loading=false
 saved=JSON.parse(localStorage.getItem(localKey+':'+next.id)||'[]')
 if(ready)render()
 accountButton.textContent='Conta · Local'
 alert('A sincronização está indisponível. Suas marcações serão salvas apenas neste navegador. Tente novamente em Conta → Atualizar mapa.')
 return
 }
 all.push(...data.map(d=>d.place))
 if(data.length<500)break
 }
 const pendingKey=localKey+':'+next.id
 const pending=JSON.parse(localStorage.getItem(pendingKey)||'[]')
 if(pending.length){
 const result=await client.from('atlas_places').upsert(pending.map(place=>({owner_id:next.id,place_id:placeKey(place),place})),{ignoreDuplicates:true})
 if(request!==version)return
 if(result.error){loading=false;saved=pending;if(ready)render();accountButton.textContent='Conta · Local';alert('Os dados continuam apenas neste navegador.');return}
 localStorage.removeItem(pendingKey)
 return loadPlaces(next)
 }
 loading=false;localOnly=false;saved=all;if(ready)render()
 const guest=JSON.parse(localStorage.getItem(localKey)||'[]')
 if(guest.length&&confirm('Copiar as marcações locais para '+next.email+' e remover a cópia deste navegador?')){
 const result=await client.from('atlas_places').upsert(guest.map(place=>({owner_id:next.id,place_id:placeKey(place),place})),{ignoreDuplicates:true})
 if(result.error){alert('Não foi possível importar. Os registros locais foram mantidos.');return}
 localStorage.removeItem(localKey)
 if(request===version)loadPlaces(next)
 }
}
async function persist(place,remove=false){
 if(loading)return alert('Aguarde o carregamento da conta.')
 if(writing)return
 writing=true
 const current=version,key=placeKey(place)
 try{
 const list=saved.filter(p=>placeKey(p)!==key)
 if(!remove)list.push(place)
 if(user&&!localOnly){
 const table=client.from('atlas_places')
 const {error}=await (remove?table.delete().eq('owner_id',user.id).eq('place_id',key):table.upsert({owner_id:user.id,place_id:key,place}))
 if(error)throw error
 }else localStorage.setItem(user?localKey+':'+user.id:localKey,JSON.stringify(list))
 if(version!==current)return
 saved=list;render();box.close();if(!remove)focusPlace(place)
 }catch{alert('Não foi possível salvar. Confira sua conexão e tente novamente.')}
 finally{writing=false}
}
if(client)client.auth.onAuthStateChange((event,session)=>{
 if(event==='INITIAL_SESSION'||user?.id!==session?.user.id)setTimeout(()=>loadPlaces(session?.user||null),0)
})
else loadPlaces(null)
