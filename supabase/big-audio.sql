-- Sound files up to 500 MB stay in the chat as songs (Alex, 4 Dec 2026: "take big WAVs over 50 MB too").
-- roar-files took 50 MB a file; anything else past 50 MB still goes through RoarTransfer (the app decides).
update storage.buckets set file_size_limit = 524288000 where id = 'roar-files';
