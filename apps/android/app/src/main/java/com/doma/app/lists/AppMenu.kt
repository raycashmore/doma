package com.doma.app.lists

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.annotation.RequiresApi
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.doma.widget.HomeWidgetAlarms

/** Settings that belong to the app rather than to a list. */
@Composable
fun AppMenu(onSignOut: () -> Unit) {
    var isOpen by remember { mutableStateOf(false) }
    var isExplainingTiming by rememberSaveable { mutableStateOf(false) }
    val context = LocalContext.current
    Box {
        IconButton(onClick = { isOpen = true }) { Icon(Icons.Default.MoreVert, contentDescription = "More") }
        DropdownMenu(expanded = isOpen, onDismissRequest = { isOpen = false }) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !HomeWidgetAlarms.canScheduleExact(context)) {
                DropdownMenuItem(
                    text = { Text("Home widget timing") },
                    onClick = {
                        isOpen = false
                        isExplainingTiming = true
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
    if (isExplainingTiming && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        HomeWidgetTimingDialog(onClose = { isExplainingTiming = false })
    }
}

/** Why the Home widget wants the Alarms & reminders permission, before Android's bare settings page. */
@RequiresApi(Build.VERSION_CODES.S)
@Composable
private fun HomeWidgetTimingDialog(onClose: () -> Unit) {
    val context = LocalContext.current
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text("Home widget timing") },
        text = {
            Text(
                "While your phone is idle, Android can update the Home widget a few minutes late, so an event may still " +
                    "show as next after it starts. Allowing alarms and reminders for Doma fixes that. Doma never sounds an alarm.",
            )
        },
        confirmButton = {
            TextButton(onClick = {
                onClose()
                context.startActivity(
                    Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")),
                )
            }) { Text("Open settings") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Not now") } },
    )
}
