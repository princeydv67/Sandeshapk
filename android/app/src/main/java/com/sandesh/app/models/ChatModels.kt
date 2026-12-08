package com.sandesh.app.models

/**
 * Message type enum.
 */
enum class MessageType {
    TEXT,
    IMAGE,
    FILE,
    VOICE
}

/**
 * Chat conversation type.
 */
enum class ChatType {
    PRIVATE,
    GROUP,
    COMMUNITY
}

/**
 * Kotlin data class for Sandesh Chat Message.
 */
data class ChatMessage(
    val id: String = "",
    val chatId: String = "",
    val senderId: String = "",
    val senderName: String = "",
    val text: String = "",
    val timestamp: Long = System.currentTimeMillis(),
    val type: MessageType = MessageType.TEXT,
    val mediaUrl: String? = null,
    val fileName: String? = null,
    val readBy: List<String> = emptyList(),
    val starredBy: List<String> = emptyList(),
    val isEdited: Boolean = false,
    val reactions: Map<String, List<String>> = emptyMap() // Emoji -> List of User IDs
) {
    fun hasReactionFrom(userId: String): Boolean {
        return reactions.values.any { it.contains(userId) }
    }
}

/**
 * Kotlin data class for Sandesh Chat conversation.
 */
data class ChatSummary(
    val id: String = "",
    val participants: List<String> = emptyList(),
    val lastMessage: String? = null,
    val lastMessageAt: Long = 0L,
    val type: ChatType = ChatType.PRIVATE,
    val groupName: String? = null,
    val description: String? = null,
    val unreadCount: Map<String, Int> = emptyMap(),
    val pinnedBy: List<String> = emptyList(),
    val favoriteBy: List<String> = emptyList()
)
