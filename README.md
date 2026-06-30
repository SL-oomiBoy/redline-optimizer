# 🚗 FiveM Vehicle Converter & Optimizer

An automated tool to convert and optimize Grand Theft Auto V/FiveM vehicle resource files, resolving high texture memory warnings by downscaling oversized texture dictionaries (`.ytd` files) to fit under the 16MB threshold.

This project consists of a modern **React + Vite** frontend and a **Fastify (Node.js)** backend service that acts as a wrapper around GTA V archive and texture CLI tools.

---

## ✨ Features

- **Automated RPF Conversion:** Unpacks `.rpf` archives and formats them into FiveM-ready resource folders (`stream/` folder, `fxmanifest.lua`).
- **Texture Budget Optimization:** Automatically detects, extracts, downscales, and repacks `.ytd` texture dictionaries exceeding FiveM's 16MB warning threshold.
- **Resolution Control:** Scale oversized texture sheets down to a max of **1024px** (recommended) or **512px** (aggressive) while preserving aspect ratio.
- **Spawn Code Override:** Customize the vehicle spawn name or automatically extract it from the `.yft` files.
- **Real-Time Job Tracking:** Track extraction, optimization, and packaging progress in real time with comprehensive optimization stats (e.g. original size, optimized size, downscaled textures).
- **Responsive Dashboard:** Modern dark mode interface styled with glassmorphism and smooth micro-animations.

---

## 🛠️ Tech Stack & Architecture

- **Frontend:** React (TypeScript), Vite, Tailwind CSS, Lucide icons.
- **Backend:** Node.js, Fastify, `fs-extra` for workspace management, Jimp for image manipulation.
- **Native Helper Utilities (under `bin/`):**
  - `ytdtool`: Extracts and repacks `.ytd` archives from/to PNG files.
  - `rpf-cli`: Handles extraction of GTA V `.rpf` archives.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18.x or higher)
- **Windows OS** (required to run the native CLI binaries in the `/bin` directory)

### Installation & Setup

1. **Clone the Repository:**
   ```bash
   git clone git remote add origin https://github.com/SL-oomiBoy/redline-optimizer.git
   cd redline-optimizer
   ```

2. **Add GTA V Decryption Keys (Required):**
   For copyright and legal reasons, the GTA V decryption tables and AES keys are excluded from this repository via `.gitignore`. You must obtain and place the following files under the `bin/keys/` directory before running the tool:
   - `gtav_aes_key.dat`
   - `gtav_ng_key.dat`
   - `gtav_ng_decrypt_tables.dat`

3. **Install Dependencies:**
   Run the setup script from the root directory to install dependencies for the root, backend, and frontend directories concurrently:
   ```bash
   npm run setup
   ```

---

## 💻 Running the Application

### Development Mode

Start both the backend service and the frontend development server concurrently:
```bash
npm run dev
```

- **Frontend:** Access at [http://localhost:5173](http://localhost:5173)
- **Backend API:** Runs on [http://localhost:3000](http://localhost:3000)

### Production Build

To build both the frontend and backend for production deployment:
```bash
npm run build
```
The compiled backend will be generated inside `backend/dist/`, and the frontend static assets inside `frontend/dist/`.

---

## 📁 Repository Structure

```text
├── backend/
│   ├── src/             # Fastify API, job queue, and services
│   ├── dist/            # Compiled backend JS (gitignored)
│   ├── temp/            # Temp files used during downscaling (gitignored)
│   ├── uploads/         # User uploaded .rpf files (gitignored)
│   ├── output/          # Output optimized resources (gitignored)
│   └── jobs.json        # Local database for job tracking (gitignored)
├── bin/
│   ├── keys/            # GTA V decryption key binaries (gitignored)
│   ├── rpf-cli/         # RPF archive unpacker utility
│   └── ytdtool/         # Texture dictionary (.ytd) unpack/repacker utility
├── frontend/
│   ├── src/             # React dashboard & components
│   └── dist/            # Compiled frontend production assets (gitignored)
├── package.json         # Workspace setup scripts
└── README.md            # Project documentation
```

---

## 🔒 Security & Git Notice

The workspace contains a preconfigured [**.gitignore**](file:///d:/fivem%20scripts/something_new/.gitignore) file at the root. Please make sure not to bypass it to prevent accidentally uploading:
- GTA V binary decryption keys (`bin/keys/`).
- Local absolute paths or vehicle files uploaded by users (`backend/uploads/` & `backend/jobs.json`).
- Heavy build bundles or `node_modules/` folders.

---

**Project by Omiya with ❤️ **
