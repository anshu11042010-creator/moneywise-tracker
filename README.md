# MoneyWise — Pocket Money & Savings Tracker

> **Built by:** Anshu Kumar  
> **Event:** upGrad School of Technology — Ignite AI Buildathon (IAIB) 2026  
> **Problem Statement:** Problem Statement 01 — Financial Literacy  
> **Live Demo:** _Add your deployed Vercel URL here (e.g. `https://moneywise.vercel.app`)_

MoneyWise is a privacy-first, browser-based personal finance and pocket money tracker built to help students and young earners build everyday financial literacy. It combines a verified financial calculation engine, interactive savings projections, milestone badges, visual analytics, and a built-in multilingual Local Financial Coach—running **100% in the browser** with no login, no backend server, and no external API keys.

---

## Project Overview

Many students and first-time earners struggle to track small daily expenses, separate pocket money from goal-bound savings, and see how small weekly adjustments impact their financial targets. MoneyWise solves this with:

- **Single Source of Truth Financial Engine:** All balances, monthly budgets, goal progress, daily savings requirements, streaks, alerts, and analytics are computed deterministically from your ledger.
- **Zero-Backend Privacy:** Every transaction, budget limit, savings goal, and Money Coach conversation stays inside your device's `localStorage` with automatic corruption backup and recovery.
- **Built-in Local Financial Coach:** Works completely offline in **English**, **Hindi (Devanagari)**, and **Hinglish**, grounded in your real ledger numbers.

---

## Key Features

### Core Features

1. **Dashboard & Financial Health Snapshot**
   - Displays Current Balance, Total Income, Total Expenses, Monthly Budget utilization, Savings Goal progress, No-Spend Streak, recent transactions, Smart Financial Alerts, and Savings Milestones & Badges.
2. **Income & Expense Ledger (`Transactions`)**
   - Quick `+ Add Entry` modal from anywhere in the app plus full search, Income/Expense filtering, category filtering, editing, and deletion across Pocket Money, Salary, Freelance, Gift, Food, Travel, Shopping, Entertainment, Education, Health, Bills, and Other.
3. **Savings Goals & Dedicated Allocation Pool (`Savings Goals`)**
   - Create multiple independent goals with target amounts and target dates, allocate or withdraw funds strictly from your **Available to Allocate** balance (preventing double-counting), and track exact daily savings requirements and overdue/completed states.
4. **Visual Analytics (`Analytics`)**
   - Interactive cashflow trend charts, expense category breakdowns, weekly vs. monthly period summaries, and month-over-month comparisons powered by Recharts.
5. **Local Financial Coach & Persistent Chat History (`Money Coach`)**
   - Answers questions about your balance, income, expenses, monthly spending, category breakdowns, budget status, goal progress, daily savings targets, saving tips, basic financial concepts (budgeting, compound interest, emergency funds, saving vs. investing), and MoneyWise features in **English**, **Hindi**, and **Hinglish**.
   - Includes a ChatGPT-style toggleable conversation history sidebar with **New Chat**, date grouping (`Today`, `Yesterday`, `Previous 7 Days`, `Older`), search, rename, individual delete, and clear history.
6. **Budgets, Formatting & Data Controls (`Settings`)**
   - Configurable Monthly Spending Budget (with automatic 80% caution warnings and overrun alerts), INR formatting modes (`₹1,00,000`, `₹100,000`, `INR 1,00,000`), Liquid Glass backdrop tones (`Warm Sand` / `Soft Ivory`), starter demo data management, and full data reset.

### Bonus Enhancements

- **Interactive What-If Savings Simulator:** Inside **Savings Goals**, adjust a weekly extra-savings slider (`₹0`–`₹500/week`) or quick presets to preview extra monthly savings and how many days earlier an active goal can be reached—without modifying saved data.
- **Dynamic Savings Milestones & Achievement Badges:** On the **Dashboard**, unlock **First Step**, **Halfway Hero**, **3-Day No-Spend Pro**, and **Goal Crusher** badges reactively based on verified transactions, goal allocations, and no-spend streaks.
- **Warm Liquid Glass Design & Smooth Transitions:** Multi-layered translucent glass surfaces with subtle reflections and smooth section transitions across desktop sidebar, bottom dock, and mobile navigation.

---

## Screenshots

> Capture screenshots of your running app and place them inside the `screenshots/` directory:

| Dashboard & Badges | Savings Goals & What-If Simulator | Money Coach & Chat History |
| :---: | :---: | :---: |
| ![MoneyWise Dashboard](./screenshots/dashboard.png) | ![MoneyWise Savings Goals](./screenshots/goals.png) | ![MoneyWise Money Coach](./screenshots/coach.png) |

---

## Tech Stack

### Application Runtime
- **Frontend Framework:** React 19, TypeScript
- **Build Tool & Dev Server:** Vite 8
- **Styling:** Tailwind CSS v4 (custom warm Liquid Glass design tokens)
- **Icons & Motion:** `lucide-react`, `motion` (`motion/react`)
- **Charts:** `recharts`
- **State & Persistence:** React Context API (`FinanceContext`) + Browser `localStorage`

### Development Tools
- **AI Development Assistance:** Google AI Studio and Gemini were used during development and design iteration.
- **Runtime Independence:** The production app executes 100% locally in the browser and does **not** require Gemini API keys, authentication, or a backend server at runtime.

---

## Getting Started (Local Setup)

### Prerequisites
- Node.js `>= 18`
- `npm`

### Install & Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Useful Scripts

```bash
npm run lint     # Run TypeScript type checking (tsc --noEmit)
npm run build    # Build production static bundle into dist/
npm run preview  # Preview the production static build on port 3000
```

---

## Deployment on Vercel

MoneyWise is configured as a pure **Vercel Static Frontend**:

1. Push the repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/).
3. Confirm the build settings:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. **Environment Variables:** None required.
5. Click **Deploy**.

---

## Data Privacy & Local-First Design

- **No Accounts or Logins:** Open the app and start tracking immediately.
- **100% Client-Side Storage:** Transactions, savings goals, budget limits, settings, and Money Coach chat history are stored strictly in your browser's `localStorage`.
- **Safe Recovery:** Malformed JSON payloads are backed up automatically so valid financial sections are preserved without silent data loss.
- **Offline Capable Coach:** All Money Coach calculations and responses run locally inside your browser without uploading personal financial records to external servers.

---

## Project Structure

```text
.
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── assets/
├── screenshots/
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── components/
    │   ├── AnalyticsView.tsx
    │   ├── AnimatedNumber.tsx
    │   ├── AppShell.tsx
    │   ├── ChatHistorySidebar.tsx
    │   ├── ChatHistoryToggle.tsx
    │   ├── CoachHistoryPanel.tsx
    │   ├── CoachMessageContent.tsx
    │   ├── CoachView.tsx
    │   ├── ConfirmModal.tsx
    │   ├── DashboardView.tsx
    │   ├── GlassCards.tsx
    │   ├── GlassIcon.tsx
    │   ├── GoalModal.tsx
    │   ├── GoalsView.tsx
    │   ├── LiquidGlassIcon.tsx
    │   ├── SavingsMilestonesCard.tsx
    │   ├── SettingsView.tsx
    │   ├── TransactionModal.tsx
    │   ├── TransactionsView.tsx
    │   └── WhatIfSimulatorCard.tsx
    ├── context/
    │   └── FinanceContext.tsx
    ├── hooks/
    │   ├── useAnimatedPresence.ts
    │   └── useMountProgress.ts
    ├── types/
    │   └── finance.ts
    └── utils/
        ├── aiCoachClient.ts
        ├── aiCoachContext.ts
        ├── aiCoachLocalFallback.ts
        ├── aiCoachQuery.ts
        ├── categoryIcons.tsx
        ├── coachHistoryStorage.ts
        ├── currency.ts
        ├── date.ts
        ├── demoData.ts
        ├── financeActions.ts
        ├── financeEngine.ts
        ├── milestonesAndSimulator.ts
        └── persistence.ts
```

---

## Hackathon & Submission Details

- **Project:** MoneyWise — Pocket Money & Savings Tracker
- **Developer:** Anshu Kumar
- **Hackathon:** upGrad School of Technology — Ignite AI Buildathon (IAIB) 2026
- **Track / Problem Statement:** Problem Statement 01: Financial Literacy

---

## License

No `LICENSE` file is currently included in this repository (undeclared / all rights reserved by the author unless an open-source license file is added).
