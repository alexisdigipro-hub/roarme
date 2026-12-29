# RoarScout for iPhone

A director's viewfinder (Alex, 29 Dec 2026: "an app like Cadrage", iPhone first). SwiftUI, iOS 17+, no dependencies, no
account, nothing leaves the phone. It lives in this repository only because the App Store Connect key is here.

- Optics.swift: the mathematics, tested by tests/main.swift. Gear.swift: cameras and lens sets, each with its source.
- Camera.swift: each back lens of the phone by itself (never the "triple" camera, which changes lens on its own). Its angle
  comes from iOS; Settings has a check with a tape measure and a correction for each lens.
- FinderView.swift: the finder. Pages.swift: camera, lens, frame, settings, shots. Model.swift: what is kept
  (Application Support/Shots: book.json and a clean jpg of the whole sensor for each shot). Paper.swift: the picture that is
  shared and the PDF shot list.
- The simulator has no camera: a still (demo.jpg) stands in, and -shot <page> opens a page for the screenshots.

Built by .github/workflows/roarscout-ios.yml. Not there yet: video, GPS and the sun's path, TestFlight.
