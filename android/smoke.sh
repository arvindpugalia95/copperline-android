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
# "isn't responding" on a machine without a graphics chip: wait for our own app, close the others
clear(){ local f=$(adb shell dumpsys window | grep mCurrentFocus); echo "$f" | grep -q "Not Responding" || return 1; note "not responding: $f"; if echo "$f" | grep -q $A; then adb shell input tap 300 255; else adb shell am force-stop $L; fi; sleep 4; }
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
# Screens: heroes (Calder 200,287  Ashgar 200,490  Jadrik 200,700  Play 850,880), then his modes (200 at 340, 530, 710; Change hero 87,920)
hero(){ clear; hold 87 920 150; sleep 7; clear; hold 200 $1 150; sleep 9; [ -n "$2" ] && shot $2; hold 850 880 150; sleep 7; clear; }
for i in 1 2 3 4; do clear; hold 850 880 150; sleep 8; hold 200 340 150; sleep 12; log "start free" && break; done
sleep 20; shot 2-start
adb shell input swipe $((W*110/1000)) $((H*780/1000)) $((W*110/1000)) $((H*600/1000)) 9000; shot 3-run
hold 800 860 300; hold 912 800 9000; shot 4-swing
hold 912 800 12000; shot 5-swing
adb shell input keyevent BACK; sleep 12; shot 6-pause
keep(){ adb logcat -d | grep -E " Copperline:|FATAL|ANR in|Fatal signal|Process $A" | tail -60 >> shots/log.txt; }
# The super villains, then the flying hero, by way of the main menu
for i in 1 2 3; do clear; hold 200 790 150; sleep 8; hero 700 h1-jadrik; hold 240 710 150; sleep 12; log "start duel" && break; done
sleep 45; shot v1-villain; hold 926 422 6000; shot v2-villain; log "start duel" && note "villains started"
adb shell input keyevent BACK; sleep 12
for i in 1 2 3; do clear; hold 200 790 150; sleep 8; clear; hold 240 530 150; sleep 12; log "start story" && break; done
sleep 25; shot s1-story; log "start story" && note "story started"
adb shell input keyevent BACK; sleep 12
for i in 1 2 3; do clear; hold 200 790 150; sleep 8; hero 490 t0-menu; hold 240 340 150; sleep 12; log "start titan" && break; done
sleep 25; shot t1-ashgar
hold 804 876 9000; shot t2-hover
hold 926 422 9000; shot t3-beams
hold 915 820 12000; shot t4-boost
keep; log "start titan" || { echo 'Ashgar never started'; exit 1; }
# An Xbox controller made of software (Bluetooth layout: right stick on Z and RZ, triggers on gas and brake)
cat > /tmp/xbox.py <<'P'
import json,subprocess,sys,time
ax=lambda c,lo,hi:{"code":c,"info":{"value":0,"minimum":lo,"maximum":hi,"fuzz":0,"flat":0,"resolution":0}}
keys=[304,305,307,308,310,311,314,315,316,317,318]
sticks=[0,1,2,5]
p=subprocess.Popen(['adb','shell','uinput','-'],stdin=subprocess.PIPE,text=True)
def send(o): p.stdin.write(json.dumps(o)+'\n');p.stdin.flush()
send({"id":1,"command":"register","name":"Xbox Wireless Controller","vid":0x045e,"pid":0x0b13,"bus":"bluetooth","configuration":[{"type":100,"data":[1,3]},{"type":101,"data":keys},{"type":103,"data":sticks+[9,10,16,17]}],"abs_info":[ax(c,-32768,32767) for c in sticks]+[ax(9,0,1023),ax(10,0,1023),ax(16,-1,1),ax(17,-1,1)]})
time.sleep(1.5);open('shots/t5-connected.png','wb').write(subprocess.run(['adb','exec-out','screencap','-p'],capture_output=True,timeout=60).stdout);time.sleep(5)
def ev(*q): send({"id":1,"command":"inject","events":[x for t in q for x in t]+[0,0,0]})
def shot(n): open('shots/'+n+'.png','wb').write(subprocess.run(['adb','exec-out','screencap','-p'],capture_output=True,timeout=60).stdout)
ev((3,1,-9000));time.sleep(2);ev((3,1,0));time.sleep(2);shot('t5-pad')
ev((3,2,24000));time.sleep(6);ev((3,2,0));time.sleep(2);shot('t6-pad-turned')
ev((3,5,-20000));time.sleep(3);ev((3,5,0));time.sleep(1);ev((3,10,1023));time.sleep(4);shot('t7-pad-beams');ev((3,10,0))
# a controller of no known make: right stick on Z and RZ, triggers on RX and RY; and one whose right stick is a mouse
sx=[0,1,2,5,3,4]
send({"id":2,"command":"register","name":"Generic Gamepad","vid":0x1234,"pid":0x5678,"bus":"bluetooth","configuration":[{"type":100,"data":[1,3]},{"type":101,"data":keys},{"type":103,"data":sx+[16,17]}],"abs_info":[ax(c,0,255) for c in sx]+[ax(16,-1,1),ax(17,-1,1)]})
send({"id":3,"command":"register","name":"Generic Gamepad Mouse","vid":0x1234,"pid":0x5679,"bus":"bluetooth","configuration":[{"type":100,"data":[1,2]},{"type":101,"data":[272,273]},{"type":102,"data":[0,1]}]})
time.sleep(5)
def ev2(i,*q): send({"id":i,"command":"inject","events":[x for t in q for x in t]+[0,0,0]})
ev2(2,(3,0,128),(3,1,128),(3,2,150),(3,5,128));time.sleep(.5)
ev2(2,(3,2,240));time.sleep(4);ev2(2,(3,2,128));time.sleep(2);shot('t9-generic')
for _ in range(60): ev2(3,(2,0,25));time.sleep(.05)
time.sleep(3);shot('t10-mouse')
ev((1,304,1));time.sleep(3);ev((1,304,0));time.sleep(1);ev((1,315,1));time.sleep(1);ev((1,315,0));time.sleep(4);shot('t8-pad-start')
p.stdin.close();time.sleep(2);p.kill()
P
timeout 220 python3 /tmp/xbox.py 2>> shots/steps.txt; keep
log "pad look native" && note "right stick reached the game" || note "RIGHT STICK DID NOT REACH THE GAME"
adb shell pidof $A > shots/pid.txt
cat shots/log.txt shots/pid.txt
test -s shots/pid.txt || exit 1
grep -q "pad look native" shots/log.txt || { echo 'the controller did not work'; exit 1; }
grep -q "Generic Gamepad right=AXIS_Z/AXIS_RZ triggers=AXIS_RX/AXIS_RY" shots/log.txt || { echo "the unknown controller was not understood"; exit 1; }
grep -q "pad look mouse" shots/log.txt || { echo "the mouse stick did not turn the view"; exit 1; }
grep -q "pad connected" shots/log.txt || { echo 'the controller was not announced'; exit 1; }
grep -q "start free" shots/log.txt || { echo 'play never started'; exit 1; }
python3 /tmp/drawn.py shots/[0-9]-*.png
