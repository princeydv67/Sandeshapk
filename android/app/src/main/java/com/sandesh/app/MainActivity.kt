package com.sandesh.app

import android.os.Bundle
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity
import com.sandesh.app.plugins.SandeshNativePlugin
import com.sandesh.app.plugins.StatusReactionPlugin

/**
 * Sandesh Android Main Activity written in Kotlin.
 * Houses the Capacitor WebView bridge, initializes native status reaction plugins,
 * and configures edge-to-edge Android window insets.
 */
class MainActivity : BridgeActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        // Register custom native Kotlin plugins with Capacitor Bridge
        registerPlugin(StatusReactionPlugin::class.java)
        registerPlugin(SandeshNativePlugin::class.java)

        super.onCreate(savedInstanceState)

        // Modern edge-to-edge display with custom system bar styling
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val insetsController = WindowInsetsControllerCompat(window, window.decorView)
        insetsController.isAppearanceLightStatusBars = false
        insetsController.isAppearanceLightNavigationBars = false
    }
}
