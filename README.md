# BusiCard

Cross-platform (Android + iOS) React Native app for beaming business cards via
NFC and Bluetooth, with OCR scanning and native-contacts integration.

## Features

- Scan a business card with the camera (or gallery) — on-device OCR auto-fills
  the contact fields.
- App contact store (SQLite) plus sync to the phone's native Contacts app.
- Multi-entry phone numbers and social links, each with labels.
- Beam your card over NFC (tap) or Bluetooth (scan & pick); received cards land
  in an inbox for review before saving.

## Running

Requires a native build (NFC/BLE/contacts don't work in Expo Go) and a physical
device for NFC/Bluetooth.

```bash
npx expo run:android   # build + install on a connected Android device
npx expo run:ios       # build + install on a connected iOS device / simulator
```

## Testing the card parser

The OCR text → fields logic lives in a pure, dependency-free module
(`src/services/cardParser.ts`) so it can be unit-tested without a device. Tests
are fixture-based: each fixture is the raw OCR text of a real card plus the
fields we expect to parse out of it.

```bash
npm run test:parser
```

To add a card: scan it, copy the **Detected Text** box from the My Card screen,
and paste it as a new fixture in `src/services/cardParser.test.ts` with the
expected fields. This locks in the behaviour and guards against regressions.
