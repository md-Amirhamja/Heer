# Installs Heer on the connected phone, runs the tests and takes pictures.
set -u; cd "$(dirname "$0")/.."; P=com.amir.heer; mkdir -p shots
adb install -r -g app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
timeout 60 adb logcat -c; (adb logcat > shots/live.txt 2>/dev/null &); adb shell settings put global hide_error_dialogs 1; timeout 600 adb shell am instrument -w -r $P.test/androidx.test.runner.AndroidJUnitRunner | tee shots/tests.txt
adb pull /sdcard/Android/data/$P/files/ shots/ >/dev/null 2>&1
# "Hey Heer" service: does it start, listen and stay?
adb shell appops set $P SYSTEM_ALERT_WINDOW allow; adb shell am start -n $P/.MainActivity >/dev/null; sleep 20; adb exec-out screencap -p > shots/start.png
adb shell "run-as $P sh -c 'ls databases'" ; 
# On the home screen the cat must stay.
adb shell input keyevent HOME; sleep 5; adb exec-out screencap -p > shots/home.png
# Called by name: she comes to the front by herself and says "Yes boss?"
adb shell settings put global hide_error_dialogs 1; adb shell input keyevent HOME; sleep 2; adb shell am start -n $P/.MainActivity --ez wake true >/dev/null; sleep 6; adb exec-out screencap -p > shots/called.png
timeout 60 adb logcat -d > shots/log.txt; grep -E "HeerTest|FATAL EXCEPTION" -A12 shots/log.txt | head -80
grep -q "^OK (" shots/tests.txt && ! grep -q "FATAL EXCEPTION" shots/log.txt
