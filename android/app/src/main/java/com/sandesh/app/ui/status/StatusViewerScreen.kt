package com.sandesh.app.ui.status

import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sandesh.app.models.StatusPost
import kotlinx.coroutines.delay

/**
 * Full-screen Status Story Viewer Screen in Kotlin / Jetpack Compose.
 * Features:
 * - Segmented story progress indicator
 * - Touch-and-hold to pause story
 * - Tap left / right to navigate stories
 * - Bottom reply & quick emoji reaction tray
 * - Real-time reactions count display
 */
@Composable
fun StatusViewerScreen(
    posts: List<StatusPost>,
    initialIndex: Int = 0,
    currentUserId: String,
    onClose: () -> Unit,
    onReact: (statusId: String, emoji: String) -> Unit,
    modifier: Modifier = Modifier
) {
    if (posts.isEmpty()) {
        LaunchedEffect(Unit) { onClose() }
        return
    }

    var currentIndex by remember { mutableIntStateOf(initialIndex) }
    val currentPost = posts.getOrElse(currentIndex) { posts[0] }
    var isPaused by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0f) }
    var showReactionPicker by remember { mutableStateOf(false) }

    // Story 5-second progress ticker
    LaunchedEffect(currentIndex, isPaused) {
        if (!isPaused) {
            val stepTime = 50L
            val totalSteps = 5000L / stepTime
            while (progress < 1f) {
                delay(stepTime)
                progress += 1f / totalSteps
            }
            if (currentIndex < posts.size - 1) {
                currentIndex++
                progress = 0f
            } else {
                onClose()
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Color.Black)
            .pointerInput(Unit) {
                detectTapGestures(
                    onPress = {
                        isPaused = true
                        tryAwaitRelease()
                        isPaused = false
                    },
                    onTap = { offset ->
                        if (offset.x < size.width * 0.35f) {
                            // Tap left: previous story
                            if (currentIndex > 0) {
                                currentIndex--
                                progress = 0f
                            }
                        } else if (offset.x > size.width * 0.65f) {
                            // Tap right: next story
                            if (currentIndex < posts.size - 1) {
                                currentIndex++
                                progress = 0f
                            } else {
                                onClose()
                            }
                        }
                    }
                )
            }
    ) {
        // Status Content Display (Text or Image)
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = currentPost.content,
                color = Color.White,
                fontSize = 22.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .padding(32.dp)
                    .fillMaxWidth()
            )
        }

        // Top Header: Progress Bars & User Metadata
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Color.Black.copy(alpha = 0.7f), Color.Transparent)
                    )
                )
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            // Segmented Progress Bars
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                posts.forEachIndexed { index, _ ->
                    val segmentProgress = when {
                        index < currentIndex -> 1f
                        index == currentIndex -> progress
                        else -> 0f
                    }
                    LinearProgressIndicator(
                        progress = { segmentProgress },
                        modifier = Modifier
                            .weight(1f)
                            .height(2.5.dp)
                            .clip(RoundedCornerShape(2.dp)),
                        color = Color.White,
                        trackColor = Color.White.copy(alpha = 0.3f),
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Author Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF00A884)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = currentPost.userName.take(1).uppercase(),
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                }

                Spacer(modifier = Modifier.width(10.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = currentPost.userName,
                        color = Color.White,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 15.sp
                    )
                    Text(
                        text = "Status update",
                        color = Color(0xFFD1D7DB),
                        fontSize = 12.sp
                    )
                }

                // Close Button
                IconButton(onClick = onClose) {
                    Text(text = "✕", color = Color.White, fontSize = 20.sp)
                }
            }
        }

        // Bottom Controls: Emoji Reactions & Reply Input
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Color.Transparent, Color.Black.copy(alpha = 0.85f))
                    )
                )
                .navigationBarsPadding()
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Floating Reaction Picker Bar
            StatusReactionPicker(
                visible = showReactionPicker,
                onEmojiSelected = { emoji ->
                    onReact(currentPost.id, emoji)
                    showReactionPicker = false
                },
                onOpenFullPicker = {
                    // Triggers extended emoji sheet
                },
                modifier = Modifier.padding(bottom = 12.dp)
            )

            // Current Active Reactions Pill (if any)
            if (currentPost.reactions.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .padding(bottom = 12.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFF202C33).copy(alpha = 0.8f))
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    currentPost.reactions.forEach { (emoji, users) ->
                        Text(
                            text = "$emoji ${users.size}",
                            color = Color.White,
                            fontSize = 13.sp
                        )
                    }
                }
            }

            // Reply & Reaction Button Bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Reply Button / Input placeholder
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .clip(RoundedCornerShape(24.dp))
                        .background(Color(0xFF202C33).copy(alpha = 0.9f))
                        .clickable { showReactionPicker = !showReactionPicker }
                        .padding(horizontal = 16.dp),
                    contentAlignment = Alignment.CenterStart
                ) {
                    Text(
                        text = "Reply or react...",
                        color = Color(0xFF8696A0),
                        fontSize = 14.sp
                    )
                }

                // Quick Reaction Launcher Button
                Button(
                    onClick = { showReactionPicker = !showReactionPicker },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF00A884)
                    ),
                    modifier = Modifier.size(48.dp),
                    contentPadding = PaddingValues(0.dp)
                ) {
                    Text(
                        text = currentPost.getUserReaction(currentUserId) ?: "❤️",
                        fontSize = 20.sp
                    )
                }
            }
        }
    }
}
