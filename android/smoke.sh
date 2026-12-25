#!/usr/bin/env bash
# Installs the APK on a virtual phone, plays for a while, takes pictures and fails if play does not start, the picture is blank or the app has died.
set -x
ADB=$(which adb); adb(){ timeout 90 $ADB "$@"; }
mkdir -p shots
A=com.arvind.copperline; L=com.google.android.apps.nexuslauncher
adb shell settings put secure immersive_mode_confirmations confirmed
# the virtual phone draws without a graphics chip: use few pixels
adb shell wm size 412x915; adb shell wm density 160
sleep 25
adb install -r out/Copperline.apk || exit 1
adb logcat -G 8M; adb logcat -c
note(){ echo "$(date +%T) $*" >> shots/steps.txt; }
up(){ adb shell pidof $A > /dev/null; }
open_(){ adb shell am start -W -n $A/.MainActivity 2>&1 | tr '\n' ' ' >> shots/steps.txt; note opened; }
open_
clear(){ adb shell dumpsys window | grep mCurrentFocus | grep -q "Not Responding" && { adb shell am force-stop $L; sleep 3; }; }
front(){ adb shell dumpsys window | grep mCurrentFocus | grep -q $A && return; note "not in front: $(adb shell dumpsys window | grep -m1 mCurrentFocus) pid=$(adb shell pidof $A)"; adb logcat -d | grep -iE "copperline|lowmemory|am_kill|died|crash" | tail -40 >> shots/steps.txt; open_; }
wait_ready(){ for i in $(seq 48); do log "LOG ready\|INFO ready" && break; clear; [ $((i%4)) = 0 ] && front; sleep 5; done; note "ready after $i rounds"; adb shell dumpsys meminfo $A | grep -E "TOTAL PSS|TOTAL RSS" >> shots/steps.txt; }
shot(){ clear; adb exec-out screencap -p > "shots/$1.png"; adb shell dumpsys window | grep -m1 mCurrentFocus; }
log(){ adb logcat -d -s Copperline | grep -q "$1"; }
cat > /tmp/drawn.py <<'P'
import sys
from PIL import Image,ImageStat
bad=0
for f in sys.argv[1:]:
    m=Image.open(f).convert('L');w,h=m.size
    box=(.5,.55,.95,.9) if 'menu' in f else (.5,.2,.75,.5)
    v=ImageStat.Stat(m.crop((int(w*box[0]),int(h*box[1]),int(w*box[2]),int(h*box[3])))).stddev[0]
    print(f,m.size,'detail',round(v,1));bad|=v<3
sys.exit(int(bad))
P
wait_ready
for i in $(seq 20); do sleep 8; shot 1-menu; python3 /tmp/drawn.py shots/1-menu.png && break; done; note "menu drawn after $i tries"; adb logcat -d -s Copperline | grep -i 'depth step\|error\|GL' | head >> shots/steps.txt; python3 /tmp/drawn.py shots/1-menu.png || { keep_=1; adb logcat -d | grep -i 'copperline\|chromium\|GL' | tail -80 >> shots/steps.txt; echo 'menu stays black'; exit 1; }
W=915; H=412
hold(){ adb shell input swipe $((W*$1/1000)) $((H*$2/1000)) $((W*$1/1000)) $((H*$2/1000-2)) $3; }
for i in 1 2 3 4; do hold 200 330 150; sleep 12; log "start free" && break; done
sleep 20; shot 2-start
adb shell input swipe $((W*110/1000)) $((H*780/1000)) $((W*110/1000)) $((H*600/1000)) 9000; shot 3-run
hold 800 860 300; hold 912 800 9000; shot 4-swing
hold 912 800 12000; shot 5-swing
adb shell input keyevent BACK; sleep 12; shot 6-pause
keep(){ adb logcat -d | grep -E " Copperline:|FATAL|ANR in|Fatal signal|Process $A" | tail -60 >> shots/log.txt; }
# Then the flying hero, by way of the main menu
for i in 1 2 3; do hold 200 790 150; sleep 8; shot t0-menu; hold 240 767 150; sleep 12; log "start titan" && break; done
sleep 25; shot t1-ashgar
hold 804 876 9000; shot t2-hover
hold 926 422 9000; shot t3-beams
hold 915 820 12000; shot t4-boost
keep; log "start titan" || { echo 'Ashgar never started'; exit 1; }
adb shell pidof $A > shots/pid.txt
cat shots/log.txt shots/pid.txt
test -s shots/pid.txt || exit 1
grep -q "start free" shots/log.txt || { echo 'play never started'; exit 1; }
python3 /tmp/drawn.py shots/[0-9]-*.png
