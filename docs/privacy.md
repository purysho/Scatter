# Privacy

- **Local only.** Lesson banks are stored in this browser's `localStorage` (`scatter.v1.*`), **unencrypted**. Anyone with access to this browser profile/device can read them. Export a JSON backup for safekeeping; use **Erase all local data** on shared devices.
- **No accounts, no student identities, no analytics, no telemetry, no ads, no remote fonts/models.** No server and no mandatory internet; after first load the PWA works offline.
- **Teacher-only notes** (`teacherNote`) are stored with the lesson but are **not rendered in projector mode** and must not be treated as a security boundary on a shared screen — Projector is a presentation mode, not protected access. The teacher chooses explicitly before showing answers.
- **Exports are user-initiated files** (CSV/JSON/PNG/print). CSV cells beginning with `= + - @` are escaped against formula injection. Imports are plain text only and are never executed as HTML/code.
- **Desktop (Electron):** sandboxed, `nodeIntegration:false`, `contextIsolation:true`, navigation/permissions denied, network not required. External links (release downloads) open via the system browser only.
