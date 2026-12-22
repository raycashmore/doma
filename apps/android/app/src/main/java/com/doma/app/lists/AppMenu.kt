package com.doma.app.lists

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.doma.widget.HomeWidgetAlarms

/** Settings that belong to the app rather than to a list. */
@Composable
fun AppMenu(onSignOut: () -> Unit) {
    var isOpen by remember { mutableStateOf(false) }
    val context = LocalContext.current
    Box {
        IconButton(onClick = { isOpen = true }) { Icon(Icons.Default.MoreVert, contentDescription = "More") }
        DropdownMenu(expanded = isOpen, onDismissRequest = { isOpen = false }) {
            // Alarms & reminders, which lets the Home widget show what's next on time.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !HomeWidgetAlarms.canScheduleExact(context)) {
                DropdownMenuItem(
                    text = { Text("Keep the Home widget on time") },
                    onClick = {
                        isOpen = false
                        context.startActivity(
                            Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")),
                        )
                    },
                )
            }
            DropdownMenuItem(
                text = { Text("Sign out") },
                onClick = {
                    isOpen = false
                    onSignOut()
                },
            )
        }
    }
}
