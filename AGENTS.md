<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Desktop ops (app launch, tray, Ctrl+Space, notifications) live only in electron/main.cjs behind the whitelisted preload bridge (window.dekai); the web UI checks getBridge() and never simulates them. Why: brief forbids browser simulation.
- Electron loads the hosted app URL (DEKAI_URL) so the AI chat route and LOVABLE_API_KEY stay server-side.
- App data (threads, reminders, tasks, settings) is in localStorage via src/lib/store.ts. Why: no backend accounts yet.
- Voice input records complete MediaRecorder containers and posts to the first-party TanStack /api/transcribe streaming route; only the server reads the existing AI key. Why: browser SpeechRecognition fails in Electron and credentials must not ship to clients.
- Electron microphone permissions are restricted to audio from the hosted DEKAI window. Why: remote content must not gain camera or unrelated desktop permissions.
- Three Electron windows (full, compact at /compact, floating orb at /floating) share one localStorage state; store.ts re-syncs via the "storage" event, and __root.tsx renders /compact and /floating without the app shell. Why: all assistant modes must share conversation and app state.
- Wake detection runs in a main-owned Python openWakeWord worker using explicitly installed local ONNX models; no renderer wake audio uploads and no model means a setup error, not armed status. Why: wake detection must be truly local and must not pretend phrase support without trained models.
- Reminders are mirrored to the Electron main process via dekai:syncAlarms so they fire while windows are hidden; the renderer ReminderScheduler stays the source of truth and dedupes by id. Why: alarms must work minimized without double-firing.
- Normalize every desktop bridge method through getBridge; missing native capabilities return safe fallbacks, and syncAlarms resolves an explicit result. Why: hosted frontend updates must remain compatible with older installed preload/main versions.
- Apply CSP to browser documents and Electron trusted main-frame responses without unsafe-eval; retain inline scripts only for TanStack SSR hydration. Why: hosted desktop content needs restrictions without breaking hydration.
- Every /api/chat request carries the client's local date/time and timezone, injected into the system prompt server-side. Why: the server runs UTC and would misread "today"/"tomorrow" for the user's timezone.
- Local clock formatting/context and recurrence arithmetic share src/lib/clock.ts, and recurrences advance using local calendar days. Why: live time and DST transitions must not drift across modes.
- Electron persists alarm mirrors, replaces edited timers, and arbitrates delivery by id and due timestamp; Windows scheduled tasks use fixed PowerShell code with JSON stdin. Why: hidden/restarted windows need durable, deduplicated alarms without shell interpolation.
- Electron window positions use screen work areas in device-independent pixels and re-clamp after display changes. Why: disconnected monitors and scaling must not strand the orb or compact window.
