package com.nudge.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Daily steps from the phone's own step sensor (the same chip Vivo Health uses).
 * The sensor gives one running total since the phone was switched on, so every reading
 * adds the difference since the last reading to the day it falls in. A background job
 * reads it every 15 minutes, so steps still land on the right day when Nüdge is closed.
 * Everything stays on the phone.
 */
final class StepLedger {
    private static final String PREFS = "nudge_steps";
    private static final long MAX_GAP_SPLIT = 6 * 3600_000L;

    private StepLedger() {}

    static boolean hasSensor(Context c) {
        SensorManager sm = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null;
    }

    /** Reads the sensor once (waits up to `waitMs`). Returns the running total, or -1. */
    static float readCounter(Context c, long waitMs) {
        SensorManager sm = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return -1;
        Sensor s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (s == null) return -1;
        final float[] value = {-1};
        final CountDownLatch latch = new CountDownLatch(1);
        SensorEventListener l = new SensorEventListener() {
            @Override public void onSensorChanged(SensorEvent e) { value[0] = e.values[0]; latch.countDown(); }
            @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
        };
        sm.registerListener(l, s, SensorManager.SENSOR_DELAY_NORMAL);
        try { latch.await(waitMs, TimeUnit.MILLISECONDS); } catch (InterruptedException ignored) { }
        sm.unregisterListener(l);
        return value[0];
    }

    static String dayKey(long t) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(t));
    }

    private static long startOfDay(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    /** Adds a new sensor reading to the ledger. */
    static synchronized void record(Context ctx, float counter, long now) {
        if (counter < 0) return;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONObject days = new JSONObject(p.getString("days", "{}"));
            if (p.contains("last")) {
                float last = p.getFloat("last", 0);
                long lastAt = p.getLong("lastAt", now);
                // A smaller total means the phone restarted: the counter began again from 0.
                float delta = counter >= last ? counter - last : counter;
                if (delta > 0 && delta < 100_000) {
                    String today = dayKey(now), prev = dayKey(lastAt);
                    if (today.equals(prev) || now - lastAt > MAX_GAP_SPLIT) {
                        add(days, today, delta);
                    } else {
                        // The gap crosses midnight: split by time on each side.
                        long midnight = startOfDay(now);
                        float before = delta * (midnight - lastAt) / Math.max(1, now - lastAt);
                        add(days, prev, before);
                        add(days, today, delta - before);
                    }
                }
            } else {
                // First reading: if the phone was switched on today, everything it counted is today's.
                long bootAt = now - android.os.SystemClock.elapsedRealtime();
                if (bootAt >= startOfDay(now) && counter < 100_000) add(days, dayKey(now), counter);
            }
            // Keep about two months.
            String cutoff = dayKey(now - 62L * 86400_000L);
            for (Iterator<String> it = days.keys(); it.hasNext(); ) if (it.next().compareTo(cutoff) < 0) it.remove();
            p.edit().putString("days", days.toString()).putFloat("last", counter).putLong("lastAt", now).apply();
        } catch (Exception ignored) { }
    }

    private static void add(JSONObject days, String k, float n) throws Exception {
        days.put(k, days.optDouble(k, 0) + n);
    }

    static JSONObject days(Context ctx) {
        try { return new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("days", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    static boolean started(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).contains("last");
    }
}
