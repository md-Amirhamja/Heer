# Installs Heer on the connected phone, runs the tests and takes pictures.
set -u; cd "$(dirname "$0")/.."; P=com.amir.heer; mkdir -p shots
adb install -r -g app/build/outputs/apk/debug/app-debug.apk && adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
timeout 60 adb logcat -c; (adb logcat > shots/live.txt 2>/dev/null &); adb shell settings put global hide_error_dialogs 1; timeout 600 adb shell am instrument -w -r $P.test/androidx.test.runner.AndroidJUnitRunner | tee shots/tests.txt
adb pull /sdcard/Android/data/$P/files/ shots/ >/dev/null 2>&1
# "Hey Heer" service: does it start, listen and stay?
adb shell appops set $P SYSTEM_ALERT_WINDOW allow; adb shell am start -n $P/.MainActivity >/dev/null; sleep 20; adb exec-out screencap -p > shots/start.png
adb shell "run-as $P sh -c 'ls databases'" ; 
adb shell dumpsys meminfo $P | grep -E 'TOTAL PSS|TOTAL:' | head -1 | tee shots/memory.txt; adb shell dumpsys gfxinfo $P | grep -E 'Janky frames:|90th' | head -2 | tee -a shots/memory.txt
# On the home screen the cat must stay.
adb shell input keyevent HOME; sleep 5; adb exec-out screencap -p > shots/home.png
# Called by name: she comes to the front by herself and says "Yes boss?"
adb shell settings put global hide_error_dialogs 1; adb shell input keyevent HOME; sleep 2; adb shell am start -n $P/.MainActivity --ez wake true >/dev/null; sleep 6; adb exec-out screencap -p > shots/called.png
# One click: she updates herself. Android may ask to confirm it.
version() { adb shell dumpsys package $P | sed -n 's/.*versionCode=\([0-9]*\).*/\1/p' | head -1; }
self() { adb push /tmp/heer-$1.apk /data/local/tmp/new.apk >/dev/null; adb shell "run-as $P sh -c 'cat > cache/new.apk' < /data/local/tmp/new.apk"; (timeout 100 adb shell am instrument -w -e update yes -e class com.amir.heer.SelfUpdate $P.test/androidx.test.runner.AndroidJUnitRunner >/dev/null 2>&1 &); asked=no
  for i in $(seq 30); do sleep 3; [ "$(version)" = $1 ] && break; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; b=$(adb shell cat /sdcard/u.xml 2>/dev/null | tr '>' '\n' | grep -E 'text="(Update|UPDATE|Install|INSTALL)"' | grep 'clickable="true"' | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p' | head -1)
    [ -n "$b" ] && { asked=yes; adb exec-out screencap -p > shots/update-asks.png; set -- $1 $b; adb shell input tap $((($2+$4)/2)) $((($3+$5)/2)); }; done; echo "update to $1: now $(version), asked: $asked" | tee -a shots/update.txt; }
adb shell appops set $P REQUEST_INSTALL_PACKAGES allow; self 9001; sleep 6; adb shell cmd statusbar expand-notifications; sleep 2; adb exec-out screencap -p > shots/updated.png; adb shell cmd statusbar collapse; adb shell appops set $P REQUEST_INSTALL_PACKAGES allow; self 9002
timeout 60 adb logcat -d > shots/log.txt; grep -E "HeerTest|FATAL EXCEPTION" -A12 shots/log.txt | head -80
grep -q "^OK (" shots/tests.txt && ! grep -q "FATAL EXCEPTION" shots/log.txt && grep -q "update to 9001: now 9001" shots/update.txt && grep -q "update to 9002: now 9002" shots/update.txt
