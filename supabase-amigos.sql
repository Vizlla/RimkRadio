-- Amigos e chat privado do RimkRadio.
-- Rode UMA vez no Supabase: SQL Editor > New query > cole tudo > Run. Pode rodar de novo sem medo.
-- (Precisa que supabase-perfil.sql / a tabela public.profiles já existam: profiles.id, profiles.username.)
--
-- O que isto cria:
--   friendships      -> 1 linha por par de pessoas (pedido pendente ou amizade aceita)
--   direct_messages  -> mensagens privadas entre amigos
--   friend_request(text)             -> pede amizade pelo @usuario (se a outra pessoa já tinha pedido, vira amizade)
--   friend_respond(bigint, boolean)  -> aceita ou recusa um pedido recebido
--   friend_remove(uuid)              -> desfaz a amizade, cancela um pedido enviado ou recusa
--   friends_list()                   -> amigos + pedidos, com avatar, última mensagem e quantas não lidas
--   dm_send(uuid, text)              -> envia mensagem privada (só entre amigos)
--   dm_history(uuid, bigint, int)    -> histórico da conversa (mais novas primeiro; use p_before para paginar)
--   dm_mark_read(uuid)               -> marca como lidas as mensagens que esta pessoa te mandou
--
-- As tabelas ficam trancadas para escrita (RLS ligado): só as funções acima gravam.
-- Quem participa pode LER as próprias linhas — isso é o que liga o "tempo real" (Realtime) do Supabase.

-- Tabelas ---------------------------------------------------------------------
create table if not exists public.friendships (
  id         bigint generated always as identity primary key,
  requester  uuid        not null references auth.users(id) on delete cascade,
  addressee  uuid        not null references auth.users(id) on delete cascade,
  status     text        not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
-- um único registro por par, não importa quem pediu
create unique index if not exists friendships_pair_uq
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);
create index if not exists friendships_requester_idx on public.friendships (requester);
alter table public.friendships enable row level security;

create table if not exists public.direct_messages (
  id           bigint generated always as identity primary key,
  sender_id    uuid        not null references auth.users(id) on delete cascade,
  recipient_id uuid        not null references auth.users(id) on delete cascade,
  body         text        not null check (char_length(body) between 1 and 1000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists dm_pair_idx   on public.direct_messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), id desc);
create index if not exists dm_unread_idx on public.direct_messages (recipient_id) where read_at is null;
alter table public.direct_messages enable row level security;

-- Só leitura das próprias linhas (necessário para o Realtime respeitar quem pode ver o quê).
drop policy if exists friendships_select_own on public.friendships;
create policy friendships_select_own on public.friendships for select to authenticated
  using (auth.uid() in (requester, addressee));
drop policy if exists dm_select_own on public.direct_messages;
create policy dm_select_own on public.direct_messages for select to authenticated
  using (auth.uid() in (sender_id, recipient_id));
revoke insert, update, delete on public.friendships, public.direct_messages from anon, authenticated;
revoke all on public.friendships, public.direct_messages from anon;
grant select on public.friendships, public.direct_messages to authenticated;   -- leitura só das próprias linhas (policies acima); o Realtime precisa disso

-- Realtime: avisa o navegador na hora que chega mensagem/pedido
do $$
begin
  begin alter publication supabase_realtime add table public.direct_messages; exception when duplicate_object then null; when undefined_object then null; end;
  begin alter publication supabase_realtime add table public.friendships;     exception when duplicate_object then null; when undefined_object then null; end;
end $$;

-- Pedir amizade -------------------------------------------------------------------
-- Devolve 'sent' (pedido enviado) ou 'accepted' (a outra pessoa já tinha pedido: viraram amigos).
-- Erros: not_found, self, already_friends, already_sent, too_many_pending, rate_limited
create or replace function public.friend_request(p_name text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me    uuid := auth.uid();
  v_other uuid;
  v_row   public.friendships;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  select id into v_other from public.profiles
   where lower(username) = lower(trim(coalesce(p_name, ''))) limit 1;
  if v_other is null then raise exception 'not_found'; end if;
  if v_other = v_me then raise exception 'self'; end if;

  select * into v_row from public.friendships
   where least(requester, addressee) = least(v_me, v_other) and greatest(requester, addressee) = greatest(v_me, v_other);
  if found then
    if v_row.status = 'accepted' then raise exception 'already_friends'; end if;
    if v_row.requester = v_me then raise exception 'already_sent'; end if;
    update public.friendships set status = 'accepted' where id = v_row.id;   -- a outra pessoa já tinha pedido
    return 'accepted';
  end if;

  if (select count(*) from public.friendships where requester = v_me and status = 'pending') >= 50 then
    raise exception 'too_many_pending';
  end if;
  if (select count(*) from public.friendships where requester = v_me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;

  insert into public.friendships (requester, addressee, status) values (v_me, v_other, 'pending');
  return 'sent';
end;
$$;

-- Aceitar / recusar ---------------------------------------------------------------
create or replace function public.friend_respond(p_id bigint, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if coalesce(p_accept, false) then
    update public.friendships set status = 'accepted'
     where id = p_id and addressee = v_me and status = 'pending';
  else
    delete from public.friendships where id = p_id and addressee = v_me and status = 'pending';
  end if;
end;
$$;

-- Desfazer amizade / cancelar pedido -------------------------------------------------
create or replace function public.friend_remove(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  delete from public.friendships
   where least(requester, addressee) = least(v_me, p_user) and greatest(requester, addressee) = greatest(v_me, p_user);
  -- a conversa some para os dois: sem amizade não há chat
  delete from public.direct_messages
   where least(sender_id, recipient_id) = least(v_me, p_user) and greatest(sender_id, recipient_id) = greatest(v_me, p_user);
end;
$$;

-- Lista (amigos + pedidos) -------------------------------------------------------------
-- kind: 'friend' | 'incoming' (pediram para você) | 'outgoing' (você pediu)
create or replace function public.friends_list()
returns table (
  friendship_id bigint, user_id uuid, username text, display_name text, avatar jsonb,
  kind text, unread bigint, last_body text, last_at timestamptz, last_mine boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select f.id,
         p.id, p.username::text, p.display_name, p.avatar,
         case when f.status = 'accepted' then 'friend'
              when f.addressee = auth.uid() then 'incoming' else 'outgoing' end,
         coalesce((select count(*) from public.direct_messages d
                    where d.recipient_id = auth.uid() and d.sender_id = p.id and d.read_at is null), 0),
         lm.body, lm.created_at, (lm.sender_id = auth.uid())
  from public.friendships f
  join public.profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  left join lateral (
    select d.body, d.created_at, d.sender_id from public.direct_messages d
     where least(d.sender_id, d.recipient_id) = least(auth.uid(), p.id)
       and greatest(d.sender_id, d.recipient_id) = greatest(auth.uid(), p.id)
     order by d.id desc limit 1
  ) lm on f.status = 'accepted'
  where auth.uid() in (f.requester, f.addressee)
  order by (f.status = 'accepted') desc, lm.created_at desc nulls last, lower(p.username)
  limit 500
$$;

-- Mensagens privadas -------------------------------------------------------------------
-- Erros: not_friends, empty, too_long, rate_limited
create or replace function public.dm_send(p_to uuid, p_body text)
returns table (id bigint, sender_id uuid, recipient_id uuid, body text, created_at timestamptz, read_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_body text := trim(regexp_replace(coalesce(p_body, ''), '[\x01-\x08\x0B-\x1F\x7F]', '', 'g'));
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if v_body = '' then raise exception 'empty'; end if;
  if char_length(v_body) > 1000 then raise exception 'too_long'; end if;
  if not exists (select 1 from public.friendships f
                  where f.status = 'accepted'
                    and least(f.requester, f.addressee) = least(v_me, p_to)
                    and greatest(f.requester, f.addressee) = greatest(v_me, p_to)) then
    raise exception 'not_friends';
  end if;
  -- freio simples contra script: no máximo 30 mensagens por minuto por pessoa
  if (select count(*) from public.direct_messages d where d.sender_id = v_me and d.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited';
  end if;
  return query
    insert into public.direct_messages as d (sender_id, recipient_id, body) values (v_me, p_to, v_body)
    returning d.id, d.sender_id, d.recipient_id, d.body, d.created_at, d.read_at;
end;
$$;

create or replace function public.dm_history(p_with uuid, p_before bigint default null, p_limit int default 50)
returns table (id bigint, sender_id uuid, recipient_id uuid, body text, created_at timestamptz, read_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select d.id, d.sender_id, d.recipient_id, d.body, d.created_at, d.read_at
  from public.direct_messages d
  where auth.uid() is not null
    and least(d.sender_id, d.recipient_id) = least(auth.uid(), p_with)
    and greatest(d.sender_id, d.recipient_id) = greatest(auth.uid(), p_with)
    and (p_before is null or d.id < p_before)
  order by d.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

create or replace function public.dm_mark_read(p_with uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.direct_messages set read_at = now()
   where recipient_id = auth.uid() and sender_id = p_with and read_at is null;
end;
$$;

-- Permissões: só quem está logado
revoke all on function public.friend_request(text)              from public, anon;
revoke all on function public.friend_respond(bigint, boolean)   from public, anon;
revoke all on function public.friend_remove(uuid)               from public, anon;
revoke all on function public.friends_list()                    from public, anon;
revoke all on function public.dm_send(uuid, text)               from public, anon;
revoke all on function public.dm_history(uuid, bigint, int)     from public, anon;
revoke all on function public.dm_mark_read(uuid)                from public, anon;
grant execute on function public.friend_request(text)             to authenticated;
grant execute on function public.friend_respond(bigint, boolean)  to authenticated;
grant execute on function public.friend_remove(uuid)              to authenticated;
grant execute on function public.friends_list()                   to authenticated;
grant execute on function public.dm_send(uuid, text)              to authenticated;
grant execute on function public.dm_history(uuid, bigint, int)    to authenticated;
grant execute on function public.dm_mark_read(uuid)               to authenticated;

notify pgrst, 'reload schema';
