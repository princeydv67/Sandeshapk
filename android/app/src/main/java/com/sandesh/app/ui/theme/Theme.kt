package com.sandesh.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Sandesh Brand Colors
val SandeshTealGreen = Color(0xFF00A884)
val SandeshDarkTeal = Color(0xFF008069)
val SandeshDarkBg = Color(0xFF111B21)
val SandeshDarkSurface = Color(0xFF202C33)
val SandeshDarkBubble = Color(0xFF005C4B)
val SandeshLightBg = Color(0xFFEFEAE2)
val SandeshLightSurface = Color(0xFFFFFFFF)

private val DarkColorScheme = darkColorScheme(
    primary = SandeshTealGreen,
    secondary = SandeshDarkTeal,
    background = SandeshDarkBg,
    surface = SandeshDarkSurface,
    onPrimary = Color.White,
    onSecondary = Color.White,
    onBackground = Color(0xFFE9EDEF),
    onSurface = Color(0xFFE9EDEF)
)

private val LightColorScheme = lightColorScheme(
    primary = SandeshDarkTeal,
    secondary = SandeshTealGreen,
    background = SandeshLightBg,
    surface = SandeshLightSurface,
    onPrimary = Color.White,
    onSecondary = Color.White,
    onBackground = Color(0xFF111B21),
    onSurface = Color(0xFF111B21)
)

@Composable
fun SandeshTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
