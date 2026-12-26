package com.doma.widget

import android.app.Application
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.clerk.api.Clerk
import com.doma.app.Saves
import com.doma.app.home.ConvexHomeClient
import com.doma.app.home.HomeClient
import com.doma.app.lists.Categorisations
import com.doma.app.lists.ConvexListsClient
import com.doma.app.lists.HeldCompletions
import com.doma.app.lists.HeldDeletions
import com.doma.app.lists.HeldOrders
import com.doma.app.lists.ListsClient
import com.doma.app.lists.ListsPlace
import com.google.firebase.FirebaseApp
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.transformLatest
import kotlinx.coroutines.launch

class DomaApplication : Application() {
    lateinit var configuration: DomaConfiguration
        private set

    lateinit var widgetStateStore: WidgetStateStore
        private set

    /** For work that must finish after the screen that started it closes. */
    val backgroundScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    val deviceLogin by lazy {
        DomaDeviceLogin(DeviceCredentialStore(this), ConvexDeviceLoginTransport(convexHttp))
    }

    val account by lazy { DomaAccount(this, deviceLogin, convexHttp) }

    val signIn by lazy { DomaSignIn(account) }

    /** A login the server refused still owes this phone a clear-out, which the widget refresh does. */
    val convexClient by lazy {
        DomaConvexClient.create(configuration, deviceLogin, onRejected = {
            // Not left to the refresh, which may run after someone else has signed in.
            listsPlace.clear()
            WidgetRefreshWork.enqueueNow(this)
        })
    }

    val listsClient: ListsClient by lazy { ConvexListsClient(this, convexClient) }

    val homeClient: HomeClient by lazy { ConvexHomeClient(this, convexClient) }

    val saves by lazy { Saves(backgroundScope, deviceLogin::session) }

    /** Outlives a list's screen, as its saves do, so reopening the list shows the same ticks. */
    val heldCompletions by lazy { HeldCompletions(CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)) }

    val heldDeletions by lazy { HeldDeletions(CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)) }

    val heldOrders by lazy { HeldOrders(CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)) }

    val categorisations by lazy {
        Categorisations(CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate), deviceLogin::session)
    }

    val listsPlace by lazy { ListsPlace(this) }

    /** What a widget asked for. It waits here until the app can show it, which may be after signing in. */
    val linkToOpen = MutableStateFlow<DomaLink?>(null)

    /** The noticeboard card a link asked for, until Home opens it or finds it gone. */
    val cardToOpen = MutableStateFlow<String?>(null)

    /** True once the live connection has been down for long enough to mention. */
    @OptIn(ExperimentalCoroutinesApi::class)
    val isOffline: Flow<Boolean> by lazy {
        listsClient.isConnected.distinctUntilChanged().transformLatest { isConnected ->
            if (!isConnected) delay(OFFLINE_NOTICE_DELAY_MS)
            emit(!isConnected)
        }
    }

    private val convexHttp by lazy { DomaConvexHttp(configuration.convexUrl) }

    val widgetSnapshotRepository by lazy { WidgetSnapshotRepository(this) }

    val homeWidgetRepository by lazy { HomeWidgetRepository(this) }

    val widgetRefreshCoordinator by lazy { WidgetRefreshCoordinator(this) }

    /** Outlives the screen, so closing the app does not leave it half signed out. */
    fun signOut() {
        cardToOpen.value = null
        backgroundScope.launch(Dispatchers.Main) { account.signOut() }
    }

    override fun onCreate() {
        super.onCreate()

        configuration = DomaConfiguration.fromBuildConfig()
        widgetStateStore = WidgetStateStore(this)

        if (configuration.isConfigured) {
            Clerk.initialize(this, publishableKey = configuration.clerkPublishableKey)
        }

        if (configuration.firebase.isConfigured) {
            FirebaseApp.initializeApp(this, configuration.firebase.firebaseOptions())
        }

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            WIDGET_REFRESH_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<WidgetRefreshWorker>(15, TimeUnit.MINUTES).build(),
        )
    }

    private companion object {
        const val OFFLINE_NOTICE_DELAY_MS = 3_000L
        const val WIDGET_REFRESH_WORK_NAME = "doma-widget-refresh"
    }
}
