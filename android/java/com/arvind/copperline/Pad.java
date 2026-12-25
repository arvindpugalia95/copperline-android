package com.arvind.copperline;

import android.content.Context;
import android.hardware.input.InputManager;
import android.os.Build;
import android.os.CombinedVibration;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.JavascriptInterface;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/** Reads the controller straight from Android, so that the page need not trust the browser's guess of its layout. The page calls read() once a frame. */
final class Pad implements InputManager.InputDeviceListener {
  private final InputManager manager;
  private volatile int rumbleDevice = -1;
  private volatile String axes = "";                      // empty: no controller has been used yet
  private volatile int held;
  private final AtomicInteger tapped = new AtomicInteger(); // presses since the last read: a very quick press is never lost

  Pad(Context c) { manager = (InputManager) c.getSystemService(Context.INPUT_SERVICE); manager.registerInputDeviceListener(this, null); look(); }
  void close() { manager.unregisterInputDeviceListener(this); }

  private static boolean isPad(InputDevice d) {
    if (d == null) return false;
    int s = d.getSources();
    return (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
  }
  private static boolean has(InputDevice d, int axis) { return d != null && d.getMotionRange(axis, InputDevice.SOURCE_JOYSTICK) != null; }
  private static boolean outside(InputDevice d) { return Build.VERSION.SDK_INT < 29 || d.isExternal(); }

  // ---- what is connected: "serial|kind|name", kind pad, other (it looks like a controller but does not act as one) or none
  private volatile String status = "0|none|";
  private int serial;
  private void look() {
    String kind = "none", name = "";
    for (int id : manager.getInputDeviceIds()) {
      InputDevice d = manager.getInputDevice(id);
      if (d == null || d.isVirtual() || !outside(d)) continue;
      String n = d.getName() == null ? "" : d.getName().replace('|', ' ');
      if (isPad(d)) { kind = "pad"; name = n; break; }
      if (n.toLowerCase(Locale.ROOT).matches(".*(xbox|x-box|game ?pad|gamepad|controller|joystick|joypad|gamesir|shanwan|ipega|evofox|cosmic|8bitdo|flydigi|mocute|dualshock|dualsense).*")) { kind = "other"; name = n; }
    }
    String now = kind + "|" + name;
    if (status.endsWith("|" + now) && status.length() == String.valueOf(serial).length() + 1 + now.length()) return;
    status = ++serial + "|" + now;
    Log.i("Copperline", "controller " + status);
  }
  @JavascriptInterface public String status() { return status + "|" + touchNote; }

  // ---- everything as it comes, for the set-up screen and for pads with a layout of their own
  private final TreeSet<Integer> rawKeys = new TreeSet<>(), rawTaps = new TreeSet<>();
  private final TreeMap<Integer, Float> rawAxes = new TreeMap<>();
  private final TreeMap<Integer, float[]> rawTouch = new TreeMap<>();
  private volatile boolean capture, captureKeys;
  private volatile int touchNote; // 1: a controller acts as a touch screen, 2: another app or the phone's game mode makes touches
  private static final int[] COMMON = {0, 1, 11, 12, 13, 14, 15, 16, 17, 18, 22, 23};
  @JavascriptInterface public void capture(boolean on, boolean k) { capture = on; captureKeys = k; if (!on) synchronized (rawTouch) { rawTouch.clear(); } }
  @JavascriptInterface public String raw() {
    StringBuilder s = new StringBuilder("k");
    synchronized (rawTouch) {
      TreeSet<Integer> k = new TreeSet<>(rawKeys); k.addAll(rawTaps); rawTaps.clear();
      for (int i : k) s.append(i).append(',');
      s.append(";a");
      for (var e : rawAxes.entrySet()) s.append(e.getKey()).append(':').append(n(e.getValue())).append(',');
      s.append(";t");
      for (var e : rawTouch.entrySet()) { float[] t = e.getValue(); s.append(e.getKey()); for (float v : t) s.append(':').append(Math.round(v * 10000)); s.append(','); }
    }
    return s.toString();
  }

  /** Touches that do not come from the phone's own glass. Kept from the page only while a layout made in the set-up screen needs them. */
  boolean touch(MotionEvent e, int w, int h) {
    InputDevice d = e.getDevice();
    if (pointer(e)) return true;
    boolean made = d == null || d.isVirtual(), foreign = made || Build.VERSION.SDK_INT >= 29 && d.isExternal();
    if (!foreign) return false;
    if (made ? !status.contains("|none|") : (d.getSources() & InputDevice.SOURCE_TOUCHSCREEN) == InputDevice.SOURCE_TOUCHSCREEN) touchNote = made ? 2 : 1;
    if (touchNote > 0) lastEvent = SystemClock.uptimeMillis();
    int a = e.getActionMasked(), i = e.getActionIndex();
    synchronized (rawTouch) {
      if (a == MotionEvent.ACTION_CANCEL || a == MotionEvent.ACTION_UP) rawTouch.clear();
      else if (a == MotionEvent.ACTION_POINTER_UP) rawTouch.remove(e.getPointerId(i));
      else {
        if (a == MotionEvent.ACTION_DOWN) rawTouch.clear();
        if (a == MotionEvent.ACTION_DOWN || a == MotionEvent.ACTION_POINTER_DOWN) rawTouch.put(e.getPointerId(i), new float[] {e.getX(i) / w, e.getY(i) / h, e.getX(i) / w, e.getY(i) / h});
        for (int k = 0; k < e.getPointerCount(); k++) { float[] t = rawTouch.get(e.getPointerId(k)); if (t != null) { t[0] = e.getX(k) / w; t[1] = e.getY(k) / h; } }
      }
    }
    return capture;
  }

  // ---- one record per input device: many controllers show up as two or three (buttons and sticks, a mouse, a keyboard)
  private final class Dev {
    int id, axRX, axRY, axLT, axRT, keys, hat;
    float lx, ly, rx, ry, lt, rt;
    boolean ltSeen, rtSeen, alt, onlyLeft;
    final TreeMap<Integer, Integer> kind = new TreeMap<>(); // 1 stick, -1 trigger
    void calm() { keys = hat = 0; lx = ly = rx = ry = lt = rt = 0; }
  }
  private final TreeMap<Integer, Dev> devs = new TreeMap<>();
  private static final int[][] PAIRS = {{MotionEvent.AXIS_Z, MotionEvent.AXIS_RZ}, {MotionEvent.AXIS_RX, MotionEvent.AXIS_RY}};
  private volatile int mute1 = -1, mute2 = -1;            // axes the player has said belong to the right stick: never triggers
  private volatile String info = "";

  /** Which axes hold the right stick and the triggers. Xbox over Bluetooth: Z and RZ, triggers as brake and gas. Over a cable without a layout file: RX and RY, triggers on Z and RZ. */
  private Dev adopt(InputDevice d) {
    int id = d == null ? 0 : d.getId();
    Dev v = devs.get(id);
    if (v != null) return v;
    v = new Dev();
    v.id = id;
    boolean r = has(d, MotionEvent.AXIS_RX) && has(d, MotionEvent.AXIS_RY), z = has(d, MotionEvent.AXIS_Z) && has(d, MotionEvent.AXIS_RZ);
    v.axLT = has(d, MotionEvent.AXIS_LTRIGGER) ? MotionEvent.AXIS_LTRIGGER : has(d, MotionEvent.AXIS_BRAKE) ? MotionEvent.AXIS_BRAKE : r && z ? MotionEvent.AXIS_Z : -1;
    v.axRT = has(d, MotionEvent.AXIS_RTRIGGER) ? MotionEvent.AXIS_RTRIGGER : has(d, MotionEvent.AXIS_GAS) ? MotionEvent.AXIS_GAS : r && z ? MotionEvent.AXIS_RZ : -1;
    boolean useR = r && (!z || v.axLT == MotionEvent.AXIS_Z || v.axRT == MotionEvent.AXIS_RZ);
    v.axRX = useR ? MotionEvent.AXIS_RX : MotionEvent.AXIS_Z;
    v.axRY = useR ? MotionEvent.AXIS_RY : MotionEvent.AXIS_RZ;
    v.alt = !useR && r && v.axLT != MotionEvent.AXIS_Z && v.axLT != -1;
    v.onlyLeft = has(d, MotionEvent.AXIS_X) && !r && !z;
    devs.put(id, v);
    if (id != 0) rumbleDevice = id;
    describe(v, d);
    return v;
  }
  private void describe(Dev v, InputDevice d) {
    info = "right=" + MotionEvent.axisToString(v.axRX) + "/" + MotionEvent.axisToString(v.axRY) + " triggers=" + (v.axLT < 0 ? "buttons" : MotionEvent.axisToString(v.axLT) + "/" + MotionEvent.axisToString(v.axRT));
    Log.i("Copperline", "pad " + (d == null ? "?" : d.getName()) + " " + info);
  }

  /** Puts what all devices say together. A stick is taken from the device that pushes it furthest. */
  private void publish() {
    if (devs.isEmpty()) { axes = ""; held = 0; return; }
    float lx = 0, ly = 0, rx = 0, ry = 0, lt = 0, rt = 0;
    int b = 0;
    boolean full = false;
    for (Dev v : devs.values()) full |= !v.onlyLeft && has(InputDevice.getDevice(v.id), MotionEvent.AXIS_X);
    for (Dev v : devs.values()) {
      boolean second = v.onlyLeft && full;                 // a second stick-only device is the right stick
      float ax = second ? 0 : v.lx, ay = second ? 0 : v.ly, bx = second ? v.lx : v.rx, by = second ? v.ly : v.ry;
      if (Math.hypot(ax, ay) > Math.hypot(lx, ly)) { lx = ax; ly = ay; }
      if (Math.hypot(bx, by) > Math.hypot(rx, ry)) { rx = bx; ry = by; }
      lt = Math.max(lt, v.lt); rt = Math.max(rt, v.rt);
      b |= v.keys | v.hat;
    }
    held = b;
    axes = n(lx) + "," + n(ly) + "," + n(rx) + "," + n(ry) + "," + n(lt) + "," + n(rt);
  }

  /** Let go of everything, for example when the game loses the screen. */
  void release() {
    synchronized (rawTouch) { rawKeys.clear(); rawTaps.clear(); rawTouch.clear(); }
    for (Dev v : devs.values()) v.calm();
    tapped.set(0); mouse.set(0); publish();
  }
  private void forget(int id) { if (devs.remove(id) != null) { if (rumbleDevice == id) rumbleDevice = devs.isEmpty() ? -1 : devs.firstKey(); publish(); } }

  private static int n(float v) { return Math.round((v != v ? 0 : Math.max(-1, Math.min(1, v))) * 10000); }

  private boolean usable(int axis) { return axis >= 0 && axis != mute1 && axis != mute2; }

  private float trigger(Dev v, MotionEvent e, int axis, boolean left) {
    if (!usable(axis)) return 0;
    InputDevice d = e.getDevice();
    InputDevice.MotionRange g = d == null ? null : d.getMotionRange(axis, InputDevice.SOURCE_JOYSTICK);
    float a = e.getAxisValue(axis), min = g == null ? 0 : g.getMin(), max = g == null ? 1 : g.getMax();
    if (min < 0) { // rests at -1, but Android reports 0 until it is first touched
      if (a != 0) { if (left) v.ltSeen = true; else v.rtSeen = true; }
      if (!(left ? v.ltSeen : v.rtSeen)) return 0;
    }
    return max > min ? (a - min) / (max - min) : 0;
  }

  /** The right stick may be on Z and RZ with the triggers on RX and RY, or the other way round. The first value an axis gives away tells:
      a stick leaves the middle, a trigger leaves its end at -1. */
  private void learn(Dev v, MotionEvent e) {
    InputDevice d = e.getDevice();
    int zr = 0, rr = 0;
    for (int[] q : PAIRS) {
      if (!has(d, q[0]) || !has(d, q[1])) return;
      int sum = 0;
      for (int ax : q) {
        Integer k = v.kind.get(ax);
        float a = e.getAxisValue(ax);
        if (k == null && a != 0) v.kind.put(ax, k = a < -.6f ? -1 : 1);
        if (k != null) sum = sum > 0 ? sum : k;             // one axis that acts as a stick is enough
      }
      if (q == PAIRS[0]) zr = sum; else rr = sum;
    }
    boolean onZ = v.axRX == MotionEvent.AXIS_Z;
    int cur = onZ ? zr : rr, other = onZ ? rr : zr;
    if (cur > 0 || cur == 0 && other <= 0 || cur < 0 && other < 0) return;
    int[] now = PAIRS[onZ ? 0 : 1], next = PAIRS[onZ ? 1 : 0];
    if (v.axLT == next[0] || v.axRT == next[1] || v.axLT < 0) { v.axLT = now[0]; v.axRT = now[1]; }
    v.axRX = next[0]; v.axRY = next[1]; v.alt = false;
    describe(v, d);
  }

  boolean motion(MotionEvent e) {
    if (pointer(e)) return true;
    if (e.getDevice() != null && e.getDevice().getName() != null && e.getDevice().getName().toLowerCase(Locale.ROOT).contains("motion sensor")) return true; // tilting the controller is not a stick
    if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.getActionMasked() != MotionEvent.ACTION_MOVE) return false;
    lastEvent = SystemClock.uptimeMillis();
    synchronized (rawTouch) {
      if (e.getDevice() != null && e.getDevice().getMotionRanges().size() > 0) { for (InputDevice.MotionRange r : e.getDevice().getMotionRanges()) if ((r.getSource() & InputDevice.SOURCE_CLASS_JOYSTICK) != 0) rawAxes.put(r.getAxis(), e.getAxisValue(r.getAxis())); }
      else for (int c : COMMON) rawAxes.put(c, e.getAxisValue(c));
    }
    Dev v = adopt(e.getDevice());
    learn(v, e);
    float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
    int h = (hy < -.5f ? 1 << 12 : 0) | (hy > .5f ? 1 << 13 : 0) | (hx < -.5f ? 1 << 14 : 0) | (hx > .5f ? 1 << 15 : 0);
    tap(h & ~v.hat);
    v.hat = h;
    v.lx = e.getAxisValue(MotionEvent.AXIS_X); v.ly = e.getAxisValue(MotionEvent.AXIS_Y);
    v.rx = e.getAxisValue(v.axRX); v.ry = e.getAxisValue(v.axRY);
    if (v.alt) { float qx = e.getAxisValue(MotionEvent.AXIS_RX), qy = e.getAxisValue(MotionEvent.AXIS_RY); if (qx > -.95f && qy > -.95f && Math.hypot(qx, qy) > Math.hypot(v.rx, v.ry) + .1) { v.rx = qx; v.ry = qy; } }
    v.lt = trigger(v, e, v.axLT, true); v.rt = trigger(v, e, v.axRT, false);
    publish();
    return true;
  }

  // ---- a right stick that moves a mouse pointer: its movement turns the camera
  private final AtomicLong mouse = new AtomicLong();       // two ints: movement in tenths of a pixel since the last read
  private float px = Float.NaN, py;
  volatile long lastEvent = -9999;
  private static boolean mouseLike(InputDevice d) { return d != null && !d.isVirtual() && outside(d) && ((d.getSources() & InputDevice.SOURCE_MOUSE) == InputDevice.SOURCE_MOUSE || (d.getSources() & InputDevice.SOURCE_TOUCHPAD) == InputDevice.SOURCE_TOUCHPAD); }
  boolean wantsPointer() { if (status.contains("|none|")) return false; for (int id : manager.getInputDeviceIds()) if (mouseLike(manager.getInputDevice(id))) return true; return false; }
  private void moved(float dx, float dy) {
    long o, w;
    do { o = mouse.get(); int x = (int) (o >> 32) + Math.round(dx * 10), y = (int) o + Math.round(dy * 10); w = (long) x << 32 | y & 0xffffffffL; } while (!mouse.compareAndSet(o, w));
    if (Math.abs(dx) + Math.abs(dy) > 0) { sawMouse = true; lastEvent = SystemClock.uptimeMillis(); if (axes.isEmpty()) { adopt(null); publish(); } }
  }
  private volatile boolean sawMouse;
  /** Movement that Android hands over while the pointer belongs to the game. */
  boolean captured(MotionEvent e) {
    if ((e.getSource() & InputDevice.SOURCE_MOUSE_RELATIVE) == InputDevice.SOURCE_MOUSE_RELATIVE) { float x = e.getX(), y = e.getY(); for (int i = 0; i < e.getHistorySize(); i++) { x += e.getHistoricalX(i); y += e.getHistoricalY(i); } moved(x, y); return true; }
    return follow(e);
  }
  private boolean follow(MotionEvent e) {
    int a = e.getActionMasked();
    if (a == MotionEvent.ACTION_MOVE || a == MotionEvent.ACTION_HOVER_MOVE) { if (px == px) moved(e.getX() - px, e.getY() - py); px = e.getX(); py = e.getY(); }
    else if (a == MotionEvent.ACTION_DOWN || a == MotionEvent.ACTION_HOVER_ENTER) { px = e.getX(); py = e.getY(); }
    else if (a == MotionEvent.ACTION_HOVER_EXIT || a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) px = Float.NaN;
    return true;
  }
  boolean pointer(MotionEvent e) { return playing && (e.getSource() & InputDevice.SOURCE_MOUSE) == InputDevice.SOURCE_MOUSE && mouseLike(e.getDevice()) && !status.contains("|none|") && follow(e); }

  private volatile boolean playing;
  boolean isPlaying() { return playing; }
  Runnable onPlaying = () -> {};
  @JavascriptInterface public void playing(boolean on) { playing = on; new Handler(Looper.getMainLooper()).post(() -> onPlaying.run()); }
  @JavascriptInterface public void mute(int a, int b) { mute1 = a; mute2 = b; }
  /** For the controller page, so that one screenshot says what is going on. */
  @JavascriptInterface public String info() {
    StringBuilder s = new StringBuilder(info);
    if (sawMouse) s.append(" mouse");
    if (touchNote > 0) s.append(" touch").append(touchNote);
    int c = 0;
    for (int id : manager.getInputDeviceIds()) { InputDevice d = manager.getInputDevice(id); if (d != null && !d.isVirtual() && outside(d)) { c++; s.append(" [").append(Integer.toHexString(d.getSources())).append(']'); } }
    return s.append(" devices=").append(c).toString();
  }

  private void tap(int bits) { int o; do { o = tapped.get(); } while (!tapped.compareAndSet(o, o | bits)); }

  /** Bit numbers follow the web's standard layout. */
  private static int bit(int k) {
    switch (k) {
      case KeyEvent.KEYCODE_BUTTON_A: return 0;
      case KeyEvent.KEYCODE_BUTTON_B: return 1;
      case KeyEvent.KEYCODE_BUTTON_X: return 2;
      case KeyEvent.KEYCODE_BUTTON_Y: return 3;
      case KeyEvent.KEYCODE_BUTTON_L1: return 4;
      case KeyEvent.KEYCODE_BUTTON_R1: return 5;
      case KeyEvent.KEYCODE_BUTTON_L2: return 6;
      case KeyEvent.KEYCODE_BUTTON_R2: return 7;
      case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
      case KeyEvent.KEYCODE_BUTTON_START: case KeyEvent.KEYCODE_MENU: return 9;
      case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;
      case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
      case KeyEvent.KEYCODE_DPAD_UP: return 12;
      case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
      case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
      case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
      default: return -1;
    }
  }

  boolean key(KeyEvent e) {
    int k = e.getKeyCode(), b = bit(k);
    boolean pad = isPad(e.getDevice());
    boolean odd = !pad && !KeyEvent.isGamepadButton(k);
    if (k == KeyEvent.KEYCODE_BACK && !pad && mouseLike(e.getDevice()) && !status.contains("|none|")) return true; // the second button of a mouse means Back
    if (odd && (!captureKeys || e.getDevice() == null || e.getDevice().isVirtual() || !outside(e.getDevice()) || k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN)) return false;
    synchronized (rawTouch) { if (e.getAction() == KeyEvent.ACTION_DOWN) { if (rawKeys.add(k)) rawTaps.add(k); } else rawKeys.remove(k); }
    if (odd) return true;
    if (b < 0) return pad && k != KeyEvent.KEYCODE_VOLUME_UP && k != KeyEvent.KEYCODE_VOLUME_DOWN && k != KeyEvent.KEYCODE_VOLUME_MUTE; // some phones turn a pad button into Back as well
    lastEvent = SystemClock.uptimeMillis();
    Dev v = adopt(e.getDevice());
    // the triggers of some pads come as an axis and as a button: the axis is finer
    if (b == 6 && usable(v.axLT) || b == 7 && usable(v.axRT)) return true;
    if (e.getAction() == KeyEvent.ACTION_DOWN) { if (e.getRepeatCount() == 0) tap(1 << b); v.keys |= 1 << b; } else v.keys &= ~(1 << b);
    publish();
    return true;
  }

  /** "left x, left y, right x, right y, left trigger, right trigger" in ten-thousandths, then the buttons. Empty without a controller. */
  @JavascriptInterface public String read() { String a = axes; if (a.isEmpty()) return ""; long m = mouse.getAndSet(0); return a + "," + (held | tapped.getAndSet(0)) + "," + (int) (m >> 32) + "," + (int) m; }

  @JavascriptInterface public void rumble(double strong, double weak, int ms) {
    try {
      InputDevice d = InputDevice.getDevice(rumbleDevice);
      if (d == null) return;
      ms = Math.max(10, Math.min(1000, ms));
      int s = amp(strong), w = amp(weak);
      if (Build.VERSION.SDK_INT >= 31) {
        VibratorManager m = d.getVibratorManager();
        int[] id = m.getVibratorIds();
        if (id.length >= 2) {
          if (s == 0 && w == 0) return;
          CombinedVibration.ParallelCombination c = CombinedVibration.startParallel();
          if (s > 0) c.addVibrator(id[0], VibrationEffect.createOneShot(ms, s));
          if (w > 0) c.addVibrator(id[1], VibrationEffect.createOneShot(ms, w));
          m.vibrate(c.combine());
          return;
        }
      }
      Vibrator v = d.getVibrator();
      int a = Math.max(s, w);
      if (a > 0 && v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(ms, v.hasAmplitudeControl() ? a : VibrationEffect.DEFAULT_AMPLITUDE));
    } catch (RuntimeException e) {
      Log.i("Copperline", String.format(Locale.ROOT, "no rumble: %s", e.getMessage()));
    }
  }
  private static int amp(double v) { return v < .02 ? 0 : (int) Math.max(1, Math.min(255, Math.round(v * 255))); }

  @Override public void onInputDeviceAdded(int id) { look(); onPlaying.run(); }
  @Override public void onInputDeviceChanged(int id) { look(); forget(id); }
  @Override public void onInputDeviceRemoved(int id) { look(); if (devs.containsKey(id)) { Log.i("Copperline", "pad gone"); forget(id); } }
}
