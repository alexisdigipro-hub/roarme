-- A profile's or a group's photo that moves (Alex, 28 Dec 2026, src/livePic.jsx): one's own short video, cut square, with no
-- sound, beside its still in roar-avatars. The 5 MB limit of the bucket stays as it is. Safe to run again.
update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'] where id = 'roar-avatars';
