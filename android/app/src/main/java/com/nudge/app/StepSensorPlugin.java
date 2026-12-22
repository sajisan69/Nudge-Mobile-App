package com.nudge.app;

import android.Manifest;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.util.Iterator;

/** Steps from the phone's own step sensor. Needs the "Physical activity" permission. */
@CapacitorPlugin(name = "StepSensor", permissions = {
    @Permission(alias = "activity", strings = { Manifest.permission.ACTIVITY_RECOGNITION })
})
public class StepSensorPlugin extends Plugin {

    private boolean needsPermission() { return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q; }

    private boolean granted() { return !needsPermission() || getPermissionState("activity") == PermissionState.GRANTED; }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("sensor", StepLedger.hasSensor(getContext()));
        r.put("permission", granted());
        r.put("started", StepLedger.started(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void enable(PluginCall call) {
        if (!StepLedger.hasSensor(getContext())) { call.reject("This phone has no step sensor"); return; }
        if (!granted()) { requestPermissionForAlias("activity", call, "afterPermission"); return; }
        start(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (!granted()) { call.reject("Physical activity permission denied"); return; }
        start(call);
    }

    private void start(PluginCall call) {
        StepWorker.schedule(getContext());
        new Thread(() -> {
            StepLedger.record(getContext(), StepLedger.readCounter(getContext(), 4000), System.currentTimeMillis());
            call.resolve(daysResult());
        }).start();
    }

    @PluginMethod
    public void disable(PluginCall call) {
        StepWorker.cancel(getContext());
        call.resolve();
    }

    /** Takes a fresh reading and returns the daily totals. */
    @PluginMethod
    public void read(PluginCall call) {
        if (!granted() || !StepLedger.hasSensor(getContext())) { call.reject("Not allowed"); return; }
        StepWorker.schedule(getContext());
        new Thread(() -> {
            StepLedger.record(getContext(), StepLedger.readCounter(getContext(), 3000), System.currentTimeMillis());
            call.resolve(daysResult());
        }).start();
    }

    private JSObject daysResult() {
        JSONObject d = StepLedger.days(getContext());
        JSObject days = new JSObject();
        for (Iterator<String> it = d.keys(); it.hasNext(); ) {
            String k = it.next();
            days.put(k, Math.round(d.optDouble(k, 0)));
        }
        JSObject r = new JSObject();
        r.put("days", days);
        r.put("since", StepLedger.started(getContext()));
        return r;
    }
}
