#!/bin/bash
# Makes the phone app for everybody. When phone/ is pushed to main, every phone with Heer 1.2.0 or newer gets a notification within a day.
# First raise versionCode and versionName in app/build.gradle.kts. Then:
#   HEER_SIGNING=/path/to/signing.properties bash android/release.sh "What is new, in English" "নতুন কী, বাংলায়"
set -euo pipefail; cd "$(dirname "$0")"; : "${HEER_SIGNING:?Give the place of signing.properties}"; EN=${1:?English text}; BN=${2:?Bangla text}
bash bundle.sh 2>/dev/null; gradle assembleRelease -Pabis=arm64-v8a,armeabi-v7a --console=plain -q; V=$(sed -n 's/.*versionName = "\(.*\)"/\1/p' app/build.gradle.kts); C=$(sed -n 's/.*versionCode = \([0-9]*\)$/\1/p' app/build.gradle.kts); F=Heer-$V-android.apk
mkdir -p ../phone; rm -f ../phone/*.apk; cp app/build/outputs/apk/release/app-release.apk "../phone/$F"
V=$V C=$C F=$F EN=$EN BN=$BN node -e 'const fs=require("fs"),e=process.env,f="../phone/"+e.F;fs.writeFileSync("../phone/latest.json",JSON.stringify({version:e.V,code:+e.C,url:"https://github.com/md-Amirhamja/Heer/raw/main/phone/"+e.F,sha256:require("crypto").createHash("sha256").update(fs.readFileSync(f)).digest("hex"),en:e.EN,bn:e.BN},null,1)+"\n")'
sed -i.bak "s#Heer-[0-9.]*-android.apk#$F#g" ../README.md && rm -f ../README.md.bak; cat ../phone/latest.json
