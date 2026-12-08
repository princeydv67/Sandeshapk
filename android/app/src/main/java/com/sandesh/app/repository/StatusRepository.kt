package com.sandesh.app.repository

import com.sandesh.app.models.StatusContentType
import com.sandesh.app.models.StatusPost
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Kotlin Repository managing Status Posts, Viewers, and Emoji Reactions.
 * Provides observable state flow for real-time status updates and reaction toggles.
 */
class StatusRepository private constructor() {

    private val _statusPosts = MutableStateFlow<List<StatusPost>>(emptyList())
    val statusPosts: StateFlow<List<StatusPost>> = _statusPosts.asStateFlow()

    companion object {
        @Volatile
        private var instance: StatusRepository? = null

        fun getInstance(): StatusRepository {
            return instance ?: synchronized(this) {
                instance ?: StatusRepository().also { instance = it }
            }
        }

        // WhatsApp standard quick status reactions
        val QUICK_EMOJI_REACTIONS = listOf("❤️", "😂", "😮", "😢", "🙏", "👏")
    }

    /**
     * Toggles an emoji reaction from a user on a specific status post.
     */
    fun toggleReaction(statusId: String, userId: String, emoji: String) {
        val currentList = _statusPosts.value
        val updatedList = currentList.map { post ->
            if (post.id == statusId) {
                post.withToggledReaction(userId, emoji)
            } else {
                post
            }
        }
        _statusPosts.value = updatedList
    }

    /**
     * Marks a status as viewed by a user.
     */
    fun markAsViewed(statusId: String, viewerId: String) {
        val currentList = _statusPosts.value
        val updatedList = currentList.map { post ->
            if (post.id == statusId && !post.viewers.contains(viewerId)) {
                post.copy(viewers = post.viewers + viewerId)
            } else {
                post
            }
        }
        _statusPosts.value = updatedList
    }

    /**
     * Adds a new status post.
     */
    fun postStatus(
        userId: String,
        userName: String,
        content: String,
        type: StatusContentType = StatusContentType.TEXT,
        avatar: String? = null
    ): StatusPost {
        val newPost = StatusPost(
            id = "status_${System.currentTimeMillis()}_${userId.take(4)}",
            userId = userId,
            userName = userName,
            userAvatar = avatar,
            content = content,
            type = type,
            createdAt = System.currentTimeMillis(),
            expiresAt = System.currentTimeMillis() + 24 * 60 * 60 * 1000
        )
        _statusPosts.value = listOf(newPost) + _statusPosts.value
        return newPost
    }

    /**
     * Cleans up expired status posts (> 24 hours).
     */
    fun purgeExpiredStatuses() {
        val now = System.currentTimeMillis()
        _statusPosts.value = _statusPosts.value.filter { it.expiresAt > now }
    }
}
