# Accessibility

Targets: WCAG 2.2 AA patterns (not certified — no claim is made).

Implemented: full keyboard path (Tab/Shift+Tab, Enter/Space select/place, arrows move tiles within the answer lane, Escape clears focus, explicit Move left/right buttons in projector), drag as enhancement only, visible focus outlines, `aria-live` announcements for check results (not whole-sentence repetition), large touch targets (≥44px, projector tiles larger), 200% zoom tolerance, `prefers-reduced-motion` respected, status never conveyed by colour alone (text feedback + shapes/labels), mobile portrait fallback layout, en-GB/zh-Hans UI with correct `lang`, CJK glyphs in UI/PNG/print.

Known gaps / honest limits: screen-reader and phonetic-IME passes are manual owner checks (see HANDOFF.md) — automated tests cover keyboard operation and DOM privacy, not assistive-tech behaviour. Contrast uses the navy/paper/aqua/amber tokens with dark text on tiles; verify on your projector. Timer is optional, pausable, and never auto-marks on expiry/sleep.
