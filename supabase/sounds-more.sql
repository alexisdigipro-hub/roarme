-- RoarMe's new sounds (Alex, 30 Nov: "put them all", src/sounds.js): roar_push_subs.sound may also be one of the ten
-- new message sounds, and roar_push_subs.urgent keeps the sound this iPhone picked for mentions and Urgent messages
-- (Settings > Notifications and Sounds > Mentions and Urgent), which roar-push plays for those. Safe to run again.
alter table public.roar_push_subs drop constraint if exists roar_push_subs_sound_ok;
alter table public.roar_push_subs add constraint roar_push_subs_sound_ok
  check (sound is null or sound in ('glass', 'chime', 'pop', 'ping', 'drop', 'bells', 'roar', 'iphone', 'off',
    'pebble', 'bubble', 'dew', 'velvet', 'spark', 'wood', 'breeze', 'bell', 'nudge', 'purr'));
alter table public.roar_push_subs add column if not exists urgent text;
alter table public.roar_push_subs drop constraint if exists roar_push_subs_urgent_ok;
alter table public.roar_push_subs add constraint roar_push_subs_urgent_ok
  check (urgent is null or urgent in ('roar', 'alertbell', 'triple', 'lionroar', 'siren'));
