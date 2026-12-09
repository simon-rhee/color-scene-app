package com.colorscene.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DouyinLauncher")
public class DouyinLauncherPlugin extends Plugin {

    @PluginMethod
    public void openDouyinApp(PluginCall call) {
        String keyword = call.getString("keyword", "");
        String webUrl = call.getString("webUrl", "https://www.douyin.com/");
        String encoded = Uri.encode(keyword == null ? "" : keyword.trim());
        Uri schemeUri = Uri.parse("snssdk1128://search?keyword=" + encoded);

        JSObject ret = new JSObject();
        try {
            Intent appIntent = new Intent(Intent.ACTION_VIEW, schemeUri);
            appIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(appIntent);
            ret.put("openedApp", true);
            ret.put("fallbackWeb", false);
            call.resolve(ret);
        } catch (ActivityNotFoundException ex) {
            try {
                Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl));
                webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(webIntent);
                ret.put("openedApp", false);
                ret.put("fallbackWeb", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Unable to launch Douyin app or browser", e);
            }
        } catch (Exception ex) {
            call.reject("Unable to launch Douyin app", ex);
        }
    }

    @PluginMethod
    public void openWebUrl(PluginCall call) {
        String url = call.getString("url", "https://www.douyin.com/");
        try {
            Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(webIntent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Unable to open web browser", ex);
        }
    }
}
