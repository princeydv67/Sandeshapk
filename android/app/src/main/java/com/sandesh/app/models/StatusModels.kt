package com.sandesh.app.models

/**
 * Type of content contained in a Sandesh status story.
 */
enum class StatusContentType {
    TEXT,
    IMAGE,
    VIDEO
}

/**
 * Model representing a reaction to a status story.
 * Corresponds to Map<emoji, List<userId>> in Firestore.
 */
data class StatusReaction(
    val emoji: String,
    val userIds: List<String> = emptyList(),
    val timestamp: Long = System.currentTimeMillis()
) {
    val count: Int get() = userIds.size
    fun hasUserReacted(userId: String): Boolean = userIds.contains(userId)
}

/**
 * Sandesh Status Post model in Kotlin.
 * Reflects the status schema stored in Firestore.
 */
data class StatusPost(
    val id: String = "",
    val userId: String = "",
    val userName: String = "",
    val userAvatar: String? = null,
    val content: String = "",
    val type: StatusContentType = StatusContentType.TEXT,
    val createdAt: Long = System.currentTimeMillis(),
    val expiresAt: Long = System.currentTimeMillis() + 24 * 60 * 60 * 1000, // 24h duration
    val viewers: List<String> = emptyList(),
    val reactions: Map<String, List<String>> = emptyMap() // Emoji -> List of User IDs
) {
    /**
     * Checks if the status has expired (> 24 hours).
     */
    val isExpired: Boolean get() = System.currentTimeMillis() > expiresAt

    /**
     * Returns total reaction count across all emojis.
     */
    val totalReactionCount: Int get() = reactions.values.sumOf { it.size }

    /**
     * Returns true if a specific user has reacted with any emoji.
     */
    fun hasUserReacted(userId: String): Boolean {
        return reactions.values.any { it.contains(userId) }
    }

    /**
     * Returns the emoji that a user selected, if any.
     */
    fun getUserReaction(userId: String): String? {
        return reactions.entries.firstOrNull { it.value.contains(userId) }?.key
    }

    /**
     * Creates a new copy with the user's reaction toggled or updated.
     */
    fun withToggledReaction(userId: String, emoji: String): StatusPost {
        val updatedMap = reactions.toMutableMap()
        val currentEmoji = getUserReaction(userId)

        if (currentEmoji == emoji) {
            // Remove the reaction
            val currentUsers = updatedMap[emoji]?.filter { it != userId } ?: emptyList()
            if (currentUsers.isEmpty()) {
                updatedMap.remove(emoji)
            } else {
                updatedMap[emoji] = currentUsers
            }
        } else {
            // Remove previous reaction if any
            if (currentEmoji != null) {
                val prevUsers = updatedMap[currentEmoji]?.filter { it != userId } ?: emptyList()
                if (prevUsers.isEmpty()) {
                    updatedMap.remove(currentEmoji)
                } else {
                    updatedMap[currentEmoji] = prevUsers
                }
            }
            // Add new emoji reaction
            val newUsers = (updatedMap[emoji] ?: emptyList()) + userId
            updatedMap[emoji] = newUsers
        }

        return this.copy(reactions = updatedMap)
    }
}
