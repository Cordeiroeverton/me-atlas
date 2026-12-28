const client=atlasConfig.url&&atlasConfig.key?supabase.createClient(atlasConfig.url,atlasConfig.key):null
let localOnly=true,loading=!!client,user=null, version=0, writing=false
const placeKey=p=>p.whole?'country:'+p.c:p.i!=null?'region:'+p.i:JSON.stringify([p.n,p.y,p.x])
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
 authScreen(false)
}
function authMessage(error){
 const denied='O envio para este endereço não está autorizado. Use o e-mail da sua conta do Supabase. Para aceitar outros endereços, configure o SMTP do projeto.'
 const limited='Limite de envio atingido. Verifique a caixa de entrada e o spam. Se não recebeu a mensagem, aguarde antes de tentar novamente.'
 const messages={
  email_address_not_authorized:denied,
  email_address_invalid:'Confira o endereço de e-mail. O provedor recusou esse endereço.',
  email_not_confirmed:'Confirme seu e-mail antes de entrar. Verifique também a pasta de spam.',
  invalid_credentials:'E-mail ou senha incorretos. Se ainda não tem conta, escolha Criar conta.',
  email_exists:'E-mail já cadastrado. Use Entrar.',
  user_already_exists:'Conta já cadastrada. Use Entrar.',
  weak_password:'Escolha uma senha mais forte com pelo menos 8 caracteres, letras, números e símbolos.',
  over_email_send_rate_limit:limited,
  over_request_rate_limit:'Muitas tentativas. Aguarde alguns minutos antes de repetir.',
  signup_disabled:'O cadastro está desativado no projeto Supabase.',
  email_provider_disabled:'O acesso por e-mail está desativado no Supabase.',
  otp_expired:'O link expirou. Solicite uma nova confirmação.'
 }
 const detail=error.message||''
 const code=error.code||error.status
 const reason=messages[error.code]||(/not authorized/i.test(detail)?denied:
 /sending confirmation|sending email/i.test(detail)?'Falha no envio da confirmação. Verifique o serviço de e-mail do projeto.':
 error.status===429?limited:
 /fetch|network|offline/i.test(detail)?'Sem conexão com o Supabase. Confira sua internet e tente de novo.':
 'O Supabase não concluiu a operação. Informe o código abaixo para diagnóstico.')
 return reason+(code?' ('+code+')':'')
}
function authScreen(signup,email=''){
 const action=signup?'Criar conta':'Entrar'
 dialog(signup?'Criar conta':'Entrar no Meu Atlas',
 '<form id="auth"><label>E-mail<input name="email" type="email" autocomplete="email" required></label><p><label>Senha<input name="password" type="password" autocomplete="'+(signup?'new':'current')+'-password" required '+(signup?'minlength="8"':'')+'></label>'+(signup?'<small>Use pelo menos 8 caracteres. Escolha uma senha própria para o mapa.</small>':'')+'</p><button type="submit" class="primary">'+action+'</button><p role="status" style="overflow-wrap:anywhere;margin:12px 0"></p><button type="button" id="changeMode">'+(signup?'Já tenho conta. Entrar':'Criar conta')+'</button><button type="button" id="resend" hidden style="display:none">Reenviar confirmação</button></form>')
 const form=document.querySelector('#auth'),msg=form.querySelector('[role=status]'),fields=form.elements
 fields.email.value=email
 fields.changeMode.onclick=()=>authScreen(!signup,fields.email.value.trim())
 function offerResend(){
  fields.resend.hidden=false
  fields.resend.style.display='flex'
 }
 let busy=false
 async function submit(resend){
  if(busy||!fields.email.reportValidity())return
  busy=true
  const credentials={email:fields.email.value.trim(),password:fields.password.value}
  const options={emailRedirectTo:location.origin+location.pathname}
  const buttons=form.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  msg.textContent='Aguarde…'
  try{
   const {data,error}=await (resend?client.auth.resend({type:'signup',email:credentials.email,options}):
    signup?client.auth.signUp({...credentials,options}):client.auth.signInWithPassword(credentials))
   if(error)throw error
   if(data?.session){msg.textContent='Entrando…';return}
   fields.password.value=''
   msg.textContent='Verifique sua caixa de entrada e o spam para confirmar o cadastro. Se já confirmou, use Entrar.'
   offerResend()
  }catch(error){
   msg.textContent=authMessage(error)
   if(error.code==='email_not_confirmed')offerResend()
  }finally{
   busy=false
   buttons.forEach(b=>b.disabled=false)
  }
 }
 fields.resend.onclick=()=>submit(true)
 form.onsubmit=e=>{e.preventDefault();return submit(false)}
}
accountButton.onclick=account
const notice=document.querySelector('#notice')
let undoTimer
function clearNotice(){
 clearTimeout(undoTimer)
 notice.hidden=true
 notice.replaceChildren()
}
function offerUndo(before,after){
 clearNotice()
 const action=document.createElement('button')
 action.textContent='Desfazer'
 action.onclick=()=>persist(before||after,!before,after,false)
 notice.append(!before?'Lugar marcado':!after?'Marcação removida':placeKey(before)===placeKey(after)?'Cor atualizada':'Lugar corrigido',action)
 notice.hidden=false
 undoTimer=setTimeout(clearNotice,12000)
}
async function loadPlaces(next){
 clearNotice()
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
async function persist(place,remove=false,original=null,undoable=true){
 if(loading)return alert('Aguarde o carregamento da conta.')
 if(writing)return
 writing=true
 const current=version,key=placeKey(place)
 try{
 const oldKey=original?placeKey(original):key
 const before=saved.find(p=>placeKey(p)===oldKey)
 if(oldKey!==key&&saved.some(p=>placeKey(p)===key))return alert('O destino já está marcado.')
 const list=saved.filter(p=>placeKey(p)!==oldKey)
 if(!remove)list.push(place)
 if(user&&!localOnly){
 const table=client.from('atlas_places')
 const {error}=await (oldKey!==key?
 table.update({place_id:key,place}).eq('owner_id',user.id).eq('place_id',oldKey).select('place_id').single():
 remove?table.delete().eq('owner_id',user.id).eq('place_id',key):table.upsert({owner_id:user.id,place_id:key,place}))
 if(error?.code==='23505')return alert('O destino já existe na conta. Atualize o mapa.')
 if(error)throw error
 }else localStorage.setItem(user?localKey+':'+user.id:localKey,JSON.stringify(list))
 if(version!==current)return
 saved=list;render();box.close()
 if(!remove&&!place.whole)focusPlace(place)
 if(undoable)offerUndo(before,remove?null:place)
 else clearNotice()
 }catch{alert('Não foi possível salvar. Confira sua conexão e tente novamente.')}
 finally{writing=false}
}
if(client)client.auth.onAuthStateChange((event,session)=>{
 if(event==='INITIAL_SESSION'||user?.id!==session?.user.id)setTimeout(()=>loadPlaces(session?.user||null),0)
})
else loadPlaces(null)
