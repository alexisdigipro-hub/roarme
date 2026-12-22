# RoarTransfer for iPhone

The native iPhone app of roartransfer.com (Alex, 15 Nov 2026). SwiftUI, iOS 16+, no dependencies.

- **Receive**: a RoarTransfer link (roartransfer.com/<token>, a pasted link, or roartransfer://<token>) opens in the app.
  Videos and photos download in the background (URLSession background session, any size, the screen may lock) and go
  straight into Photos (PhotoKit, add-only permission); anything else stays in the app's Documents, which Files shows
  (On My iPhone > RoarTransfer). The download address is roar-transfer-get ?dl=1&o=1 (counted, then R2 as plain bytes).
- **Send**: photos and videos from the library in their original form (PHPicker .current, no transcoding) or any file
  from Files, up through roartransfer-r2 (create, sign, 16 MB pieces three at a time, complete, bundle), one link.
- **My Transfers**: sign in with the RoarTransfer account (Supabase password sign-in, session in the Keychain);
  roar_my_transfers lists what was sent. Accounts are made on the website.

Built only on GitHub: .github/workflows/transfer-ios.yml (XcodeGen makes the project from project.yml). "check" builds
for the simulator; "testflight" registers the bundle id com.themadlions.roartransfer, needs the app to exist in App
Store Connect once (New App), then archives and uploads with the App Store Connect key in this repository's secrets.

Universal links need roartransfer.com/.well-known/apple-app-site-association naming <TeamID>.com.themadlions.roartransfer
(the Team ID is printed by the testflight run).

Since 1 Dec 2026 the app also has MyDrive (Drive.swift) and MyBrand (BrandView.swift) for a Pro, and the Studio in the
menu, as roartransfer.com on a phone.

## Since 1.0.2 (22 Dec 2026)

- **Uploads** (UploadEngine.swift, for Send and MyDrive): a background URLSession (com.themadlions.roartransfer.uploads)
  carries each 16 MB piece from its own file, so they go on with the phone locked or the app closed. The job is kept in
  Application Support/Sending/job.json after every piece and goes on at the next launch; the picked copies are in
  Sending/Outbox and go only once their file is up, so what failed or was stopped stays chosen. In front 6 pieces are
  queued, out of sight up to 50 (iOS wakes the app only when all are done, and may slow what is started then). One
  upload at a time.
- **Proof**: Run workflow > uptest sends a made-up 950 MB file from the simulator, closes the app half way, opens it
  again and compares the file the link gives back (UploadTest.swift, simulator builds only). The simulator needs the app
  signed ad hoc: unsigned, background sessions answer "unknown error".
- **Delete** moves to the Bin (roar_transfer_bin; 30 days); Restore in MyDrive > Places > Bin, or Bin in My transfers.
- **Apple and Google**: WebSignIn.swift, Supabase's PKCE flow in ASWebAuthenticationSession, back through
  roarme://auth-callback (already allowed in Supabase; the sheet catches it, RoarMe's app never sees it).
- **Session**: signed out only on a 400 / 401 for the refresh; Pro is kept per account while the server cannot answer.
