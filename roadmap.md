# DEKAI assistant upgrade

## Final Windows brief
- [x] Harden floating window positioning, compact placement, shared orb activity and desktop permissions
- [x] Replace cloud wake-phrase checks with real local background engine integration and native setup documentation
- [x] Centralize live device clock, 12/24-hour formatting, recurrence/date parsing
- [x] Persist and deduplicate desktop alarms; add Windows scheduled alarm integration (Windows runtime unverified)
- [x] Progressive speech input, silence completion, edit-before-submit and stop-speaking controls
- [x] Calendar day/week/month views and event reminders
- [x] Security regression tests, preview verification and delivery instructions
- [ ] Actual wake phrase activation: blocked on trained Hey/Hello DEKAI models and native installation
- [ ] Windows acceptance: blocked on a Windows device (Task Scheduler, physical mic, tray/startup, monitors, hidden alerts)
- [ ] Fully renderer-independent alert speech/sound and native notification actions: requires native Windows implementation/verification
- [ ] Autonomous multi-step action planner, folder aliases, configurable shortcuts/theme, natural-language calendar end times: deferred scope, not implemented

## Desktop compatibility repair
- [x] Normalize older desktop bridges and return unsupported results for missing alarm APIs
- [x] Align preload/main alarm contract and add CSP without unsafe-eval
- [x] Test dashboard in Chrome, older-preload compatibility, and real Linux Electron; production build passes (Windows device unverified)

- [x] Floating + compact Electron windows (draggable, always-on-top, position memory, tray, Ctrl+Space) with /floating and /compact routes sharing state
- [x] Live incremental transcription while recording (chunked, no word repetition)
- [x] Local background wake engine integration replaces cloud checks; actual activation awaits trained models
- [x] Calendar: local events, /calendar route, natural-language commands, dashboard card
- [x] Reminders: snooze/dismiss/complete, alarm sound, spoken announcements, missed-on-restart, no duplicates, Electron main-process alarms when hidden
- [x] Date/time accuracy: single local-time source into AI chat, parse "tonight", "next Monday", "November 10"
- [x] Settings: hands-free switch, microphone selection, notification sound, spoken reminders, floating icon visibility
- [x] Tests + production build + README testing notes
- Open: trained DEKAI openWakeWord models and native Python environment are required; cloud wake detection has been removed
- Open: physical Windows device verification (mic, tray, floating window, alarms) — user-side; steps in README
- Open: Google Calendar/Outlook sync — not connected; events are local only
