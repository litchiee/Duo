create table couples(id uuid primary key default gen_random_uuid(), code text unique default substr(replace(gen_random_uuid()::text,'-',''),1,16), a_dom bool default true, until timestamptz, paused uuid[] default '{}', safeword text default 'Rouge');
create table members(user_id uuid primary key references auth.users on delete cascade, couple_id uuid not null references couples on delete cascade, slot text check(slot in('a','b')), name text, title_dom text, title_sub text, unique(couple_id,slot));
create table items(id uuid primary key default gen_random_uuid(), couple_id uuid not null references couples on delete cascade, author uuid not null references auth.users on delete cascade, kind text, data jsonb, private bool default false, ok uuid[], status text default 'à faire', created_at timestamptz default now());
create table ledger(id uuid primary key default gen_random_uuid(), couple_id uuid not null references couples on delete cascade, member uuid not null references auth.users on delete cascade, delta int, reason text, ref text unique, contested bool default false, resolved bool default false, created_at timestamptz default now());
create function cid() returns uuid language sql stable security definer set search_path=public as $$select couple_id from members where user_id=auth.uid()$$;
alter table couples enable row level security; alter table members enable row level security; alter table items enable row level security; alter table ledger enable row level security;
create policy r on couples for select using(id=cid());
create policy r on members for select using(couple_id=cid());
create policy u on members for update using(user_id=auth.uid());
revoke update on members from authenticated; grant update(name,title_dom,title_sub) on members to authenticated;
create policy r on items for select using(couple_id=cid() and (not private or author=auth.uid()));
create policy i on items for insert with check(couple_id=cid() and author=auth.uid() and ok=array[auth.uid()] and status='à faire');
create policy r on ledger for select using(couple_id=cid());

create function act(a text, i uuid default null, v jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); c couples; m members; it items; l ledger; t uuid; n int;
begin
 if u is null then raise 'Connexion requise'; end if;
 if a='delete_me' then
  select couple_id into t from members where user_id=u; delete from auth.users where id=u;
  delete from couples where id=t and not exists(select 1 from members where couple_id=t); return; end if;
 select * into m from members where user_id=u;
 if a in('create','join') then
  if m.user_id is not null then raise 'Déjà lié'; end if;
  if a='create' then insert into couples default values returning * into c;
  else select * into c from couples where code=v->>'code' for update; if c.id is null then raise 'Code inconnu'; end if; end if;
  insert into members values(u,c.id,case a when 'create' then 'a' else 'b' end,v->>'name','Dominant·e','Soumis·e'); return; end if;
 select * into c from couples where id=m.couple_id for update; if c.id is null then raise 'Aucun couple'; end if;
 if i is not null then
  if a='contest' or a='accept' then select * into l from ledger where id=i and couple_id=c.id; if l.id is null then raise 'Introuvable'; end if;
  else select * into it from items where id=i and couple_id=c.id and (not private or author=u); if it.id is null then raise 'Introuvable'; end if; end if;
 end if;
 if a in('switch','validate','give','redeem') and cardinality(c.paused)>0 then raise 'Dynamique suspendue'; end if;
 if a='pause' then update couples set paused=case when u=any(paused) then array_remove(paused,u) else paused||u end where id=c.id;
 elsif a='switch' then
  update couples set a_dom=not a_dom, until=now()+nullif(v->>'min','')::int*interval '1 minute' where id=c.id;
  insert into items(couple_id,author,kind,data,ok) values(c.id,u,'journal',jsonb_build_object('titre','Switch des rôles'),array[u]);
 elsif a='end' then update couples set until=null where id=c.id;
 elsif a='safeword' then update couples set safeword=v->>'w' where id=c.id;
 elsif a='approve' then update items set ok=ok||u where id=i and not u=any(ok);
 elsif a='edit' then
  if it.kind in('note','limite') and it.author<>u then raise 'Réservé à l’auteur'; end if;
  update items set data=v, ok=array[u] where id=i;
 elsif a='status' then
  if it.kind in('note','limite','journal') and it.author<>u then raise 'Réservé à l’auteur'; end if;
  if v->>'s' not in('à faire','en cours','terminée','refusée','suspendu','archivé','annulé') then raise 'Statut invalide'; end if;
  update items set status=v->>'s' where id=i;
 elsif a='validate' then
  if it.kind not in('mission','regle') or it.status in('suspendu','archivé','validée','refusée') then raise 'Non validable'; end if;
  if it.kind='regle' and cardinality(it.ok)<2 then raise 'Accord des deux requis'; end if;
  select user_id into t from members where couple_id=c.id and user_id<>u;
  if t is null or (it.data->>'pour'<>'deux' and it.data->>'pour'<>t::text) then raise 'C’est à votre partenaire de valider'; end if;
  insert into ledger(couple_id,member,delta,reason,ref) values(c.id,t,greatest(coalesce(nullif(it.data->>'points','')::int,0),0),it.data->>'titre',
   i||':'||t||':'||case it.data->>'freq' when 'ponctuelle' then 'once' when 'hebdomadaire' then to_char(now() at time zone 'Europe/Paris','IYYY-IW') else to_char(now() at time zone 'Europe/Paris','YYYY-MM-DD') end);
  if it.data->>'freq'='ponctuelle' and it.data->>'pour'<>'deux' then update items set status='validée' where id=i; end if;
 elsif a='give' then
  if (m.slot='a')<>c.a_dom then raise 'Réservé au rôle dominant'; end if;
  select user_id into t from members where couple_id=c.id and user_id<>u;
  n:=(v->>'n')::int; if n<=0 then raise 'Montant positif requis'; end if;
  insert into ledger(couple_id,member,delta,reason) values(c.id,t,n,v->>'why');
 elsif a='redeem' then
  if it.kind<>'recompense' or cardinality(it.ok)<2 or it.status in('suspendu','archivé') then raise 'Récompense indisponible'; end if;
  n:=(it.data->>'points')::int; if n is null or n<0 then raise 'Coût invalide'; end if;
  if (select coalesce(sum(delta),0) from ledger where member=u)<n then raise 'Points insuffisants'; end if;
  insert into ledger(couple_id,member,delta,reason) values(c.id,u,-n,it.data->>'titre');
 elsif a='contest' then update ledger set contested=true where id=i and member=u;
 elsif a='accept' then
  if l.member=u or not l.contested or l.resolved then raise 'Impossible'; end if;
  update ledger set resolved=true where id=i;
  insert into ledger(couple_id,member,delta,reason) values(c.id,l.member,-l.delta,'Contestation acceptée : '||coalesce(l.reason,''));
 else raise 'Action inconnue'; end if;
end$$;
revoke execute on function act from public, anon; grant execute on function act to authenticated;
alter publication supabase_realtime add table couples,members,items,ledger;
