#!/usr/bin/env bash
# Installs the APK on a virtual phone, plays for a while, takes pictures and fails if the picture is blank or the app has died.
set -x
mkdir -p shots
A=com.arvind.copperline
adb install -r out/Copperline.apk || exit 1
adb logcat -c
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am start -W -n $A/.MainActivity
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
for i in $(seq 60); do adb logcat -d -s Copperline | grep -q "LOG ready\|INFO ready" && break; sleep 5; done
sleep 30; shot 1-menu
S=$(python3 -c "import struct;d=open('shots/1-menu.png','rb').read(24);print(*struct.unpack('>II',d[16:24]))"); set -- $S; W=$1; H=$2
tap(){ adb shell input tap $((W*$1/1000)) $((H*$2/1000)); }
hold(){ adb shell input swipe $((W*$1/1000)) $((H*$2/1000)) $((W*$1/1000)) $((H*$2/1000-4)) $3; }
tap 200 330; sleep 25; shot 2-start
adb shell input swipe $((W*110/1000)) $((H*780/1000)) $((W*110/1000)) $((H*600/1000)) 6000; shot 3-run
tap 800 860; hold 912 800 6000; shot 4-swing
hold 912 800 6000; shot 5-swing
adb shell input keyevent BACK; sleep 8; shot 6-pause
adb shell pidof $A > shots/pid.txt
adb logcat -d | grep -E " Copperline:|AndroidRuntime|FATAL|GL_|context lost" | tail -60 > shots/log.txt
cat shots/log.txt shots/pid.txt
test -s shots/pid.txt || exit 1
python3 - <<'P'
import glob,sys
from PIL import Image,ImageStat
bad=0
for f in sorted(glob.glob('shots/*.png')):
    m=Image.open(f).convert('L');w,h=m.size
    v=ImageStat.Stat(m.crop((int(w*.5),int(h*.2),int(w*.75),int(h*.5)))).stddev[0]
    print(f,'detail',round(v,1));bad|=v<3
sys.exit(int(bad))
P
