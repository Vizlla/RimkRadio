-- Lousa colaborativa do RimkRadio (categoria de sala "Lousa").
-- Rode UMA vez no Supabase: SQL Editor > New query > cole tudo > Run. Pode rodar de novo sem medo.
--
-- O que isto cria:
--   room_board                -> 1 linha por foto/vídeo colocado na lousa (posição x,y, largura w, camada z)
--   board_add(...)            -> qualquer pessoa logada coloca um item (limite: 60 por sala, 1 a cada 2 s)
--   board_move(...)           -> qualquer pessoa na sala move/redimensiona/traz pra frente
--   board_remove(uuid)        -> SÓ quem colocou o item, o anfitrião ou o sub-host apaga
--   bucket "board" (Storage)  -> fotos enviadas do aparelho (cada pessoa só grava na própria pasta)
--   set_room_category(...)    -> refeita para aceitar a categoria "lousa" (veja o aviso lá embaixo)
--
-- A tabela fica trancada para escrita (RLS ligado, só leitura): quem escreve são as funções abaixo.

create table if not exists public.room_board (
  id         uuid        primary key default gen_random_uuid(),
  room_id    text        not null,
  user_id    uuid        not null,
  user_name  text        not null,
  url        text        not null,
  x          real        not null default 0,
  y          real        not null default 0,
  w          real        not null default 320,
  z          integer     not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists room_board_room_idx on public.room_board (room_id, created_at);
alter table public.room_board enable row level security;

drop policy if exists room_board_read on public.room_board;
create policy room_board_read on public.room_board for select to authenticated using (true);

-- quando a sala é encerrada, a lousa dela vai junto
create or replace function public.room_board_cleanup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.room_board where room_id = old.id::text;
  return old;
end;
$$;
drop trigger if exists room_board_cleanup_trg on public.rooms;
create trigger room_board_cleanup_trg after delete on public.rooms
  for each row execute function public.room_board_cleanup();

-- Colocar um item ----------------------------------------------------------------
create or replace function public.board_add(p_room text, p_url text, p_x real, p_y real, p_w real)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_name text;
  v_url  text := trim(coalesce(p_url, ''));
  v_id   uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_room is null or char_length(p_room) > 100 then raise exception 'invalid'; end if;
  if v_url !~* '^https://[^\s]+$' or char_length(v_url) > 600 then raise exception 'invalid_url'; end if;
  if not exists (select 1 from public.rooms r where r.id::text = p_room) then raise exception 'no_room'; end if;

  select username into v_name from public.profiles where id = v_me;
  if v_name is null then raise exception 'no_profile'; end if;

  if (select count(*) from public.room_board where room_id = p_room) >= 60 then raise exception 'board_full'; end if;
  if exists (select 1 from public.room_board
              where room_id = p_room and user_id = v_me and created_at > now() - interval '2 seconds') then
    raise exception 'slow_down';
  end if;

  insert into public.room_board (room_id, user_id, user_name, url, x, y, w, z)
  values (
    p_room, v_me, v_name, v_url,
    greatest(-5000, least(5000, coalesce(p_x, 0))),
    greatest(-5000, least(5000, coalesce(p_y, 0))),
    greatest(120, least(1600, coalesce(p_w, 320))),
    coalesce((select max(z) from public.room_board where room_id = p_room), 0) + 1
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- Mover / redimensionar / trazer pra frente -------------------------------------------
-- Todo mundo da sala mexe em tudo (é uma lousa colaborativa). Apagar é outra história.
create or replace function public.board_move(p_id uuid, p_x real, p_y real, p_w real, p_front boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room text;
  v_z    integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select room_id into v_room from public.room_board where id = p_id;
  if v_room is null then return null; end if;

  update public.room_board b set
    x = greatest(-5000, least(5000, coalesce(p_x, b.x))),
    y = greatest(-5000, least(5000, coalesce(p_y, b.y))),
    w = greatest(120, least(1600, coalesce(p_w, b.w))),
    z = case when coalesce(p_front, false)
             then (select coalesce(max(z), 0) + 1 from public.room_board where room_id = v_room)
             else b.z end
  where b.id = p_id
  returning b.z into v_z;
  return v_z;
end;
$$;

-- Apagar: só quem colocou, o anfitrião ou o sub-host da sala --------------------------------
create or replace function public.board_remove(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_item public.room_board%rowtype;
  v_room jsonb;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  select * into v_item from public.room_board where id = p_id;
  if not found then return; end if;

  select to_jsonb(r) into v_room from public.rooms r where r.id::text = v_item.room_id;
  if v_item.user_id = v_me
     or (v_room ->> 'host_id') = v_me::text
     or (v_room ->> 'cohost_id') = v_me::text then
    delete from public.room_board where id = p_id;
  else
    raise exception 'forbidden';
  end if;
end;
$$;

revoke all on function public.board_add(text, text, real, real, real) from public, anon;
revoke all on function public.board_move(uuid, real, real, real, boolean) from public, anon;
revoke all on function public.board_remove(uuid) from public, anon;
grant execute on function public.board_add(text, text, real, real, real) to authenticated;
grant execute on function public.board_move(uuid, real, real, real, boolean) to authenticated;
grant execute on function public.board_remove(uuid) to authenticated;

-- Tempo real (os itens aparecem, mexem e somem na hora para todo mundo) -----------------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_board') then
    alter publication supabase_realtime add table public.room_board;
  end if;
end $$;

-- Fotos enviadas do aparelho (Storage) ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('board', 'board', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists board_upload on storage.objects;
create policy board_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'board' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists board_read on storage.objects;
create policy board_read on storage.objects for select to public using (bucket_id = 'board');

-- Categoria "lousa" -----------------------------------------------------------------------------
-- AVISO: o arquivo supabase-likes-categorias.sql (que criou set_room_category) não veio no projeto que
-- eu recebi, então aqui eu REFAÇO a função para aceitar "lousa": só o anfitrião ou o sub-host muda a
-- categoria. Se o seu original fazia algo a mais, me mande o arquivo que eu ajusto.
do $$
declare r record;
begin
  -- libera a nova categoria caso a coluna tenha uma regra (CHECK) com a lista antiga
  for r in select conname from pg_constraint
            where conrelid = 'public.rooms'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) ilike '%category%' loop
    execute format('alter table public.rooms drop constraint %I', r.conname);
  end loop;
  -- remove versões antigas da função (evita duas versões com o mesmo nome)
  for r in select p.oid::regprocedure as sig from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = 'set_room_category' loop
    execute format('drop function %s', r.sig);
  end loop;
end $$;

alter table public.rooms drop constraint if exists rooms_category_check;
alter table public.rooms add constraint rooms_category_check
  check (category in ('musica','podcast','video','jogos','filmes','aulas','noticias','esportes','humor','lousa'));

create or replace function public.set_room_category(p_room text, p_category text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_room jsonb;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_category not in ('musica','podcast','video','jogos','filmes','aulas','noticias','esportes','humor','lousa') then
    raise exception 'invalid category';
  end if;
  select to_jsonb(r) into v_room from public.rooms r where r.id::text = p_room;
  if v_room is null then raise exception 'no_room'; end if;
  if (v_room ->> 'host_id') <> v_me::text and coalesce(v_room ->> 'cohost_id', '') <> v_me::text then
    raise exception 'forbidden';
  end if;
  update public.rooms set category = p_category where id::text = p_room;
end;
$$;
revoke all on function public.set_room_category(text, text) from public, anon;
grant execute on function public.set_room_category(text, text) to authenticated;

notify pgrst, 'reload schema';
