<p align="center">
  <img src="public/banners/readme-banner.png" alt="Sa3teen Gad: an unimpressed cat in headphones with one paw on a giant glass of mint tea" width="100%">
</p>

# Sa3teen Gad (ساعتين جد)

> **Your personal productivity companion for focused work, prayer times, and healthy habits.**

**Sa3teen Gad** : is a productivity web application designed to help you stay focused and balanced throughout your workday. Built with Arabic speakers in mind, it combines the Pomodoro technique, task management, Islamic prayer times, and wellness reminders in a beautiful minimalistic interface.

> ⚠️ **Status**: This app is currently under active development. Some features are planned but not yet implemented.

---

## Screenshots

![Focus session, with the current task next to the timer](docs/images/focus.webp)

| Short break | Long break |
| --- | --- |
| ![Short break](docs/images/short-break.webp) | ![Long break](docs/images/long-break.webp) |
| **Tasks** | **Settings** |
| ![Tasks page](docs/images/tasks.webp) | ![Settings page, where you can put yourself in the timer drawings](docs/images/settings.webp) |

On the phone, in the light, dark and black themes:

![Three phone screens](docs/images/phones.webp)

---

## Current Features

### Pomodoro Timer

- **Focus sessions**, **short breaks** and **long breaks** with your own durations
- Keeps running when you change page, refresh, or put the tab in the background
- Pick a task to focus on; it stays next to the timer until you check it off
- After 4 focus sessions the long break is selected for you
- Sound and notification when a session ends (from one tab only, if several are open)
- `Space` starts and pauses
- Today's focus time for signed-in users

### Task Management

![A cat walking off with a to-do list](docs/images/todo.webp)

- Create, edit, complete and delete, with undo
- Notes and subtasks, with progress shown on the task
- Reorder by mouse, touch or keyboard
- Filters and pages for all, active and completed tasks

### Prayer Times

- Times for your city, with the next prayer highlighted and a countdown
- Reminders before and at prayer time, with a switch for each prayer
- Powered by the [Aladhan Prayer Times API](https://aladhan.com/prayer-times-api)

### Water Reminder

- Sound and notification at the interval you choose

### Settings

- Every change saves by itself
- Light, dark and black themes
- Turn browser notifications on from the page

### Be the Main Character

- Put yourself in the timer drawings instead of me, from settings
- Copy the prompt, download the pose, and give both with two or three photos of you to an image AI
- The background is removed in the browser before the drawing is uploaded; your photo never reaches the app
- Stored as WebP at full size, about 100 to 200 KB each
- Needs an account; each pose can go back to the original

### Guest User Handling

The application provides a seamless experience for visitors without requiring immediate registration.

- **Mechanism**: A unique `guestId` is generated and tracked for non-authenticated users.
- **Data Isolation**: Tasks and settings are securely associated with this ID, ensuring guests only see their own data.
- **Signing in**: Tasks created as a guest move to the account on login or registration.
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

### Task Drag & Drop

I use **Fractional Indexing** to handle task reordering efficiently. This allows to update the position of a single task without needing to re-index the entire list.

- **How it works**: Every task has a floating-point `order` value.
- **Reordering**: When a task is moved, its new `order` is calculated based on its new neighbors.
  - **Between two tasks**: Average of the two neighbors' orders.
  - **At the top**: High-ranking neighbor + buffer (e.g., 10000).
  - **At the bottom**: Low-ranking neighbor / 2.
- **Performance**: This results in O(1) writes for reordering operations, making it highly scalable.

The calculation lives in `src/lib/taskOrder.ts`, shared by the browser and the API.

---

## Planned Features

- **Meeting Mode** - Pause all timers with one click
- **Time Worked Tracker** - Track your daily work hours
- **Analytics Dashboard** - Visual breakdown of productivity stats

---

## Technology Stack

### Core

- **[Next.js 16.0.10](https://nextjs.org/)** - React framework with App Router
- **[React 19.2.1](https://react.dev/)** - UI library
- **[DNDKit ](https://dndkit.com/)** - Drag and drop library
- **[TypeScript](https://www.typescriptlang.org/)** - Type safety
- **[Redux Toolkit](https://redux-toolkit.js.org/)** - State management

### Styling & UI

- **[Tailwind CSS 4](https://tailwindcss.com/)** - Utility-first CSS framework
- **[Radix UI](https://www.radix-ui.com/)** - Accessible dialogs, menus and switches

### Utilities

- **[date-fns](https://date-fns.org/)** - Date manipulation and formatting
- **[Axios](https://axios-http.com/)** - HTTP client for API requests
- **[Zod](https://zod.dev/)** - Validation
- **[Vitest](https://vitest.dev/)** - Unit tests

---

## Project Structure

```
sa3teen-gad/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx         # Root layout with providers
│   │   ├── page.tsx           # Home page
│   │   └── globals.css        # Global styles
│   ├── assets/art/            # Illustrations
│   ├── components/            # React components
│   │   ├── engine/           # Timer, prayer and water logic that runs on every page
│   │   ├── home/             # Home screen layout
│   │   ├── navbar/           # Navigation
│   │   ├── pomodoro/         # Timer panel
│   │   ├── prayers/          # Prayer times strip
│   │   ├── settings/         # Settings page
│   │   ├── tasks/            # Task management
│   │   └── ui/               # Shared UI components
│   ├── lib/                  # Plain logic (timer, prayer, ordering) and API handlers
│   ├── store/                # Redux state management
│   │   ├── features/         # Redux slices
│   │   └── store.ts          # Store configuration
│   ├── hooks/                # Custom React hooks
│   ├── types/                # TypeScript definitions
│   ├── utils/                # Utility functions
│   ├── services/             # API services
│   └── data/                 # Static data
├── public/                   # Static assets
│   ├── fonts/               # Custom fonts
│   ├── sound/               # Audio files
│   └── ...                  # Images and icons
└── package.json
```

---

## Getting Started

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

### Environment variables

Put these in `.env`:

| Name | What it is for |
| --- | --- |
| `MONGODB_URI` | The database |
| `JWT_SECRET` | Signs the login cookie |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google sign-in |
| `RESEND_API_KEY` | Password reset emails, from [Resend](https://resend.com) |
| `EMAIL_FROM` | The sender, on a domain verified in Resend: `Sa3teen Gad <hello@example.com>` |
| `CLOUDINARY_URL` | The users' own drawings, from [Cloudinary](https://cloudinary.com): `cloudinary://<api_key>:<api_secret>@<cloud_name>` |

Without `CLOUDINARY_URL`, development keeps the drawings in the database.
Without the two email ones, development prints the reset email in the terminal instead of sending it.

### Develop without touching your real data

```bash
# Runs the app against a temporary local MongoDB that is deleted on exit
npm run dev:test

npm test            # unit tests
npm run lint
npm run typecheck
```

### Build for Production

```bash
# Create an optimized production build
npm run build

# Start the production server
npm start
```

---

## How to Use

1. **Write your tasks** in the box on the home page
2. **Pick one to focus on** with the target button, then press start
3. **Take the break** that is selected for you when the session ends
4. **Set your city** in settings for the right prayer times, and turn on the reminders you want

---

## Contact

**Abdelrahman Mostafa**  
Website: [abdelrahmanmostafa.com](https://abdelrahmanmostafa.com/)  
GitHub: [@AbdelrahmanMostafa0](https://github.com/AbdelrahmanMostafa0)  
Instagram: [@abdelrahman.jsx](https://www.instagram.com/abdelrahman.jsx)

---

<div align="center">
  <p>ساعتين شاي وكوباية جد وكله هيبقى تمام 🍵</p>
</div>

---

![The cat asking if you are still here](docs/images/footer.webp)
