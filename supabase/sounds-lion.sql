-- RoarMe: two real lion roars as message sounds (Alex, 25 Dec 2026), 'lion' and 'rawr' (mobile/sounds/lion.wav, rawr.wav).
-- roar_push_subs.sound may also be one of them. Safe to run again.
alter table public.roar_push_subs drop constraint if exists roar_push_subs_sound_ok;
alter table public.roar_push_subs add constraint roar_push_subs_sound_ok
  check (sound is null or sound in ('glass', 'chime', 'pop', 'ping', 'drop', 'bells', 'roar', 'iphone', 'off',
    'pebble', 'bubble', 'dew', 'velvet', 'spark', 'wood', 'breeze', 'bell', 'nudge', 'purr', 'lion', 'rawr'));
