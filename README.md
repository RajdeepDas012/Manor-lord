# Manor Lord

A web-based simulation and strategy game built with TypeScript, Vite, and Firebase.

---

## Overview

**Manor Lord** is an interactive simulation game where players manage resources, expand territories, and make strategic decisions in real time. Designed for smooth browser performance, the application combines a fast TypeScript frontend with cloud persistence via Firebase and Firestore.

---

## Key Features

* **Real-Time Simulation Engine:** Dynamic resource management, progression loops, and state updates powered by TypeScript.
* **Cloud Save & Synchronization:** Persistent player progress and game state backed by Cloud Firestore.
* **Security-First Architecture:** Enforced database access controls via custom Firestore security rules and documented security specifications.
* **Fast Modern Tooling:** Built and bundled with Vite and Bun for rapid development and low-latency production builds.
* **Custom Backend Support:** Integrated TypeScript server layer (`server.ts`) for handling custom game logic and API endpoints.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | TypeScript, HTML5, CSS3, Vite |
| **Backend / Server** | Node.js / Bun, TypeScript (`server.ts`) |
| **Database & Auth** | Firebase, Cloud Firestore |
| **Package Manager** | Bun (`bun.lock`) |
| **Code Quality** | ESLint (`eslint.config.mjs`) |
| **Deployment** | Vercel |

---

## Project Architecture

```text
Manor-lord/
├── public/                      # Static assets (sprites, audio, icons)
├── src/                         # Core game logic, UI components, and simulation state
├── firebase-applet-config.json  # Firebase client configuration
├── firebase-blueprint.json      # Data schema and Firestore structure blueprint
├── firestore.rules              # Database security and access validation rules
├── security_spec.md             # Application security architecture documentation
├── server.ts                    # Backend server entry point
├── index.html                   # Main HTML entry template
├── vite.config.ts               # Vite bundler configuration
├── tsconfig.json                # TypeScript compiler options
└── package.json                 # Dependencies and scripts
```

---

## Getting Started

### Prerequisites

* **Bun** (v1.0 or higher) or **Node.js** (v18 or higher)
* A **Firebase** project with Firestore enabled

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/RajdeepDas012/Manor-lord.git
   cd Manor-lord
   ```

2. **Install dependencies:**
   ```bash
   bun install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Firebase and server credentials:
   ```bash
   cp .env.example .env
   ```

4. **Run the development server:**
   ```bash
   bun run dev
   ```

---

## Gameplay & Controls

> *Note: Update this section with your exact in-game mechanics.*

* **Resource Gathering:** Manage wood, stone, food, and gold to sustain your settlement.
* **Building & Expansion:** Construct production buildings, housing, and defensive structures.
* **Controls:** Use mouse click/drag to pan and select tiles, and keyboard shortcuts for quick building menus.

---

## Security & Database Rules

This repository includes dedicated security configurations (`firestore.rules` and `security_spec.md`) to validate player writes, prevent unauthorized state manipulation, and protect user data. Before deploying to production, ensure your Firebase rules are deployed via the Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

---

## Deployment

The live application is hosted on **Vercel** (`manor-lord.vercel.app`). Every push to the `main` branch automatically triggers a production build and deployment.

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome.

1. Fork the repository.
2. Create a new feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m "Add your feature"`).
4. Push to the branch (`git push origin feature/your-feature`).
5. Open a Pull Request.

---

## License

This project is open source. Add your preferred license (e.g., MIT) in a `LICENSE` file in the root directory.
