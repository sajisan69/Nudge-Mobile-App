package com.nudge.app;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Screen time and a sleep estimate from Android's usage data. Needs "Usage access",
 * which the user turns on in Settings. Everything stays on the phone.
 */
@CapacitorPlugin(name = "ScreenTime")
public class ScreenTimePlugin extends Plugin {

    private static final long MIN = 60_000L;
    private static final long HOUR = 60 * MIN;
    /** Longest a single app session is counted, in case an end event is missing. */
    private static final long MAX_SESSION = 3 * HOUR;

    private boolean granted() {
        Context ctx = getContext();
        AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode = Build.VERSION.SDK_INT >= 29
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), ctx.getPackageName());
        if (mode == AppOpsManager.MODE_DEFAULT)
            return ctx.checkCallingOrSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED;
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("supported", Build.VERSION.SDK_INT >= 28);
        r.put("granted", granted());
        call.resolve(r);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        i.setData(Uri.parse("package:" + ctx.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(i);
        } catch (Exception e) {
            Intent j = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            j.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { ctx.startActivity(j); } catch (Exception ignored) { }
        }
        call.resolve();
    }

    @PluginMethod
    public void read(PluginCall call) {
        if (!granted()) { call.reject("Usage access is off", "NO_ACCESS"); return; }
        final int days = Math.max(1, Math.min(10, call.getInt("days", 7)));
        getBridge().execute(() -> {
            try { call.resolve(compute(days)); }
            catch (Exception e) { call.reject("Could not read usage data", "FAILED", e); }
        });
    }

    private static class Day {
        long start;
        long[] hours = new long[24];
        Map<String, Long> apps = new HashMap<>();
        int unlocks;
    }

    private JSObject compute(int days) {
        Context ctx = getContext();
        UsageStatsManager usm = (UsageStatsManager) ctx.getSystemService(Context.USAGE_STATS_SERVICE);
        PackageManager pm = ctx.getPackageManager();

        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        c.add(Calendar.DAY_OF_YEAR, -(days - 1));
        final List<Day> list = new ArrayList<>();
        for (int i = 0; i <= days; i++) {
            Day d = new Day();
            d.start = c.getTimeInMillis();
            list.add(d);
            c.add(Calendar.DAY_OF_YEAR, 1);
        }
        final long now = System.currentTimeMillis();
        final long from = list.get(0).start - 6 * HOUR; // the evening before, for sleep

        // Launchers and the system UI are not "screen time".
        Set<String> skip = new HashSet<>();
        skip.add("com.android.systemui");
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        for (ResolveInfo ri : pm.queryIntentActivities(home, 0)) skip.add(ri.activityInfo.packageName);

        UsageEvents ev = usm.queryEvents(from, now);
        UsageEvents.Event e = new UsageEvents.Event();
        String cur = null;
        long curStart = 0;
        boolean screenOn = true;
        long offStart = 0;
        List<long[]> off = new ArrayList<>();

        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            long t = e.getTimeStamp();
            int type = e.getEventType();
            String pkg = e.getPackageName();
            if (type == UsageEvents.Event.ACTIVITY_RESUMED) {
                if (cur != null && !cur.equals(pkg)) add(list, cur, curStart, t, skip);
                if (cur == null || !cur.equals(pkg)) { cur = pkg; curStart = t; }
            } else if (type == UsageEvents.Event.ACTIVITY_PAUSED) {
                if (cur != null && cur.equals(pkg)) { add(list, cur, curStart, t, skip); cur = null; }
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.SCREEN_NON_INTERACTIVE) {
                if (cur != null) { add(list, cur, curStart, t, skip); cur = null; }
                if (screenOn) { screenOn = false; offStart = t; }
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.SCREEN_INTERACTIVE) {
                if (!screenOn && offStart > 0) off.add(new long[] { offStart, t });
                screenOn = true;
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.KEYGUARD_HIDDEN) {
                Day d = dayOf(list, t);
                if (d != null) d.unlocks++;
            }
        }
        if (cur != null) add(list, cur, curStart, now, skip);
        if (!screenOn && offStart > 0) off.add(new long[] { offStart, now });

        SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        JSArray out = new JSArray();
        for (int i = 0; i < days; i++) {
            Day d = list.get(i);
            JSObject o = new JSObject();
            o.put("date", fmt.format(d.start));
            long total = 0;
            JSArray hours = new JSArray();
            for (long h : d.hours) { total += h; hours.put(Math.round(h / (double) MIN)); }
            o.put("min", Math.round(total / (double) MIN));
            o.put("hours", hours);
            o.put("unlocks", d.unlocks);
            List<Map.Entry<String, Long>> apps = new ArrayList<>(d.apps.entrySet());
            apps.sort((a, b) -> Long.compare(b.getValue(), a.getValue()));
            JSArray top = new JSArray();
            for (int k = 0; k < Math.min(5, apps.size()); k++) {
                Map.Entry<String, Long> a = apps.get(k);
                if (a.getValue() < MIN) break;
                JSObject x = new JSObject();
                x.put("name", label(pm, a.getKey()));
                x.put("min", Math.round(a.getValue() / (double) MIN));
                top.put(x);
            }
            o.put("top", top);
            long[] sl = sleep(off, d.start);
            if (sl != null) { o.put("sleepStart", sl[0]); o.put("sleepEnd", sl[1]); }
            out.put(o);
        }
        JSObject r = new JSObject();
        r.put("days", out);
        return r;
    }

    private static Day dayOf(List<Day> list, long t) {
        for (int i = 0; i < list.size() - 1; i++) if (t >= list.get(i).start && t < list.get(i + 1).start) return list.get(i);
        return null;
    }

    /** Adds an app session, split across days and hours. */
    private static void add(List<Day> list, String pkg, long a, long b, Set<String> skip) {
        if (skip.contains(pkg) || b <= a) return;
        if (b - a > MAX_SESSION) b = a + MAX_SESSION;
        long t = a;
        while (t < b) {
            Day d = dayOf(list, t);
            long hourEnd = (t / HOUR + 1) * HOUR;
            long end = Math.min(b, hourEnd);
            if (d != null) {
                end = Math.min(end, d.start + 24 * HOUR);
                int h = (int) ((t - d.start) / HOUR);
                if (h >= 0 && h < 24) d.hours[h] += end - t;
                Long prev = d.apps.get(pkg);
                d.apps.put(pkg, (prev == null ? 0 : prev) + (end - t));
            }
            if (end <= t) end = t + MIN;
            t = end;
        }
    }

    /**
     * Longest stretch with the screen off around the night before `dayStart` (7 PM to 2 PM),
     * joining stretches split by quick checks of under 5 minutes. At least 3 hours, or none.
     */
    private static long[] sleep(List<long[]> off, long dayStart) {
        long ws = dayStart - 5 * HOUR, we = dayStart + 14 * HOUR;
        List<long[]> in = new ArrayList<>();
        for (long[] o : off) {
            long a = Math.max(o[0], ws), b = Math.min(o[1], we);
            if (b - a >= 10 * MIN) in.add(new long[] { a, b });
        }
        in.sort((x, y) -> Long.compare(x[0], y[0]));
        List<long[]> merged = new ArrayList<>();
        for (long[] o : in) {
            if (!merged.isEmpty() && o[0] - merged.get(merged.size() - 1)[1] < 5 * MIN) merged.get(merged.size() - 1)[1] = Math.max(merged.get(merged.size() - 1)[1], o[1]);
            else merged.add(new long[] { o[0], o[1] });
        }
        long[] best = null;
        for (long[] o : merged) {
            long mid = (o[0] + o[1]) / 2;
            if (mid < dayStart - 3 * HOUR || mid > dayStart + 11 * HOUR) continue;
            if (best == null || o[1] - o[0] > best[1] - best[0]) best = o;
        }
        return best != null && best[1] - best[0] >= 3 * HOUR ? best : null;
    }

    private static String label(PackageManager pm, String pkg) {
        try {
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            return String.valueOf(pm.getApplicationLabel(ai));
        } catch (Exception e) {
            String[] p = pkg.split("\\.");
            return p[p.length - 1];
        }
    }
}
