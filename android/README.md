# Sandesh - Android Studio Guide

This directory contains the native Android project for **Sandesh**, powered by **Kotlin 2.0.21**, **Android Gradle Plugin 8.13.0**, **Jetpack Compose**, and **Capacitor 8**.

---

## 🚀 Quick Start in Android Studio

### Method 1: Using Capacitor CLI (Fastest)
From the project root:
```bash
npx cap open android
```
This automatically launches Android Studio and opens the `android/` project directory.

### Method 2: Manual Open in Android Studio
1. Open **Android Studio** (Hedgehog, Iguana, Jellyfish, Koala, Ladybug, or newer).
2. Click **Open** (or `File > Open`).
3. Select the `android/` directory inside this repository.
4. Android Studio will automatically recognize Gradle and initiate project sync.

---

## 🛠️ Requirements & Environment Setup

- **Android Studio**: Android Studio Koala / Ladybug or newer recommended
- **JDK**: Java 17 (Eclipse Temurin, OpenJDK 17, or Android Studio embedded JDK 17)
- **Android SDK**:
  - `compileSdk`: **36** (or 34+)
  - `minSdk`: **24** (Android 7.0 Nougat and newer)
  - `targetSdk`: **36**
- **Gradle**: Gradle 8.13 / Gradle Wrapper (`./gradlew`)
- **Kotlin**: 2.0.21

---

## 📱 Running the App

### 1. On a Physical Android Phone
1. Enable **Developer Options** on your phone:
   - Go to `Settings > About phone` and tap `Build number` 7 times.
2. In `Developer Options`, turn on **USB Debugging**.
3. Connect your phone via USB cable and authorize your computer.
4. In Android Studio's top toolbar, select your device from the device dropdown.
5. Click the green **Run 'app'** button ▶ (or press `Shift + F10`).

### 2. On an Android Emulator (AVD)
1. In Android Studio, open the **Device Manager** (`Tools > Device Manager`).
2. Create or start an AVD (e.g., Pixel 8 with API 34 or 35).
3. Select the emulator and click **Run ▶**.

---

## 📦 Building an APK

### Via Android Studio UI:
1. In the top menu bar, click **Build**.
2. Select **Build Bundle(s) / APK(s)** > **Build APK(s)**.
3. Once completed, a notification bubble will appear: click **locate** to view the `.apk` file.

### Via Command Line / Terminal:
```bash
cd android
./gradlew assembleDebug
```
The compiled debug APK will be generated at:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

To build a release APK:
```bash
./gradlew assembleRelease
```

---

## 🔄 Syncing Web / React Changes to Android

Whenever you modify React components, styles, or features in `src/`, compile and sync them to Android:

```bash
npm run build && npx cap sync android
```
This re-bundles the production frontend into `android/app/src/main/assets/public/` so Android Studio builds with the latest web code.

---

## 🏗️ Kotlin Codebase Structure

- `android/app/src/main/java/com/sandesh/app/MainActivity.kt`:
  Main Android activity extending `BridgeActivity`. Sets edge-to-edge transparent system bars and registers custom plugins.

- `android/app/src/main/java/com/sandesh/app/plugins/StatusReactionPlugin.kt`:
  Custom native Kotlin plugin handling WhatsApp-like emoji reactions, vibration haptics, and notification channels.

- `android/app/src/main/java/com/sandesh/app/plugins/SandeshNativePlugin.kt`:
  Native audio tone generator (`ToneGenerator`) for sent messages and system toasts.

- `android/app/src/main/java/com/sandesh/app/ui/status/StatusViewerScreen.kt` & `StatusReactionPicker.kt`:
  Jetpack Compose native UI components for status stories viewer.

- `android/app/src/main/AndroidManifest.xml`:
  Permissions configured for camera, microphone (voice/video calls), audio settings, internet, network state, and notifications.
