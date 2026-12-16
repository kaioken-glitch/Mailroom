<div align="center">


<img src="apps/web/public/logo.svg" alt="Mailroom" width="180" height="180">

<h3><em>Mailroom</em></h3>

<h3>Give your inbox some room.</h3>

<p><strong>Company mail and support tickets, kept out of your personal inbox.</strong></p>

### Give your inbox some room.

**Company mail and support tickets, kept out of your personal inbox.**

<br>

[![Latest release](https://img.shields.io/github/v/release/kaioken-glitch/Mailroom?style=for-the-badge&color=1f8fbf&label=release)](https://github.com/kaioken-glitch/Mailroom/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kaioken-glitch/Mailroom/total?style=for-the-badge&color=24292f)](https://github.com/kaioken-glitch/Mailroom/releases)
[![Status](https://img.shields.io/badge/status-live-2da44e?style=for-the-badge)](https://mailroom.com.de/status)

![React](https://img.shields.io/badge/React_19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?style=flat-square&logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-ff4154?style=flat-square&logo=reactquery&logoColor=white)

<br>

[**Open Mailroom**](https://mailroom.com.de) &nbsp;·&nbsp; [**Download the desktop app**](#-desktop-app) &nbsp;·&nbsp; [**Run it locally**](#-run-it-locally) &nbsp;·&nbsp; [**Status**](https://mailroom.com.de/status)

</div>

---

## The problem

Every airline, bank, shop and utility wants your email address. Give them your personal one and your real conversations get buried under receipts, delivery pings, newsletters, and the support ticket you have been waiting on for a week.

**Mailroom is a second address, built for exactly that mail.** You give companies your Mailroom address. Everything they send lands in one calm place, sorted by company, with anything waiting on you clearly marked. Your personal inbox goes back to being for people.

<table>
<tr>
<td width="50%" valign="top">

### Your inbox today

- A support reply sits between a promo and a receipt
- You can't tell who is waiting on whom
- A delivery update pushes a real question off screen
- You reply from a tab you opened an hour ago

</td>
<td width="50%" valign="top">

### With Mailroom

- One thread per company, with a clear status
- **Needs reply** shows what is waiting on *you*
- Tracking updates live in their own place
- You answer from the same screen, with templates

</td>
</tr>
</table>

---

## How it works

```mermaid
flowchart LR
    A["🏢 Company<br/>airline, bank, shop"] -->|"emails your<br/>Mailroom address"| B["📬 Mailroom"]
    B --> C{"What is it?"}
    C -->|"Support conversation"| D["🎫 Ticket<br/>one thread per company"]
    C -->|"Order or delivery"| E["🔔 Updates<br/>tracking, no noise"]
    C -->|"Newsletter or promo"| F["📰 Handled<br/>out of your way"]
    C -->|"Sign-in or security"| G["🛡️ Forwarded to your<br/>personal email too"]
    D --> H["✍️ Reply from Mailroom<br/>with templates"]
    H -->|"goes to the company"| A
```

1. **Get your address.** Sign up and receive your own, like `you@in.mailroom.com.de`.
2. **Give it to companies.** Use it for airlines, shops, banks and utilities instead of your personal email.
3. **Replies sort themselves.** Messages are grouped by company, and anything waiting on you is marked so nothing slips by.

---

## Features

| | Feature | What you get |
|:-:|---|---|
| 🎫 | **One thread per company** | Support conversations grouped by company, with a status you can read at a glance: open, active or resolved. |
| ↩️ | **Needs reply** | See which conversations need *your* answer and which are waiting on the company. |
| 🔔 | **Updates without the noise** | Order and delivery tracking stays in its own place and never pushes a real reply off screen. |
| 🛡️ | **Sign-in safety net** | Sign-in and security mail is also forwarded to your personal email, so you are never locked out of an account. |
| 📰 | **Promotions handled** | Newsletters and promotions are kept out of your way instead of piling up next to your tickets. |
| ✍️ | **Reply from one place** | A compact composer with Cc / Bcc, and reply templates for the messages you send often. Type `/` to open them. |
| 🎧 | **Support desk mode** | Teams answering their own customers get templates grouped by kind (Bugs, Updates, Feedback, Resolved). |
| 🧭 | **Compose** | Start a new email to a company straight from the home screen. |
| 🎨 | **Themes** | Light and dark looks plus several design styles, from print and glass to macOS and Fluent. |
| 💬 | **Help and feedback** | Report a problem or share an idea from inside the app. You choose whether technical details are attached. Never your mail. |
| 🖥️ | **Desktop app** | Native builds for Windows, macOS and Linux that keep you signed in. |
| 📡 | **Public status page** | See how the system is doing right now, no account needed. |

---

## 🖥 Desktop app

Download the latest build from the [**Releases page**](https://github.com/kaioken-glitch/Mailroom/releases/latest).

<div align="center">

<a href="https://github.com/kaioken-glitch/Mailroom/releases/latest/download/Mailroom-Setup.exe"><img alt="Download for Windows" src="https://img.shields.io/badge/Download-Windows-1f8fbf?style=for-the-badge"></a>
<a href="https://github.com/kaioken-glitch/Mailroom/releases/latest/download/Mailroom.dmg"><img alt="Download for macOS" src="https://img.shields.io/badge/Download-macOS-24292f?style=for-the-badge"></a>
<a href="https://github.com/kaioken-glitch/Mailroom/releases/latest/download/Mailroom.AppImage"><img alt="Download for Linux" src="https://img.shields.io/badge/Download-Linux-e5a00d?style=for-the-badge"></a>

</div>

| System | File | If your computer blocks it |
|---|---|---|
| Windows | `Mailroom-Setup.exe` | **More info** → **Run anyway** |
| macOS (Apple Silicon) | `Mailroom.dmg` | **System Settings** → **Privacy & Security** → **Open Anyway** |
| Linux | `Mailroom.AppImage` or `Mailroom.deb` | `chmod +x Mailroom.AppImage`, then run it |

> [!NOTE]
> The app isn't code-signed yet, so a warning on first launch is expected.

---

## 🛠 Built with

| Layer | Tech |
|---|---|
| UI | React 19, TypeScript, React Router 7 |
| Build | Vite 8 |
| Data | TanStack Query for fetching and caching |
| Auth and database | Supabase |
| Motion and icons | Framer Motion, Lucide |
| Styling | Hand-written CSS driven by design tokens and a theme system, no CSS framework |
| Quality | ESLint, Prettier, strict TypeScript |

---

## 🚀 Run it locally

You need **Node.js 20 or newer** and a Supabase project.

```bash
# 1. Clone
git clone https://github.com/kaioken-glitch/Mailroom.git
cd Mailroom/web

# 2. Install
npm install

# 3. Configure
cp .env.example .env
#    then fill in the values below

# 4. Start the dev server
npm run dev
```

### Environment variables

| Variable | Required | What it is |
|---|:-:|---|
| `VITE_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | ✅ | Your Supabase publishable key (the legacy `VITE_SUPABASE_ANON_KEY` also works) |
| `VITE_API_URL` | for admin | Where the Mailroom API runs, default `http://localhost:3000`. Only the admin pages need it |

For production, set the same variables in your host's build environment and rebuild.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Vite with hot reload |
| `npm run build` | Type-check with `tsc`, then build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

> [!TIP]
> Building for the desktop app? `vite build --mode desktop` selects `.env.desktop`. The desktop shell serves the bundle from `app://mailroom/`.

---

## 🗂 Project layout

```text
Mailroom/
└── web/
    ├── public/              logo, favicons, web manifest
    └── src/
        ├── pages/           Landing, All (home), Compose, TicketDetail,
        │                    SupportComplaints, UpdatesTracking, Other,
        │                    Companies, Settings, Status, Admin, auth screens
        ├── components/
        │   ├── tickets/     ReplyBox, TicketCard, TicketRow, skeletons
        │   ├── support/     Help and feedback sheet
        │   ├── layout/      AppShell, Sidebar, TopNav, BottomNav
        │   ├── settings/    appearance, signature, reply templates
        │   ├── auth/        sign-in flow and providers
        │   └── ui/          shared building blocks
        ├── lib/             replies, supportDesk, addresses, search, settings, api
        ├── hooks/           data and auth hooks (threads, profile, support desk)
        └── styles/          tokens first, then layered theme and feature CSS
```

---

## 🎨 A note on styling

Mailroom's CSS is layered on purpose, and **load order matters**. Files are imported in `src/main.tsx` from the base styles to the most specific, and a later file wins a tie. If a style change "does nothing", check two things first: that the stylesheet is imported in `main.tsx`, and which earlier file is overriding it (browser DevTools → *Styles* shows the crossed-out rule).

---

## 🔐 Privacy

- Mailroom only handles mail from companies you gave your Mailroom address to.
- "Include technical details" in Help and feedback sends page, theme, screen size and browser. **Never your mail.**
- Your personal email stays yours. Sign-in and security messages are forwarded there as a safety net.

---

## 🧾 Releases

Releases are tagged `vMAJOR.MINOR.PATCH`. Each one lists what changed and links the installers.

```bash
git tag -a v1.3.1 -m "v1.3.1: short summary"
git push origin v1.3.1
```

See the [**Releases page**](https://github.com/kaioken-glitch/Mailroom/releases) for notes and downloads.

---

## 🤝 Contributing

Found a bug or have an idea? Use **Help and feedback** inside the app, or [open an issue](https://github.com/kaioken-glitch/Mailroom/issues). If you send a pull request:

1. Branch from `main`.
2. Run `npm run lint` and `npm run build` before you push.
3. Keep the change focused and describe what you saw and what you changed.

---

<div align="center">

**[mailroom.com.de](https://mailroom.com.de)**

*One inbox for support and company updates, kept apart from your personal email.*

</div>
