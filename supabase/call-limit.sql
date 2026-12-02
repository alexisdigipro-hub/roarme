-- A limit on starting calls (2 Dec 2026, security check, Alex: "yes"): anyone could ring someone's phone again and again,
-- each call a VoIP push and a ringing lock screen. At most 5 calls to the same person in 2 minutes and 20 calls in all in
-- 10 minutes; ordinary use (a call, no answer, a few tries) never reaches it. calls.jsx shows the message as it comes.
-- Safe to run again.
create index if not exists roar_calls_caller_started on public.roar_calls (caller, started_at desc);
create or replace function public.roar_call_limit() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if (select count(*) from roar_calls where caller = new.caller and callee = new.callee and started_at > now() - interval '2 minutes') >= 5
     or (select count(*) from roar_calls where caller = new.caller and started_at > now() - interval '10 minutes') >= 20 then
    raise exception 'Too many calls. Try again in a few minutes.';
  end if;
  return new;
end $$;
drop trigger if exists roar_call_limit on public.roar_calls;
create trigger roar_call_limit before insert on public.roar_calls for each row execute function public.roar_call_limit();
