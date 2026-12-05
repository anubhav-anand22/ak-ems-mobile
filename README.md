<p align="center">
  <img src="./assets/images/app-icon.svg" alt="AK EMS App Icon" width="96" height="96" />
</p>

<h1 align="center">AK EMS Mobile</h1>

<p align="center">
  An offline-first personal finance & expense management Android app built with <strong>React Native</strong>, <strong>Expo (SDK 57)</strong>, <strong>TypeScript</strong>, and <strong>SQLite (Drizzle ORM)</strong>.
</p>

---

## Features

### 1. Expense & Credit Tracking
- **Transaction Types:** Track `Simple Expense` and `Credit` transactions across `Send`, `Receive`, `Lend`, and `Borrow` flows.
- **Credit & Interest Management:** Supports `None`, `Simple`, and `Compound` interest calculations, partial or full credit repayments, visual progress bars, and optional direct SMS notifications.
- **Rich Context:** Attach itemized breakdowns, `#tags`, notes, receipt photos, and GPS coordinates (with one-tap Google Maps launch).
- **Home Feed:** Date-grouped transaction list (`Today`, `Yesterday`, formatted dates) with an overview strip (`Wallets`, `In`, `Out` including credit repayments), multi-select bulk actions, selected summary analytics, and advanced search (text, date range, tags, counterparties, amount range).

### 2. On-Device PDF Invoice Parsing & Share Target
- Share invoice PDFs directly from another app via the Android Share Sheet (or pick from **Add Expense**) to automatically extract line items, quantities, and totals into an itemized transaction.
- Dedicated brand parsers for **BigBasket**, **Blinkit**, **Zepto**, **Amazon**, **Flipkart**, and **Tata 1mg**, plus a generic fallback parser.

### 3. Multi-Wallet Accounting
- Manage multiple wallets (`Cash`, `Bank`, `UPI`, etc.) with optional **min/max balance guardrails**.
- **Atomic SQLite Allocations:** Split a single transaction across multiple wallets (with greedy split support) or run **Self Transfers** between wallets.
- **Balance Snapshots:** Every expanded transaction shows the exact `before → after` balance snapshot per linked wallet.
- **Privacy Toggle:** Hide specific wallets from the Home screen's total wallet balance while keeping them visible in the Wallets screen.

### 4. Money Split
- Split bills with contacts using **Equal** or **Custom** (`money`, `percentage`, `part`) distribution modes.
- Quick `"Add Me"` support, automatic validation that contributions sum to the total amount, and SMS share support.

### 5. Analytics & Stats
- Period selector (`Today`, `This Week`, `This Month`, `This Year`, `All Time`).
- **Net Cashflow KPI card** (`In`, `Out` including credit repayments, average transaction size).
- **Cashflow Trend** grouped bar chart, **By Type** donut chart (`Amount` / `Count` toggle), **Credit Status** (`To Receive` vs. `To Pay`), **Top Counterparties**, and **Top Tags**.

### 6. Goals, Geofenced Shopping Lists & Native Integrations
- **Goals:** Track savings targets (`Active` / `Achieved`) with quick increment/decrement actions.
- **Shopping Lists & Geofencing:** Manage itemized shopping lists with MapLibre location picking and background geofence notifications (`@rn-org/react-native-geofencing`).
- **Android Home Widgets:** Interactive transaction summary and shopping list widgets (`react-native-android-widget`).
- **Auto-Launch After Payment:** Optional background watcher (`app-exit-watcher`) that opens **Add Expense** when a selected payment/UPI app exits the foreground.
- **Backup & Export:** Export transactions to **XLSX**, **CSV**, or **JSON**, and import backups via JSON.
- **In-App Updates:** Supports GitHub Release checks with per-ABI `.hdiff` delta patches.

---

## Tech Stack

- **Framework:** Expo SDK 57 · React Native 0.86 · React 19 · Expo Router
- **Language:** TypeScript
- **Database:** `expo-sqlite` + Drizzle ORM (`drizzle-kit` migrations)
- **UI & Charts:** React Native Paper (Material 3) · FlashList · React Native Reanimated · `react-native-gifted-charts`
- **Maps & Geofencing:** `@maplibre/maplibre-react-native` · `@rn-org/react-native-geofencing` · `expo-location`
- **State & Storage:** Zustand · `@react-native-async-storage/async-storage`
- **Testing:** Node built-in test runner (`tsx`) · Maestro E2E flows

---

## Project Structure

```text
.
├── app.config.ts                # Expo config, permissions, plugins, adaptive icons
├── assets/                      # SVG & PNG icons, fonts, widget SVGs
├── scripts/                     # Expo config plugins, build & release helpers
├── src/
│   ├── app/                     # Expo Router screens ((tabs)/*, add-expense, wallet, split, etc.)
│   ├── components/              # Reusable UI, modals, wallet & user-transaction components
│   ├── constants/               # Theme & expense constants
│   ├── db/                      # Drizzle schema, migrations, and DAL modules
│   ├── hooks/                   # Custom React hooks
│   ├── lib/                     # Business logic, PDF brand parsers, import/export, delta updates
│   └── widget/                  # Android home screen widgets
├── tests/                       # Unit & DAL integration tests
├── .maestro/                    # Maestro E2E test suites
└── .github/workflows/           # CI/CD EAS local build & GitHub Release workflow
```

---

## Getting Started

### Prerequisites
- Node.js 24+
- `pnpm` (`12.x`)
- Android Studio / Android SDK (or Waydroid / physical Android device with USB debugging)

### Install & Run

```bash
# Install dependencies
pnpm install

# Start Metro bundler
pnpm start

# Build & run Android development client
pnpm android
```

---

## Testing & Verification

```bash
# Run unit & DAL test suite
pnpm test

# Run TypeScript typecheck
pnpm typecheck

# Run Expo ESLint
pnpm lint
```

End-to-end Maestro flows are located in `.maestro/` (e.g., `add-expense.yaml`, `update-expense.yaml`, `delete-expense.yaml`, `credit-expense-and-payment.yaml`, `search-and-filter.yaml`, `shopping-list.yaml`).

---

## Database Migrations

```bash
# Generate Drizzle SQLite migrations after editing src/db/schema.ts
pnpm db:generate

# Open Drizzle Studio
pnpm db:studio
```

---

## Building & Releasing

```bash
# Local development build + install on Waydroid
pnpm build:dev

# Local production build + install on Waydroid
pnpm build:prod

# Local EAS preview/release build
eas build --profile preview --platform android --local
```

Pushing to the `build` branch triggers [.github/workflows/build-and-release.yml](.github/workflows/build-and-release.yml), which builds per-ABI Android APKs (`arm64-v8a`, `x86_64`, `universal`), generates `.hdiff` binary delta patches against the previous release, and publishes a GitHub Release.
