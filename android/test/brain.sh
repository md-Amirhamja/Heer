# The real offline brain on a virtual phone with 8 GB.
set -u; cd "$(dirname "$0")/.."; P=com.amir.heer; mkdir -p shots
adb install -r -g app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell pm disable-user --user 0 com.google.android.gms # a new virtual phone updates and restarts it in the middle of the test
sleep 30; adb shell am start -n $P/.MainActivity; sleep 15; adb shell ls -d /sdcard/Android/data/$P/files/brain; adb push /tmp/brain.litertlm /sdcard/Android/data/$P/files/brain/gemma-4-E2B-it.litertlm | tail -1; adb shell am force-stop $P
L=$(adb shell pidof com.google.android.apps.nexuslauncher); U=$(adb shell pidof com.android.systemui); (adb logcat > shots/live.txt 2>/dev/null &); timeout 900 adb shell am instrument -w -e brain yes -e class $P.BrainTest $P.test/androidx.test.runner.AndroidJUnitRunner | tee shots/tests.txt; echo "launcher $L -> $(adb shell pidof com.google.android.apps.nexuslauncher), screen $U -> $(adb shell pidof com.android.systemui)" | tee -a shots/tests.txt; grep "BrainTest *:" shots/live.txt | cut -c1-200
grep -q "^OK (" shots/tests.txt
