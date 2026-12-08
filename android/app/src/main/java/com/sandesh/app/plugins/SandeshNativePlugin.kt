package com.sandesh.app.plugins

import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.widget.Toast
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Sandesh Native Android Kotlin Plugin.
 * Provides system feedback sounds, native toast messages,
 * device information, and hardware capabilities.
 */
@CapacitorPlugin(name = "SandeshNative")
class SandeshNativePlugin : Plugin() {

    @PluginMethod
    fun playFeedbackTone(call: PluginCall) {
        val type = call.getString("type", "sent")
        try {
            val toneGenerator = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 80)
            val tone = when (type) {
                "sent" -> ToneGenerator.TONE_PROP_ACK
                "received" -> ToneGenerator.TONE_PROP_BEEP
                "reaction" -> ToneGenerator.TONE_PROP_PROMPT
                "alert" -> ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD
                else -> ToneGenerator.TONE_PROP_BEEP
            }
            toneGenerator.startTone(tone, 120)
            val response = JSObject().apply {
                put("success", true)
            }
            call.resolve(response)
        } catch (e: Exception) {
            val response = JSObject().apply {
                put("success", false)
                put("error", e.localizedMessage)
            }
            call.resolve(response)
        }
    }

    @PluginMethod
    fun showNativeToast(call: PluginCall) {
        val message = call.getString("message") ?: ""
        val isLong = call.getString("duration") == "long"
        val duration = if (isLong) Toast.LENGTH_LONG else Toast.LENGTH_SHORT

        activity.runOnUiThread {
            Toast.makeText(context, message, duration).show()
        }

        val response = JSObject().apply {
            put("success", true)
        }
        call.resolve(response)
    }

    @PluginMethod
    fun getDeviceInfo(call: PluginCall) {
        val response = JSObject().apply {
            put("model", Build.MODEL)
            put("manufacturer", Build.MANUFACTURER)
            put("brand", Build.BRAND)
            put("sdkInt", Build.VERSION.SDK_INT)
            put("versionRelease", Build.VERSION.RELEASE)
            put("platform", "android")
            put("appLanguage", "kotlin")
            put("appName", "Sandesh Messenger")
        }
        call.resolve(response)
    }
}
