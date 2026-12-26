-- RoarTransfer Pro: one space of 500 GB for everything (Alex, 26 Dec 2026: "if they have 100 GB in the Studio or in
-- transfers already sent, they can send the 400 GB that are left, even in one transfer; it lasts 1, 3, 7 days or the days
-- left of the month they pay for; with a yearly subscription also 30 days or 3 months").
-- Counted: the files of the Studio projects they own, what they sent that is still up, what others sent to their page, and
-- what sits in their Bin (it still takes room). The admins have no limit. Safe to run again.

-- how they pay: a month or a year at a time. Written by whoever gives Pro (roartransfer-pro,
-- roarstudio, and the payment later); the rows there already get it here from how long they were given for.
alter table public.roar_transfer_pro add column if not exists billing text;
alter table public.roar_transfer_pro drop constraint if exists roar_transfer_pro_billing_ok;
alter table public.roar_transfer_pro add constraint roar_transfer_pro_billing_ok check (billing is null or billing in ('month', 'year'));
-- how much space an account has, in GB as a Mac counts them (1,000,000,000 bytes); empty is Pro's 500 (a bigger plan, such as Enterprise's 2 TB, writes its own)
alter table public.roar_transfer_pro add column if not exists space_gb int;
alter table public.roar_transfer_pro drop constraint if exists roar_transfer_pro_space_ok;
alter table public.roar_transfer_pro add constraint roar_transfer_pro_space_ok check (space_gb is null or space_gb between 1 and 20000);

update public.roar_transfer_pro set billing = case when until is null or until - created_at > interval '300 days' then 'year' else 'month' end
  where billing is null;

create index if not exists roar_transfer_links_owner_live on public.roar_transfer_links (created_by, expires_at);

-- a person's space, in bytes. "most" is the longest a new link may last, in days; "days" the choices the page offers.
create or replace function public.roar_transfer_space(u uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  adm boolean; p record; isp boolean; bill text; dleft int; cap bigint;
  st bigint; sent bigint; got bigint; bin bigint; used bigint; d int[]; most int;
begin
  select exists (select 1 from public.roar_admins a where a.user_id = u) into adm;
  select t.until, t.billing, t.space_gb into p from public.roar_transfer_pro t where t.user_id = u;
  cap := coalesce(p.space_gb, 500) * 1000000000::bigint;
  isp := adm or (found and (p.until is null or p.until > now()));

  select coalesce(sum(x.size), 0) into st from (
    select v.size from public.roarstudio_versions v join public.roarstudio_projects q on q.id = v.project_id where q.owner = u
    union all select s.size from public.roarstudio_stems s join public.roarstudio_projects q on q.id = s.project_id where q.owner = u
    union all select i.size from public.roarstudio_stills i join public.roarstudio_projects q on q.id = i.project_id where q.owner = u
  ) x;
  -- one row per file: a link and its copies point at the same path
  select coalesce(sum(f.size) filter (where not f.binned and f.path not like 'pro/%/inbox/%'), 0),
         coalesce(sum(f.size) filter (where not f.binned and f.path like 'pro/%/inbox/%'), 0),
         coalesce(sum(f.size) filter (where f.binned), 0)
    into sent, got, bin
  from (
    select l.path, max(l.size) as size, bool_and(coalesce(l.ip, '') = 'bin-keep') as binned
    from public.roar_transfer_links l
    where l.created_by = u and l.store = 'r2' and l.stopped_at is null and l.expires_at > now()
    group by l.path
  ) f;
  used := st + sent + got + bin;

  if adm or p.until is null then
    bill := 'year'; dleft := null;
  else
    bill := coalesce(p.billing, 'month');
    dleft := greatest(0, ceil(extract(epoch from p.until - now()) / 86400))::int;
  end if;
  -- 1, 3 and 7 days always; then the days left of the month they paid, or 30 days and 3 months of a year's
  d := array[1, 3, 7];
  if bill = 'year' and (dleft is null or dleft >= 30) then d := d || 30; end if;
  if bill = 'year' and (dleft is null or dleft >= 90) then d := d || 90;
  elsif dleft > 7 and not (dleft = any (d)) then d := d || least(dleft, 90); end if;
  most := d[array_length(d, 1)];

  return jsonb_build_object('pro', isp, 'admin', adm, 'until', case when adm then null else p.until end, 'billing', bill,
    'limit', case when adm then null else cap end, 'used', used, 'left', case when adm then cap else greatest(0, cap - used) end,
    'studio', st, 'sent', sent, 'received', got, 'bin', bin, 'daysLeft', dleft, 'days', to_jsonb(d), 'most', most);
end $$;
revoke all on function public.roar_transfer_space(uuid) from public, anon, authenticated;
grant execute on function public.roar_transfer_space(uuid) to service_role;
