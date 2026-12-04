# DEKAI – AI Desktop Assistant

**An AI-powered desktop assistant designed to make everyday computing smarter, simpler and more productive.**

DEKAI is an AI-powered desktop assistant built with Electron, React, TypeScript and modern web technologies. It combines conversational AI, voice interaction, Windows application control, reminders, calendar management and desktop automation in one unified interface.

DEKAI is designed to provide a convenient desktop experience through a full application window, a compact assistant and a floating desktop orb.

---

## Features

### 1. AI-Powered Assistant
- Conversational AI interface.
- Context-aware conversations.
- Natural-language command handling.
- Task and reminder management.
- AI-powered responses through the hosted backend.

### 2. Windows Desktop Integration
- Electron-based Windows desktop application.
- Floating assistant orb.
- Compact assistant window.
- Always-on-top functionality.
- System tray integration.
- Global `Ctrl + Space` keyboard shortcut.
- Persistent window positioning.
- Launch Windows applications such as Calculator, Notepad, Paint and File Explorer.

### 3. Voice Interaction
- Microphone-based voice input.
- Live transcription while recording.
- Speech-to-text integration.
- Text-to-speech responses.
- Hands-free listening functionality.
- Native wake-word processing integration.

### 4. Reminders and Alarms
- Create and manage reminders using natural language.
- Schedule Windows alarms through Task Scheduler.
- Desktop notifications.
- Persistent alarm storage.
- Snooze and completion actions.
- Recurring reminders.

### 5. Calendar Management
- Day, week and month calendar views.
- Create, edit and delete calendar events.
- Event descriptions and end times.
- Calendar notifications.
- Local calendar storage.

### 6. Additional Desktop Capabilities
- Application discovery and launching.
- File and folder selection.
- Desktop notifications.
- Startup configuration.
- Floating assistant controls.
- Multiple synchronized assistant windows.

---

## Technology Stack

| Component | Technology |
|---|---|
| Desktop Framework | Electron |
| Frontend | React, TypeScript |
| Application Framework | TanStack Start |
| Development Server | Vite |
| Styling | Tailwind CSS |
| UI Components | Radix UI, shadcn-style components |
| Backend and Authentication | Supabase |
| AI Integration | Lovable AI |
| Voice Transcription | GPT Transcribe |
| Native Wake Processing | Python, openWakeWord |
| Database Schema | Drizzle ORM |
| Testing | Vitest |
| Package Manager | npm |

---

## Project Structure

```text
DEKAI/
│
├── drizzle/
│   ├── migrations/
│   │   └── meta/
│   │       └── _journal.json
│   └── schema.ts
│
├── electron/
│   ├── main.cjs
│   ├── preload.cjs
│   ├── wake-manager.cjs
│   ├── wake-worker.py
│   ├── window-position.cjs
│   └── windows-alarm.cjs
│
├── public/
│   ├── favicon.ico
│   └── robots.txt
│
├── src/
│   ├── components/
│   │   ├── ui/
│   │   ├── AppSidebar.tsx
│   │   ├── DesktopOnly.tsx
│   │   ├── DesktopWakeController.tsx
│   │   ├── Orb.tsx
│   │   ├── PageHeader.tsx
│   │   └── ReminderScheduler.tsx
│   │
│   ├── hooks/
│   │   ├── use-assistant-state.ts
│   │   ├── use-hands-free.ts
│   │   ├── use-hydrated.ts
│   │   ├── use-mobile.tsx
│   │   └── use-voice.ts
│   │
│   ├── integrations/
│   │   └── supabase/
│   │       ├── auth-attacher.ts
│   │       ├── auth-middleware.ts
│   │       ├── client.server.ts
│   │       ├── client.ts
│   │       ├── cron-auth.ts
│   │       ├── previewAuthStorage.ts
│   │       └── types.ts
│   │
│   ├── lib/
│   │   ├── alarm-sound.ts
│   │   ├── bridge.ts
│   │   ├── chat.server.ts
│   │   ├── clock.ts
│   │   ├── commands.ts
│   │   ├── error-capture.ts
│   │   ├── error-page.ts
│   │   ├── lovable-error-reporting.ts
│   │   ├── parse-event.ts
│   │   ├── parse-reminder.ts
│   │   ├── store.ts
│   │   ├── transcribe.server.ts
│   │   ├── utils.ts
│   │   ├── voice-audio.ts
│   │   └── voice-transcript.ts
│   │
│   ├── routes/
│   │   ├── api/
│   │   │   ├── chat.ts
│   │   │   └── transcribe.ts
│   │   ├── __root.tsx
│   │   ├── apps.tsx
│   │   ├── calendar.tsx
│   │   ├── chat.$threadId.tsx
│   │   ├── chat.index.tsx
│   │   ├── compact.tsx
│   │   ├── floating.tsx
│   │   ├── index.tsx
│   │   ├── notifications.tsx
│   │   ├── README.md
│   │   ├── reminders.tsx
│   │   ├── settings.tsx
│   │   └── tasks.tsx
│   │
│   ├── test/
│   │   ├── app-routing.test.tsx
│   │   ├── bridge.test.ts
│   │   ├── clock.test.ts
│   │   ├── desktop-native.test.ts
│   │   ├── electron-bridge.test.ts
│   │   ├── parse-event.test.ts
│   │   ├── parse-reminder.test.ts
│   │   ├── setup.ts
│   │   ├── use-voice.test.tsx
│   │   └── voice-transcript.test.ts
│   │
│   ├── router.tsx
│   ├── routeTree.gen.ts
│   ├── server.ts
│   ├── start.ts
│   └── styles.css
│
├── supabase/
│   └── config.toml
│
├── AGENTS.md
├── bun.lock
├── bunfig.toml
├── components.json
├── eslint.config.js
├── package-lock.json
├── package.json
├── README.md
├── roadmap.md
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## Getting Started

### Prerequisites

Install the following tools:

- Node.js
- npm
- Git
- Windows 10 or later for Windows-specific desktop functionality

### 1. Clone the repository

```bash
git clone <repository-url>
cd DEKAI-AI-Desktop-Assistant
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local `.env` file containing the environment variables required by your development environment.

**Security:** Never upload `.env` files, API keys, database passwords or private credentials to GitHub.

### 4. Run DEKAI

Start the desktop development environment with:

```bash
npm run desktop
```

This command automatically:

1. Starts the Vite development server.
2. Waits until the frontend is available.
3. Launches the Electron desktop application.

Only one terminal is required.

To run the web application separately:

```bash
npm run dev
```

---

## Voice Assistant Setup

DEKAI supports microphone recording and voice transcription through its hosted AI integration.

Native local wake-word processing requires additional configuration:

- Compatible 64-bit Python installation.
- openWakeWord.
- ONNX Runtime.
- NumPy.
- SoundDevice.
- Trained DEKAI wake-word models.

The trained `Hey DEKAI` and `Hello DEKAI` models are not included in the repository.

Refer to the [openWakeWord project](https://github.com/dscripka/openWakeWord) for model training and setup.

---

## Testing and Development

Run the following commands:

**Build the application**

```bash
npm run build
```

**Run automated tests**

```bash
npm test
```

**Run code linting**

```bash
npm run lint
```

Windows-specific functionality should be tested on an actual Windows device.

---

## Security

DEKAI uses Electron context isolation and a restricted preload bridge for desktop communication.

Security practices include:

- Keep API keys and private credentials on the server.
- Exclude `.env` files from Git.
- Validate IPC requests.
- Restrict desktop permissions to trusted application origins.
- Never expose Supabase service-role credentials in frontend code.
- Use appropriate access controls for backend APIs.

---

## Current Limitations

DEKAI is actively under development. The following capabilities require additional configuration, implementation or real-device verification:

- Standalone Windows installer has not yet been released.
- Trained DEKAI wake-word models are not bundled.
- Physical microphone and wake-word accuracy require testing.
- Windows Task Scheduler and notification behavior require Windows acceptance testing.
- Google Calendar and Outlook synchronization are not currently integrated.
- Some advanced assistant actions and customization features remain unfinished.

---

## Future Development

Planned improvements include:

- Standalone Windows installer.
- Improved AI assistant intelligence.
- Advanced desktop automation.
- Enhanced voice interaction.
- Improved notification and alarm management.
- Additional integrations and productivity features.
- Production security and performance improvements.

---

## Project Status

**DEKAI is an actively developed project.**

The Electron desktop shell, assistant interface, floating orb, reminders, calendar and voice interaction features are implemented, with some Windows-specific functionality still requiring real-device verification.

---

## License

No open-source license has been selected yet. All rights remain with the respective rights holders until a license is added.

---

**DEKAI – Making your desktop smarter, simpler and more productive.**