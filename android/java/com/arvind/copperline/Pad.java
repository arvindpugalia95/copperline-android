package com.arvind.copperline;

import android.content.Context;
import android.hardware.input.InputManager;
import android.os.Build;
import android.os.CombinedVibration;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.JavascriptInterface;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/** Reads the controller straight from Android, so that the page need not trust the browser's guess of its layout. The page calls read() once a frame. */
final class Pad implements InputManager.InputDeviceListener {
  private final InputManager manager;
  private int device = -1, axRX, axRY, axLT, axRT;        // used on the main thread
  private boolean ltSeen, rtSeen, alt;
  private int keys, hat;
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
    boolean made = d == null || d.isVirtual(), foreign = made || Build.VERSION.SDK_INT >= 29 && d.isExternal();
    if (!foreign) return false;
    if (made ? !status.contains("|none|") : (d.getSources() & InputDevice.SOURCE_TOUCHSCREEN) == InputDevice.SOURCE_TOUCHSCREEN) touchNote = made ? 2 : 1;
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

  /** Which axes hold the right stick and the triggers. Xbox over Bluetooth: Z and RZ, triggers as brake and gas. Over a cable without a layout file: RX and RY, triggers on Z and RZ. */
  private void adopt(InputDevice d) {
    int id = d == null ? 0 : d.getId();
    if (id == device && !axes.isEmpty()) return;
    clear();
    device = id;
    boolean r = has(d, MotionEvent.AXIS_RX) && has(d, MotionEvent.AXIS_RY), z = has(d, MotionEvent.AXIS_Z) && has(d, MotionEvent.AXIS_RZ);
    axLT = has(d, MotionEvent.AXIS_LTRIGGER) ? MotionEvent.AXIS_LTRIGGER : has(d, MotionEvent.AXIS_BRAKE) ? MotionEvent.AXIS_BRAKE : r && z ? MotionEvent.AXIS_Z : -1;
    axRT = has(d, MotionEvent.AXIS_RTRIGGER) ? MotionEvent.AXIS_RTRIGGER : has(d, MotionEvent.AXIS_GAS) ? MotionEvent.AXIS_GAS : r && z ? MotionEvent.AXIS_RZ : -1;
    boolean useR = r && (!z || axLT == MotionEvent.AXIS_Z || axRT == MotionEvent.AXIS_RZ);
    axRX = useR ? MotionEvent.AXIS_RX : MotionEvent.AXIS_Z;
    axRY = useR ? MotionEvent.AXIS_RY : MotionEvent.AXIS_RZ;
    alt = !useR && r && axLT != MotionEvent.AXIS_Z && axLT != -1;
    rumbleDevice = device;
    axes = "0,0,0,0,0,0";
    Log.i("Copperline", "pad " + (d == null ? "?" : d.getName()) + " right=" + MotionEvent.axisToString(axRX) + "/" + MotionEvent.axisToString(axRY)
        + " triggers=" + (axLT < 0 ? "buttons" : MotionEvent.axisToString(axLT) + "/" + MotionEvent.axisToString(axRT)));
  }

  /** Let go of everything, for example when the game loses the screen. */
  void release() { synchronized (rawTouch) { rawKeys.clear(); rawTaps.clear(); rawTouch.clear(); } keys = hat = 0; held = 0; tapped.set(0); if (!axes.isEmpty()) axes = "0,0,0,0,0,0"; }
  private void clear() { release(); axes = ""; device = rumbleDevice = -1; ltSeen = rtSeen = false; }

  private static int n(float v) { return Math.round((v != v ? 0 : Math.max(-1, Math.min(1, v))) * 10000); }

  private int trigger(MotionEvent e, int axis, boolean left) {
    if (axis < 0) return 0;
    InputDevice d = e.getDevice();
    InputDevice.MotionRange g = d == null ? null : d.getMotionRange(axis, InputDevice.SOURCE_JOYSTICK);
    float v = e.getAxisValue(axis), min = g == null ? 0 : g.getMin(), max = g == null ? 1 : g.getMax();
    if (min < 0) { // rests at -1, but Android reports 0 until it is first touched
      if (v != 0) { if (left) ltSeen = true; else rtSeen = true; }
      if (!(left ? ltSeen : rtSeen)) return 0;
    }
    return max > min ? n((v - min) / (max - min)) : 0;
  }

  boolean motion(MotionEvent e) {
    if ((e.getSource() & InputDevice.SOURCE_JOYSTICK) != InputDevice.SOURCE_JOYSTICK || e.getActionMasked() != MotionEvent.ACTION_MOVE) return false;
    synchronized (rawTouch) {
      if (e.getDevice() != null && e.getDevice().getMotionRanges().size() > 0) { for (InputDevice.MotionRange r : e.getDevice().getMotionRanges()) if ((r.getSource() & InputDevice.SOURCE_CLASS_JOYSTICK) != 0) rawAxes.put(r.getAxis(), e.getAxisValue(r.getAxis())); }
      else for (int c : COMMON) rawAxes.put(c, e.getAxisValue(c));
    }
    int x = n(e.getAxisValue(MotionEvent.AXIS_X)), y = n(e.getAxisValue(MotionEvent.AXIS_Y));
    adopt(e.getDevice());
    float hx = e.getAxisValue(MotionEvent.AXIS_HAT_X), hy = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
    int h = (hy < -.5f ? 1 << 12 : 0) | (hy > .5f ? 1 << 13 : 0) | (hx < -.5f ? 1 << 14 : 0) | (hx > .5f ? 1 << 15 : 0);
    tap(h & ~hat);
    hat = h;
    held = keys | hat;
    float rx = e.getAxisValue(axRX), ry = e.getAxisValue(axRY);
    if (alt) { float qx = e.getAxisValue(MotionEvent.AXIS_RX), qy = e.getAxisValue(MotionEvent.AXIS_RY); if (qx > -.95f && qy > -.95f && Math.hypot(qx, qy) > Math.hypot(rx, ry) + .1) { rx = qx; ry = qy; } }
    axes = x + "," + y + "," + n(rx) + "," + n(ry) + "," + trigger(e, axLT, true) + "," + trigger(e, axRT, false);
    return true;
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
    if (odd && (!captureKeys || e.getDevice() == null || e.getDevice().isVirtual() || !outside(e.getDevice()) || k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN)) return false;
    synchronized (rawTouch) { if (e.getAction() == KeyEvent.ACTION_DOWN) { if (rawKeys.add(k)) rawTaps.add(k); } else rawKeys.remove(k); }
    if (odd) return true;
    if (b < 0) return pad && k != KeyEvent.KEYCODE_VOLUME_UP && k != KeyEvent.KEYCODE_VOLUME_DOWN && k != KeyEvent.KEYCODE_VOLUME_MUTE; // some phones turn a pad button into Back as well
    adopt(e.getDevice());
    if (e.getAction() == KeyEvent.ACTION_DOWN) { if (e.getRepeatCount() == 0) tap(1 << b); keys |= 1 << b; } else keys &= ~(1 << b);
    // the triggers of some pads come as an axis and as a button: the axis is finer
    if (b == 6 && axLT >= 0 || b == 7 && axRT >= 0) { keys &= ~(1 << b); tapped.set(tapped.get() & ~(1 << b)); }
    held = keys | hat;
    return true;
  }

  /** "left x, left y, right x, right y, left trigger, right trigger" in ten-thousandths, then the buttons. Empty without a controller. */
  @JavascriptInterface public String read() { String a = axes; return a.isEmpty() ? "" : a + "," + (held | tapped.getAndSet(0)); }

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

  @Override public void onInputDeviceAdded(int id) { look(); }
  @Override public void onInputDeviceChanged(int id) { look(); if (id == device && !isPad(InputDevice.getDevice(id))) clear(); }
  @Override public void onInputDeviceRemoved(int id) { look(); if (id == device) { Log.i("Copperline", "pad gone"); clear(); } }
}
