#!/usr/bin/env bash
# Installs the APK on a virtual phone, plays for a while, takes pictures and fails if the picture is blank or the app has died.
set -x
mkdir -p shots
A=com.arvind.copperline
adb shell settings put global hide_error_dialogs 1
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell wm size 412x915; adb shell wm density 160
sleep 20
adb install -r out/Copperline.apk || exit 1
adb logcat -c
adb shell am start -W -n $A/.MainActivity
shot(){ adb exec-out screencap -p > "shots/$1.png"; }
for i in $(seq 60); do adb logcat -d -s Copperline | grep -q "LOG ready\|INFO ready" && break; sleep 5; done
sleep 45; shot 1-menu
S=$(python3 -c "import struct;d=open('shots/1-menu.png','rb').read(24);print(*struct.unpack('>II',d[16:24]))"); set -- $S; W=$1; H=$2
tap(){ adb shell input tap $((W*$1/1000)) $((H*$2/1000)); }
hold(){ adb shell input swipe $((W*$1/1000)) $((H*$2/1000)) $((W*$1/1000)) $((H*$2/1000-4)) $3; }
tap 200 330; sleep 15; shot 2-start
adb shell input swipe $((W*110/1000)) $((H*780/1000)) $((W*110/1000)) $((H*600/1000)) 9000; shot 3-run
tap 800 860; hold 912 800 9000; shot 4-swing
hold 912 800 9000; shot 5-swing
adb shell input keyevent BACK; sleep 8; shot 6-pause
adb shell pidof $A > shots/pid.txt
adb logcat -d | grep -E " Copperline:|AndroidRuntime|FATAL|context lost" | tail -60 > shots/log.txt
cat shots/log.txt shots/pid.txt
test -s shots/pid.txt || exit 1
python3 - <<'P'
import glob,sys
from PIL import Image,ImageStat,ImageChops
bad=0;im={}
for f in sorted(glob.glob('shots/*.png')):
    m=im[f[6]]=Image.open(f).convert('L');w,h=m.size
    v=ImageStat.Stat(m.crop((int(w*.5),int(h*.2),int(w*.75),int(h*.5)))).stddev[0]
    print(f,m.size,'detail',round(v,1));bad|=v<3
d=ImageStat.Stat(ImageChops.difference(im['1'],im['2'])).mean[0];print('menu to play change',round(d,1));bad|=d<4
sys.exit(int(bad))
P
