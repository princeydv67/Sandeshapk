package com.sandesh.app.plugins

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.NotificationCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Native Android Kotlin Plugin for Sandesh Status Reactions.
 * Provides native tactile haptic feedback for emoji picking,
 * creates Android notification channels for status reactions,
 * and enables native sharing of status posts.
 */
@CapacitorPlugin(name = "StatusReaction")
class StatusReactionPlugin : Plugin() {

    companion object {
        const val CHANNEL_ID = "sandesh_status_reactions"
        const val CHANNEL_NAME = "Status Reactions"
    }

    override fun load() {
        super.load()
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val descriptionText = "Notifications when contacts react to your Sandesh status"
            val importance = NotificationManager.IMPORTANCE_DEFAULT
            val channel = NotificationChannel(CHANNEL_ID, CHANNEL_NAME, importance).apply {
                description = descriptionText
                enableVibration(true)
            }
            val notificationManager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            notificationManager?.createNotificationChannel(channel)
        }
    }

    /**
     * Triggers tactile haptic vibration when user taps or long-presses to react with an emoji.
     */
    @PluginMethod
    fun triggerReactionHaptic(call: PluginCall) {
        val intensity = call.getString("intensity", "medium")
        val vibrator = getVibratorService()

        if (vibrator != null && vibrator.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = when (intensity) {
                    "light" -> VibrationEffect.createOneShot(20, VibrationEffect.DEFAULT_AMPLITUDE)
                    "heavy" -> VibrationEffect.createOneShot(75, VibrationEffect.DEFAULT_AMPLITUDE)
                    "pop" -> VibrationEffect.createWaveform(
                        longArrayOf(0, 15, 30, 20),
                        intArrayOf(0, 150, 0, 255),
                        -1
                    )
                    else -> VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE)
                }
                vibrator.vibrate(effect)
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(40)
            }
            val response = JSObject().apply {
                put("success", true)
                put("intensity", intensity)
            }
            call.resolve(response)
        } else {
            val response = JSObject().apply {
                put("success", false)
                put("reason", "Vibration hardware not available")
            }
            call.resolve(response)
        }
    }

    /**
     * Posts a native notification when someone reacts to the user's status story.
     */
    @PluginMethod
    fun notifyStatusReaction(call: PluginCall) {
        val senderName = call.getString("senderName", "A contact")
        val emoji = call.getString("emoji", "❤️")
        val statusText = call.getString("statusSnippet", "your status update")

        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager

        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_send)
            .setContentTitle("New Reaction $emoji")
            .setContentText("$senderName reacted with $emoji to: \"$statusText\"")
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .build()

        val notificationId = (System.currentTimeMillis() % 100000).toInt()
        notificationManager?.notify(notificationId, notification)

        val response = JSObject().apply {
            put("success", true)
            put("notificationId", notificationId)
        }
        call.resolve(response)
    }

    /**
     * Native Android share intent for Sandesh status stories.
     */
    @PluginMethod
    fun shareStatus(call: PluginCall) {
        val text = call.getString("text", "")
        val sendIntent = Intent().apply {
            action = Intent.ACTION_SEND
            putExtra(Intent.EXTRA_TEXT, text)
            type = "text/plain"
        }
        val chooserIntent = Intent.createChooser(sendIntent, "Share Status via Sandesh")
        activity.startActivity(chooserIntent)

        val response = JSObject().apply {
            put("success", true)
        }
        call.resolve(response)
    }

    private fun getVibratorService(): Vibrator? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vibratorManager =
                context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vibratorManager?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }
}
