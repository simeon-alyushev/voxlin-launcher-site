#!/bin/sh
# Builds and tests the shared core with plain javac (JDK 17+; no Gradle, no Android SDK needed).
set -e; cd "$(dirname "$0")"; out=$(mktemp -d)
javac -d "$out" src/voxlin/mobile/*.java ../engine/overlay/net/kdt/pojavlaunch/prefs/VoxlinPresets.java test/*.java
java -ea -cp "$out" LaunchPlanTest
java -ea -cp "$out" DownloadPlanTest
java -ea -cp "$out" UpdateCheckTest
java -ea -cp "$out" TouchControlsTest
java -ea -cp "$out" VoxlinPresetsTest
java -ea -cp "$out" CrashBlameTest
java -ea -cp "$out" SkinApiTest
python3 ../engine/test_controls.py
