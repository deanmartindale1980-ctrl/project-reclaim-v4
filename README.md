# Project Reclaim V4

A fresh, mobile-responsive personal life-management app with Jimmy as its companion.

## What is included

- Home dashboard and My Day
- Jimmy chat interface with server-side AI endpoint
- Voice conversation controls: speak to Jimmy using the microphone, hear replies automatically, replay the latest reply, and stop playback (browser/device support required)
- Tasks with due dates and priorities
- Routines
- Focus timer and brain dump
- Goals and progress
- Mood check-ins and optional weight log
- Budget transactions and totals
- Rewards and achievements
- Local profile, export/import and delete controls
- PWA manifest and service worker
- Netlify deployment configuration

## Important status and limitations

This is a working first implementation, not a fully production-secured personal-data platform.

- App records currently persist in the browser's local storage on this device. They do not sync between devices and are not protected by account authentication.
- Do not enter highly sensitive medical, financial, or identifying information on a shared device.
- Jimmy's live AI is routed through the existing Project Reclaim Cloudflare Worker; no AI_API_KEY or Netlify secret is required by this version.
- Voice input uses the browser speech-recognition service and may require microphone permission and an internet connection. Spoken replies use the device's available English voice; a male British voice cannot be guaranteed. Use the speaker button to replay Jimmy and the square button to stop him.
- The current AI endpoint is OpenAI-compatible Chat Completions format. Set the correct base URL and model for your chosen provider.
- Jimmy can converse, but does not silently write to app records. Use the app controls to create or change records.

## Run locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The output is in `dist/`.

## Deploy to Netlify

For the full app including the server-side Jimmy function:

1. Create a new, separate Netlify site for Project Reclaim V4.
2. Deploy this project through Git integration or Netlify CLI. The manual drag-and-drop workflow only serves the built front-end and does not by itself configure environment variables or reliably package serverless functions.
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Functions directory: `netlify/functions`

## Connect Jimmy's live AI

This build forwards V4 chat messages from the Netlify function to the existing Cloudflare Worker at `https://jimmy.deanmartindale1980.workers.dev/`. The Netlify function adapts V4's messages format to the Worker format (`message` and `history`). No OpenAI API key or Netlify environment variable is required. The Cloudflare Worker must remain deployed and its Workers AI binding must remain configured.

## Data backup

Open Settings and choose Export my data (JSON). Keep the file somewhere private. Import backup restores data in this browser. Delete all local app data permanently clears this browser's Project Reclaim records.

## Before real-world use with sensitive information

A production release still needs:
- User authentication.
- A hosted database with row-level security and per-user data isolation.
- Secure cloud backup/synchronisation.
- Privacy policy and data-retention choices.
- Security review and testing.
- Provider-specific AI usage/cost controls.
- More complete accessibility and cross-browser testing.

Do not claim those protections are implemented until they have been built and verified.


## Jimmy V4 Cloudflare connection

The Netlify function at `netlify/functions/jimmy.mjs` is configured to send messages to the dedicated Jimmy V4 Cloudflare Worker:

`https://jimmy-v4.deanmartindale1980.workers.dev/`

To update the live Netlify site, deploy this project folder using a Netlify deployment method that includes serverless functions (for example, connect the project to a Git repository and deploy it through Netlify). A plain static-file upload may publish the page without deploying the function, so do not treat a successful page upload as proof that Jimmy is connected. After deployment, test a message in the live app.
