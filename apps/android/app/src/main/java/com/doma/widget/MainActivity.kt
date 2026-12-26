package com.doma.widget

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.doma.app.DomaApp

/** Stays in this package because launchers remember the app's icon by this name. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Light status bar icons in either mode, over the dark header.
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT))
        follow(DomaLink.launchedWith(intent, isRestored = savedInstanceState != null))
        setContent { DomaApp(application as DomaApplication) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        follow(DomaLink.of(intent))
    }

    /** A note saved or archived here shows on the Home widget at once; the server sends no signal for those. */
    override fun onStop() {
        super.onStop()
        val application = application as DomaApplication
        if (!isChangingConfigurations && application.deviceLogin.linked.value) WidgetRefreshWork.enqueueNow(application)
    }

    private fun follow(link: DomaLink?) {
        link?.let { (application as DomaApplication).linkToOpen.value = it }
    }
}
