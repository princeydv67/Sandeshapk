package com.sandesh.app.models

/**
 * Presence status enum for user online state.
 */
enum class PresenceStatus {
    ONLINE,
    AWAY,
    OFFLINE
}

/**
 * Kotlin data class for Sandesh User Profile.
 */
data class UserProfile(
    val uid: String = "",
    val email: String = "",
    val displayName: String = "",
    val photoURL: String = "",
    val status: String? = "Hey there! I am using Sandesh.",
    val lastSeen: Long? = null,
    val isOnline: Boolean = false,
    val presenceStatus: PresenceStatus = PresenceStatus.OFFLINE,
    val phoneNumber: String? = null,
    val isBot: Boolean = false
)
