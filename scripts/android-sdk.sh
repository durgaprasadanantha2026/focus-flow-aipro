#!/usr/bin/env bash
# Installs the Android SDK packages the Capacitor Android project needs into
# .android-sdk (gitignored). Safe to re-run.
#
# sdkmanager.bat cannot be called reliably from Git Bash here (the SDK path
# contains spaces), so this runs its Java entry point directly.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="$ROOT/.android-sdk"
TOOLS="$SDK/cmdline-tools/latest"
mkdir -p "$SDK/licenses"

# Pre-accept the standard SDK licenses so sdkmanager never blocks on a prompt.
printf '\n8933bad161af4178b1185d1a37fbf41ea5269c55\n24333f8a63b6825ea9c5514f83c2829b004d1fee\nd56f5187479451eabf01fb78af6dfcb131a6481e\n' \
  > "$SDK/licenses/android-sdk-license"
printf '\n84831b9409646a918e30573bab4c9c91346d8abd\n' \
  > "$SDK/licenses/android-sdk-preview-license"

export ANDROID_HOME="$(cygpath -w "$SDK")"
export ANDROID_SDK_ROOT="$ANDROID_HOME"

PLATFORM="${ANDROID_PLATFORM:-platforms;android-37}"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-build-tools;37.0.0}"

echo "Installing: $PLATFORM $BUILD_TOOLS platform-tools"
java -Dcom.android.sdklib.toolsdir="$(cygpath -w "$TOOLS")" \
  -classpath "$(cygpath -w "$TOOLS/lib/sdkmanager-classpath.jar")" \
  com.android.sdklib.tool.sdkmanager.SdkManagerCli \
  --install "$PLATFORM" "$BUILD_TOOLS" "platform-tools"
echo "SDK install finished."
