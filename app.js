const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY),$=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let me,couple,mem=[],items=[],led=[],tab='Accueil',editing;
const look=()=>{const r=document.documentElement;r.dataset.th=localStorage.th||'';if(localStorage.ac)r.style.setProperty('--a',localStorage.ac)};
const btn=(label,f,id='',arg='',cls='')=>`<button class="${cls}" data-f="${f}" data-i="${id}" data-v="${e(arg)}">${label}</button>`;
const who=id=>id==='deux'?'Vous deux':e(mem.find(m=>m.user_id===id)?.name||'Partenaire');
const bal=id=>led.filter(l=>l.member===id).reduce((s,l)=>s+l.delta,0);
async function act(a,i=null,v={}){const{error}=await db.rpc('act',{a,i,v});if(error)alert(error.code==='23505'?'Déjà validé pour cette période':error.message);await load();return!error}
async function load(){
 const{data:{user}}=await db.auth.getUser();me=user;if(!me)return render();
 const r=await Promise.all(['couples','members','items','ledger'].map(t=>db.from(t).select('*')));
 if(r.some(x=>x.error))return $('#app').textContent='Erreur de chargement : '+r.find(x=>x.error).error.message;
 couple=r[0].data[0];mem=r[1].data;items=r[2].data.sort((a,b)=>b.created_at.localeCompare(a.created_at));led=r[3].data.sort((a,b)=>b.created_at.localeCompare(a.created_at));
 if(!document.activeElement?.closest('form'))render()}
const field=(n,l,v='',type='text')=>`<label>${l}<input name="${n}" type="${type}" value="${e(v)}"></label>`;
const select=(n,l,o,v)=>`<label>${l}<select name="${n}">${o.map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
function form(k){const x=editing?.kind===k?editing:null,d=x?.data||{},task=k==='mission'||k==='regle';
 return`<details class="card" ${x?'open':''}><summary>${x?'Modifier':'Ajouter'} : ${{regle:'une règle',mission:'une mission',recompense:'une récompense',consequence:'une conséquence',limite:'une limite',note:'une note'}[k]}</summary><form data-k="${k}">${field('titre','Titre',d.titre)}<label>Description<textarea name="desc">${e(d.desc)}</textarea></label>
 ${task?select('pour','Pour',[...mem.map(m=>[m.user_id,e(m.name)]),['deux','Les deux']],d.pour)+select('freq','Fréquence',(k==='regle'?['quotidienne','hebdomadaire','ponctuelle','permanente']:['ponctuelle','quotidienne','hebdomadaire']).map(s=>[s,s]),d.freq)+field('cat','Catégorie',d.cat)+field('debut','Début',d.debut,'date')+field('fin',k==='mission'?'Date limite':'Fin (facultative)',d.fin,'date')+select('niveau',k==='mission'?'Difficulté':'Importance',['1','2','3'].map(s=>[s,s]),d.niveau):''}
 ${task||k==='recompense'?field('points',k==='recompense'?'Coût en points':'Points',d.points||10,'number'):''}
 ${k==='consequence'?field('regles','Règles associées',d.regles)+field('duree','Durée',d.duree)+select('niveau','Intensité',['1','2','3'].map(s=>[s,s]),d.niveau)+'<small>Jamais sur le sommeil, l’alimentation, les soins, l’argent indispensable ou le droit de retirer son accord.</small>':''}
 ${k==='note'?'<label><input type="checkbox" name="priv" style="width:auto"> Privée (moi seul·e)</label>':''}<button class="p">Enregistrer</button></form></details>`}
function card(x){const d=x.data,k=x.kind,mine=x.author===me.id,shared=['regle','recompense','consequence','application'].includes(k),agreed=x.ok.length>1,off=['suspendu','archivé','annulé'].includes(x.status);
 let h=`<div class="card"><b>${e(d.titre)}</b><small>${[d.cat,d.freq,d.pour&&who(d.pour),d.points&&d.points+' pts',d.niveau&&'niveau '+d.niveau,d.duree,d.regles,d.debut&&'du '+d.debut,d.fin&&'jusqu’au '+d.fin,x.status!=='à faire'&&x.status,shared&&!agreed&&'en attente d’accord',x.private&&'privée',new Date(x.created_at).toLocaleDateString('fr')].filter(Boolean).map(e).join(', ')}</small>${e(d.desc)}<div>`;
 if(shared&&!x.ok.includes(me.id)&&!off)h+=btn('J’accepte','approve',x.id,'','p');
 const hist=led.filter(l=>l.ref?.startsWith(x.id));
 if((k==='regle'||k==='mission')&&!off){if(d.pour!==me.id)h+=btn('Valider','validate',x.id,'','p');if(k==='mission')h+=btn('En cours','status',x.id,'en cours')+btn('Terminée','status',x.id,'terminée')+btn('Refuser','status',x.id,'refusée')+btn('Commenter ou joindre une preuve (lien)','comment',x.id)}
 if(k==='recompense'&&agreed&&!off)h+=btn('Échanger','redeem',x.id,'','p');
 if(k==='consequence'&&agreed&&!off)h+=btn('Proposer de l’appliquer','apply',x.id);
 if(mine||!['note','limite','journal'].includes(k)){if(!['journal','application'].includes(k))h+=btn('Modifier','edit',x.id);if(k==='application')h+=btn('Annuler','status',x.id,'annulé');else h+=off?btn('Réactiver','status',x.id,'à faire'):btn('Suspendre','status',x.id,'suspendu')+btn('Archiver','status',x.id,'archivé')}
 return h+'</div>'+(d.com?`<small>Commentaire : ${e(d.com)}</small>`:'')+(hist.length?`<small>Validations : ${hist.map(l=>new Date(l.created_at).toLocaleDateString('fr')).join(', ')}</small>`:'')+'</div>'}
const list=(...k)=>items.filter(x=>k.includes(x.kind)).map(card).join('')||'<small>Rien pour le moment.</small>';
function render(){look();const A=$('#app');$('#nav').innerHTML='';
 if(!me)return A.innerHTML=`<h1>Duo</h1><form data-k="auth">${field('email','E-mail','','email')}${field('pw','Mot de passe (8 caractères minimum)','','password')}<button class="p" value="in">Se connecter</button><button value="up">Créer mon compte</button></form>`;
 if(!couple)return A.innerHTML=`<h1>Vous relier</h1><form data-k="link">${field('name','Mon prénom')}${field('code','Code reçu (laisser vide pour créer)')}<button class="p">Continuer</button></form>`;
 const stop=couple.paused.length;let h=`<h1>${tab}</h1>`;
 if(stop)h+=`<div class="card dom"><b>Dynamique suspendue</b><small>Par ${couple.paused.map(who).join(' et ')}. Chacun ne peut lever que sa propre suspension.</small></div>`;
 if(tab==='Accueil'){h+=`<div class="card duo">${mem.map(m=>{const dom=(m.slot==='a')===couple.a_dom;return`<div class="${dom?'dom':''}">${e(m.name)}<small>${e(dom?m.title_dom:m.title_sub)}</small><b class="n">${bal(m.user_id)}</b><small>points</small></div>`}).join('')}</div>
 ${mem.length<2?`<div class="card">Code à donner à votre partenaire : <b>${couple.code}</b></div>`:''}${btn('Switch les rôles','switch','','','p').replace('<button','<button id="sw"')}
 <small>${couple.until?(new Date(couple.until)>new Date()?'Session jusqu’à '+new Date(couple.until).toLocaleString('fr'):'Durée de session écoulée'):'Sans durée fixée'}</small>
 ${btn(couple.paused.includes(me.id)?'Lever ma suspension':'Stop, je suspends','pause')}${btn('Terminer la session','end')}${btn('Voir les récompenses','tab','','Récompenses')}
 <div class="card">Mot de sécurité : <b>${e(couple.safeword)}</b> ${btn('Changer','safeword')}</div><h2>Règles du jour et missions</h2>${items.filter(x=>(x.kind==='mission'||x.kind==='regle'&&x.data.freq!=='hebdomadaire')&&['à faire','en cours','terminée'].includes(x.status)).map(card).join('')}
 <h2>Dernières activités</h2>${items.slice(0,5).map(x=>`<small>${e(x.data.titre)}, ${who(x.author)}</small>`).join('')}`}
 if(tab==='Règles')h+=form('regle')+list('regle');
 if(tab==='Missions')h+=form('mission')+'<small>Triées par date limite</small>'+(items.filter(x=>x.kind==='mission').sort((a,b)=>(a.data.fin||'9').localeCompare(b.data.fin||'9')).map(card).join(''));
 if(tab==='Récompenses')h+=btn('Attribuer des points','give')+form('recompense')+list('recompense')+'<h2>Historique des points</h2>'+led.map(l=>`<div class="card">${who(l.member)} : ${l.delta>0?'+':''}${l.delta}<small>${e(l.reason)}${l.contested?l.resolved?', contestation acceptée':', contesté':''}</small>${l.member===me.id&&!l.contested?btn('Contester','contest',l.id):''}${l.member!==me.id&&l.contested&&!l.resolved?btn('Accepter la contestation','accept',l.id):''}</div>`).join('');
 if(tab==='Cadre')h+='<h2>Limites</h2>'+form('limite')+list('limite')+'<h2>Conséquences</h2>'+form('consequence')+list('consequence','application');
 if(tab==='Journal'){const m=mem.find(m=>m.user_id===me.id);h+=form('note')+list('note','journal')+`<h2>Mes réglages</h2><form data-k="me">${field('name','Prénom',m.name)}${field('title_dom','Mon appellation quand je domine (ex. Papa, Maman)',m.title_dom)}${field('title_sub','Mon appellation quand je me soumets (ex. bonne fille, bon garçon)',m.title_sub)}${field('ac','Couleur d’accent',localStorage.ac||'#8d7ba8','color')}${select('th','Thème',[['','Automatique'],['light','Clair'],['dark','Sombre']],localStorage.th)}<button class="p">Enregistrer</button></form>${btn('Exporter les données','export')}${btn('Se déconnecter','out')}${btn('Supprimer mon compte','delete')}`}
 A.innerHTML=h;$('#nav').innerHTML=['Accueil','Règles','Missions','Récompenses','Cadre','Journal'].map(t=>btn(t,'tab','',t,t===tab?'on':'')).join('')}
document.onclick=async ev=>{const b=ev.target.closest('[data-f]');if(!b)return;const{f,i,v}=b.dataset,x=items.find(x=>x.id===i);
 if(f==='tab'){tab=v;editing=null;render()}else if(f==='edit'){editing=x;tab={regle:'Règles',mission:'Missions',recompense:'Récompenses',note:'Journal'}[x.kind]||'Cadre';render();scrollTo(0,0)}
 else if(f==='switch'){const min=prompt('Durée en minutes (vide : sans limite)','');if(min!==null)act(f,null,{min:parseInt(min)||''})}
 else if(f==='status')act(f,i,{s:v});
 else if(f==='safeword'){const w=prompt('Nouveau mot de sécurité, choisi ensemble');if(w)act(f,null,{w})}
 else if(f==='give'){const n=parseInt(prompt('Points à offrir à votre partenaire')),why=n&&prompt('Pour quelle raison ?');if(why)act(f,null,{n,why})}
 else if(f==='comment'){const com=prompt('Commentaire ou lien',x.data.com||'');if(com!==null)act('edit',i,{...x.data,com})}
 else if(f==='apply'){await db.from('items').insert({couple_id:couple.id,author:me.id,kind:'application',ok:[me.id],data:{...x.data,titre:'Application : '+x.data.titre}});load()}
 else if(f==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({couple,mem,items,led},null,1)],{type:'application/json'}));a.download='duo.json';a.click()}
 else if(f==='out'){await db.auth.signOut();location.reload()}
 else if(f==='delete'){if(prompt('Tapez SUPPRIMER pour effacer votre compte')==='SUPPRIMER'&&await act('delete_me')){await db.auth.signOut();location.reload()}}
 else act(f,i)};
document.onsubmit=async ev=>{ev.preventDefault();const F=ev.target,k=F.dataset.k,d=Object.fromEntries(new FormData(F));document.activeElement.blur();
 if(k==='auth'){const c={email:d.email,password:d.pw},r=ev.submitter.value==='up'?await db.auth.signUp(c):await db.auth.signInWithPassword(c);if(r.error)return alert(r.error.message);return start()}
 if(k==='link'){if(await act(d.code?'join':'create',null,{name:d.name,code:d.code.trim()}))start();return}
 if(k==='me'){localStorage.ac=d.ac;localStorage.th=d.th;const{error}=await db.from('members').update({name:d.name,title_dom:d.title_dom,title_sub:d.title_sub}).eq('user_id',me.id);if(error)alert(error.message);return load()}
 if(!d.titre)return alert('Ajoutez un titre');const priv=!!d.priv;delete d.priv;
 if(editing){if(await act('edit',editing.id,d))editing=null}else{const{error}=await db.from('items').insert({couple_id:couple.id,author:me.id,kind:k,data:d,private:priv,ok:[me.id]});if(error)return alert(error.message)}
 F.reset();load()};
let chan;async function start(){await load();if(couple&&!chan){chan=db.channel('duo');for(const table of['couples','members','items','ledger'])chan.on('postgres_changes',{event:'*',schema:'public',table},load);chan.subscribe()}}
document.addEventListener('visibilitychange',()=>document.hidden||load());
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
start();
