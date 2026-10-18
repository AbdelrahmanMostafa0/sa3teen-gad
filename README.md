<p align="center">
  <img src="public/banners/readme-banner.png" alt="Sa3teen Gad Banner" width="100%">
</p>

# Sa3teen Gad (ساعتين جد)

> **Your personal productivity companion for focused work, prayer times, and healthy habits.**

**Sa3teen Gad** : is a productivity web application designed to help you stay focused and balanced throughout your workday. Built with Arabic speakers in mind, it combines the Pomodoro technique, task management, Islamic prayer times, and wellness reminders in a beautiful minimalistic interface.

> ⚠️ **Status**: This app is currently under active development. Some features are planned but not yet implemented.

---

## ✨ Current Features

### 🍅 Pomodoro Timer

- **Focus sessions** with customizable duration (default: 25 minutes)
- **Short breaks** to recharge (default: 5 minutes)
- **Long breaks** to recharge (default: 15 minutes)
- Audio notifications when timers complete
- Auto-switch between focus and break modes
- Visual timer display with start/pause/reset controls

### ✅ Task Management

- **CRUD Operations**: Create, edit, delete, and mark tasks as completed.
- **Drag & Drop Sorting**: Intuitive task reordering using `dnd-kit` and fractional indexing.
- **Subtasks Support**: Break down tasks into smaller actionable items.
<!-- - **Advanced Filtering**: Filter tasks by time range (Today, Week, Month) and status. -->
- **Cloud Storage**: Secure data persistence using MongoDB.
- **Pagination**: Efficient client-side pagination for performance.

### 🕌 Prayer Times

- Automatic Islamic prayer times based on your location
- Displays all 5 prayer times: Fajr, Dhuhr, Asr, Maghrib, Isha
- Powered by [Aladhan Prayer Times API](https://aladhan.com/prayer-times-api)
- Localized in Arabic with 12-hour format
- Configurable city and country settings

### ⏰ Routines (custom reminders)

Reminders built for people who spend long hours at a laptop: drink water, rest your eyes (20-20-20), stretch, check posture, adhkar, prayer, or anything you define.

- **Three schedule types**: every N minutes (optionally only during work hours), fixed times on chosen days (e.g. Al-Kahf every Friday), or anchored to a prayer / start or end of the workday with an offset (e.g. 10 minutes before every prayer)
- **Work hours & quiet hours**: overnight shifts supported; quiet hours silence everything except routines marked to bypass them (like Fajr)
- **Break-aware**: routines marked "wait for the break" are held during a Pomodoro focus session and delivered as soon as it ends
- **Done / snooze / skip** from the reminder, daily goals with progress (e.g. 8 glasses), a preset gallery, and a live "next reminders" preview while editing
- **Deduplicated delivery**: each fire is recorded once per `(routine, scheduledFor)` via a unique index, so several open tabs never show the same reminder twice
- **Timezone & DST correct**: a pure scheduling engine (`src/shared/schedule`) computes fire times in the user's zone; prayer times are calculated server-side with [adhan](https://github.com/batoulapps/adhan-js) from geocoded coordinates
- Existing users' old water/prayer reminder settings are migrated to routines automatically on first load

### 📲 Push Notifications & Background Worker

Reminders reach you even when the site is closed, on desktop and on mobile (installed PWA on iOS 16.4+).

- **Web Push** (VAPID) through the service worker, with **Done / Snooze** buttons that answer the reminder straight from the notification
- **Reminders worker** (`worker/`): a separate Node service using **BullMQ + Redis**. It scans for due routines every 30 s and schedules delayed delivery jobs with idempotent ids
- **Tabs first, push as fallback**: open tabs send a presence heartbeat, and the worker gives them a grace period (or waits for the focus session to end) before pushing, so you never get the same reminder twice
- Retries with exponential backoff, failed jobs kept for inspection, graceful shutdown, `/healthz`, and a password-protected **Bull Board** dashboard
- Bundled with esbuild into a single file; small multi-stage **Docker** image (`worker/Dockerfile`)

Design rationale: [docs/adr/0001-reminder-delivery.md](docs/adr/0001-reminder-delivery.md)

```
 Browser tab ──heartbeat──▶ Redis (presence)           Push service (FCM/APNs/Mozilla)
     │  ▲                       ▲                                   ▲
     │  └─ in-page reminder     │                                   │ encrypted payload
     ▼                          │                                   │
 Next.js API ──writes──▶ MongoDB (routines, events) ◀── Worker (BullMQ: scan / deliver / maintenance)
                     unique (routineId, scheduledFor) = one delivery per fire
```

### 👤 Guest User Handling

The application provides a seamless experience for visitors without requiring immediate registration.

- **Mechanism**: A unique `guestId` is generated and tracked for non-authenticated users.
- **Data Isolation**: Tasks and settings are securely associated with this ID, ensuring guests only see their own data.
- **Implementation Details**: The backend automatically switches contexts based on authentication status.

```typescript
// Backend logic to switch between User ID and Guest ID
export function getAuthContext(req: AuthenticatedRequest) {
  const { userId, guestId } = req.user;
  // Prioritize registered userId, fallback to guestId
  const authId = userId ? { userId } : { guestId };
  return { userId, guestId, authId };
}
```

### 🔢 Task Drag & Drop

I use **Fractional Indexing** to handle task reordering efficiently. This allows to update the position of a single task without needing to re-index the entire list.

- **How it works**: Every task has a floating-point `order` value.
- **Reordering**: When a task is moved, its new `order` is calculated based on its new neighbors.
  - **Between two tasks**: Average of the two neighbors' orders.
  - **At the top**: High-ranking neighbor + buffer (e.g., 10000).
  - **At the bottom**: Low-ranking neighbor / 2.
- **Performance**: This results in O(1) writes for reordering operations, making it highly scalable.

```typescript
// Logic to calculate the new order index
let newOrder: number;
if (prevOrder !== null && nextOrder !== null) {
  // Insert between two tasks: use midpoint
  newOrder = (prevOrder + nextOrder) / 2;
} else if (nextOrder !== null) {
  // Insert at the top (before the current first task)
  newOrder = nextOrder + 10000;
} else if (prevOrder !== null) {
  // Insert at the bottom (after the current last task)
  newOrder = prevOrder / 2;
}
```

---

## 🔮 Planned Features

- 📅 **Meeting Mode** - Pause all timers with one click
- ⏱ **Time Worked Tracker** - Track your daily work hours
- 📊 **Analytics Dashboard** - Visual breakdown of productivity stats

---

## 🛠️ Technology Stack

### Core

- **[Next.js 16.0.10](https://nextjs.org/)** - React framework with App Router
- **[React 19.2.1](https://react.dev/)** - UI library
- **[DNDKit ](https://dndkit.com/)** - Drag and drop library
- **[TypeScript](https://www.typescriptlang.org/)** - Type safety
- **[Redux Toolkit](https://redux-toolkit.js.org/)** - State management
- **[MongoDB](https://www.mongodb.com/) + [Mongoose](https://mongoosejs.com/)** - Database
- **[Redis](https://redis.io/) + [BullMQ](https://docs.bullmq.io/)** - Rate limiting, presence, background jobs
- **[web-push](https://github.com/web-push-libs/web-push)** - Web Push (VAPID)
- **[Vitest](https://vitest.dev/)** - Unit and integration tests, run in GitHub Actions

### Styling & UI

- **[Tailwind CSS 4](https://tailwindcss.com/)** - Utility-first CSS framework
- **[Motion](https://motion.dev/)** - Animation library

### Utilities

- **[date-fns](https://date-fns.org/)** - Date manipulation and formatting
- **[Axios](https://axios-http.com/)** - HTTP client for API requests
- **[nanoid](https://github.com/ai/nanoid)** - Unique ID generation
- **[React Hook Form](https://react-hook-form.com/)** - Form management

---

## 📁 Project Structure

```
sa3teen-gad/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx         # Root layout with providers
│   │   ├── page.tsx           # Home page
│   │   └── globals.css        # Global styles
│   ├── components/            # React components
│   │   ├── navbar/           # Navigation and settings
│   │   ├── pomodoro/         # Timer components
│   │   ├── prayers/          # Prayer times display
│   │   ├── reminders/        # Water reminder
│   │   ├── tasks/            # Task management
│   │   └── ui/               # Shared UI components
│   ├── store/                # Redux state management
│   │   ├── features/         # Redux slices
│   │   └── store.ts          # Store configuration
│   ├── hooks/                # Custom React hooks
│   ├── types/                # TypeScript definitions
│   ├── utils/                # Utility functions
│   ├── services/             # API services
│   ├── context/              # React Context providers
│   └── data/                 # Static data
├── public/                   # Static assets
│   ├── fonts/               # Custom fonts
│   ├── sound/               # Audio files
│   └── ...                  # Images and icons
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20.x or higher
- **npm** or **yarn** package manager

### Installation

```bash
# Clone the repository
git clone https://github.com/AbdelrahmanMostafa0/sa3teen-gad.git

# Navigate to the project directory
cd sa3teen-gad

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the app.

### Local infrastructure & tests

```bash
# MongoDB + Redis for local development
docker compose up -d

# Unit tests (scheduling engine, prayer times, schemas, utils)
npm test

# Include the API integration tests (real MongoDB)
MONGODB_TEST_URI=mongodb://localhost:27017 npm test
```

Copy `.env.example` to `.env` first; environment variables are validated at startup.

### Running the reminders worker

```bash
# Generate VAPID keys once and put them in .env (web app and worker)
npx web-push generate-vapid-keys

npm run worker:dev                           # on the host, with hot TS via tsx
docker compose --profile worker up -d        # or as a container

# Production bundle / image
npm run worker:build && npm run worker:start
docker build -f worker/Dockerfile -t sa3teen-gad-worker .
```

Set `BULL_BOARD_PASSWORD` to enable the queue dashboard at `http://localhost:8080/admin/queues`.

### Deploying this version

Settings documents now have a unique index per user/guest. If older duplicate documents exist the index can't be built, so run the migration once against production first:

```bash
npm run migrate:dedupe-settings            # dry run
npm run migrate:dedupe-settings -- --apply
```

### Build for Production

```bash
# Create an optimized production build
npm run build

# Start the production server
npm start
```

---

## 🎯 How to Use

1. **Set Your Location**: Click the settings icon to configure your city and country for accurate prayer times
2. **Start a Pomodoro**: Choose between Focus mode or Break mode, then click start
3. **Manage Tasks**: Add tasks using the input field, mark them complete, or delete them
4. **Build Your Routines**: Open "روتيني" to add water, eye-break, stretch, adhkar and prayer reminders, and set your work and quiet hours in settings
5. **Track Prayer Times**: View all daily prayer times at the top of the page

---

## 📧 Contact

**Abdelrahman Mostafa**  
GitHub: [@AbdelrahmanMostafa0](https://github.com/AbdelrahmanMostafa0)

---

<div align="center">
  <p>ساعتين شاي وكوباية جد وكله هيبقى تمام 🍵</p>
</div>
