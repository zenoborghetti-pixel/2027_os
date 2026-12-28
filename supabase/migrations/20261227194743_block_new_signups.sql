-- Sistema personale: nessun nuovo account se ne esiste già uno.
-- Annullare con: drop trigger block_new_signups on auth.users; drop function public.block_new_signups();
create function public.block_new_signups() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Registrazioni disattivate' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.block_new_signups() from public, anon, authenticated;
create trigger block_new_signups before insert on auth.users for each row execute function public.block_new_signups();
