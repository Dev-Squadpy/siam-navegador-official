#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/35.0.0:$PATH"
sudo chmod 666 /dev/kvm
api="${SIAM_EMULATOR_API:-35}"
case "$api" in 35|37.2) ;; *) exit 2 ;; esac
sdkmanager "emulator" "platforms;android-35" "build-tools;35.0.0" "system-images;android-${api};google_apis;x86_64" >/dev/null
export ANDROID_USER_HOME="$RUNNER_TEMP/siam-user"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -f -n siam -k "system-images;android-${api};google_apis;x86_64"
if [[ ! -f "$ANDROID_AVD_HOME/siam.ini" ]]; then
  ini=$(find "$HOME" "$RUNNER_TEMP" -name siam.ini -print -quit)
  test -n "$ini"
  export ANDROID_AVD_HOME=$(dirname "$ini")
fi
avdmanager list avd
emulator -list-avds
adb start-server
"$ANDROID_HOME/emulator/emulator" -avd siam -no-window -no-audio -no-snapshot -no-boot-anim -memory 2048 -cores 2 -gpu off -no-metrics >"$RUNNER_TEMP/emulator.log" 2>&1 &
pid=$!
sleep 10
if ! kill -0 "$pid"; then cat "$RUNNER_TEMP/emulator.log"; exit 1; fi
trap 'adb emu kill || true' EXIT
cd tests/android-island
cp ../../release/Siam-*-android.apk original-ci.apk
apksigner verify original-ci.apk
jar="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir classes
javac -source 8 -target 8 -classpath "$jar" -d classes IslandTest.java
d8 --min-api 29 --lib "$jar" classes/*/*.class
aapt2 link -A assets -I "$jar" --manifest AndroidManifest.xml -o test.apk
zip -q test.apk classes.dex
# Android requires matching certificates for instrumentation. Use an ephemeral pair only on this VM.
apksigner sign --ks "$RUNNER_TEMP/ci.jks" --ks-pass pass:android --out test-ci.apk test.apk
timeout 180 bash -c 'until adb shell getprop sys.boot_completed 2>/dev/null | grep -q 1; do sleep 3; done' || { tail -90 "$RUNNER_TEMP/emulator.log"; exit 1; }
adb shell dumpsys webviewupdate | head -15
adb shell wm size 720x1440
adb shell wm density 320
adb shell input keyevent 82
sleep 12
python3 fixture.py &
adb reverse tcp:11434 tcp:11434
adb install original-ci.apk
adb install test-ci.apk
adb shell appops set org.devsquadpy.siam.beta SYSTEM_ALERT_WINDOW allow
timeout 450 adb shell am instrument -w test.siam/check.IslandTest | tee result || { tail -60 "$RUNNER_TEMP/emulator.log"; exit 1; }
mkdir -p shots
adb pull /sdcard/Android/data/org.devsquadpy.siam.beta/files/. shots/
adb logcat -d -s SIAMQA:I > shots/checks.txt
if [[ "$api" == "37.2" ]]; then grep -q "contentScripts=PASS" result; fi
grep -q 'PASS 77' result || { adb logcat -d -s AndroidRuntime chromium | tail -70; exit 1; }
