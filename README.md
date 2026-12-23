# NemoAI Impact — React Native (Expo) + Node.js + SQLite Mobile App

Built for the **Nemo AI Hackathon (Humanity Founders)** — *"building real change through technology"*.

## Project Structure
- `server/` — Node.js + Express REST API with built-in SQLite (`node:sqlite`) persistence and AI Action Plan generator (`OPENAI_API_KEY` optional, smart civic fallback included).
- `mobile/` — React Native (Expo SDK 58) Android/iOS/Web mobile app with Feed, Report + AI Planner, NemoAI Copilot chat, and interactive step verification.
- `.github/workflows/android-apk.yml` — Automated GitHub Actions workflow to compile an installable Android `.apk` in the cloud without requiring local Android Studio.

## Quick Local Run
1. **Start Backend API:**
   ```bash
   cd server
   npm install
   npm start
   ```
   Runs on `http://127.0.0.1:5055`.

2. **Run Backend Tests:**
   ```bash
   cd server
   npm test
   ```

3. **Run Mobile App (Web Preview or Expo Go on Phone):**
   ```bash
   cd mobile
   npm install
   npx expo start --web --port 8081
   ```
   Or scan the QR code in **Expo Go** on Android/iOS.

## Generating the `.apk` File (No Android Studio Needed)
- **Option A (Free GitHub Actions Cloud APK):** Push this folder to GitHub (`main` branch) and download `nemo-ai-impact-apk` (`app-debug.apk`) from the **Actions** tab.
- **Option B (Expo EAS Cloud Build):** Inside `mobile/`, run `npx eas build -p android --profile preview`.
