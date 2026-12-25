-- RoarMe: real lion sounds for messages (Alex, 25 Dec 2026): two roars, 'lion' and 'rawr', and three purrs, 'deeppurr',
-- 'softpurr' and 'prrrt' (mobile/sounds/<key>.wav).
-- roar_push_subs.sound may also be one of them. Safe to run again.
alter table public.roar_push_subs drop constraint if exists roar_push_subs_sound_ok;
alter table public.roar_push_subs add constraint roar_push_subs_sound_ok
  check (sound is null or sound in ('glass', 'chime', 'pop', 'ping', 'drop', 'bells', 'roar', 'iphone', 'off',
    'pebble', 'bubble', 'dew', 'velvet', 'spark', 'wood', 'breeze', 'bell', 'nudge', 'purr', 'lion', 'rawr', 'deeppurr', 'softpurr', 'prrrt'));
