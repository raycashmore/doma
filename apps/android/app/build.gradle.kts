import org.gradle.api.tasks.testing.logging.TestExceptionFormat
import java.util.Properties

plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.plugin.compose")
  id("org.jetbrains.kotlin.plugin.serialization")
}

val localProperties = Properties().apply {
  val file = rootProject.file("local.properties")
  if (file.exists()) {
    file.inputStream().use(::load)
  }
}

fun clientConfig(name: String): String =
  providers.gradleProperty(name).orNull ?: localProperties.getProperty(name).orEmpty()

android {
  namespace = "com.doma.widget"
  compileSdk = 37

  sourceSets["main"].kotlin.directories.add(
    rootProject.file("../../packages/tokens/generated/android").absolutePath,
  )

  defaultConfig {
    applicationId = "com.doma.app"
    minSdk = 26
    targetSdk = 37
    // scripts/release-apk.sh passes a rising version code, so each signed build installs over the last.
    versionCode = clientConfig("domaVersionCode").toIntOrNull() ?: 1
    versionName = "0.2.0"

    testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    buildConfigField("String", "DOMA_CONVEX_URL", "\"${clientConfig("domaConvexUrl")}\"")
    buildConfigField("String", "DOMA_CLERK_PUBLISHABLE_KEY", "\"${clientConfig("domaClerkPublishableKey")}\"")
    buildConfigField("String", "DOMA_BUDGET_URL", "\"${clientConfig("domaBudgetUrl")}\"")
    buildConfigField("String", "DOMA_FIREBASE_APPLICATION_ID", "\"${clientConfig("domaFirebaseApplicationId")}\"")
    buildConfigField("String", "DOMA_FIREBASE_PROJECT_ID", "\"${clientConfig("domaFirebaseProjectId")}\"")
    buildConfigField("String", "DOMA_FIREBASE_API_KEY", "\"${clientConfig("domaFirebaseApiKey")}\"")
    buildConfigField("String", "DOMA_FIREBASE_SENDER_ID", "\"${clientConfig("domaFirebaseSenderId")}\"")
  }

  val releaseStoreFile = clientConfig("domaReleaseStoreFile")
  signingConfigs {
    if (releaseStoreFile.isNotBlank()) {
      create("release") {
        storeFile = file(releaseStoreFile)
        storePassword = clientConfig("domaReleaseStorePassword")
        keyAlias = clientConfig("domaReleaseKeyAlias")
        keyPassword = clientConfig("domaReleaseKeyPassword")
      }
    }
  }

  buildTypes {
    debug {
      // scripts/local-gradle.sh sets this, so a local-backend build installs beside a signed-in one.
      applicationIdSuffix = clientConfig("domaDebugIdSuffix").ifBlank { null }
    }
    release {
      // Unsigned unless local.properties names a release key; scripts/release-apk.sh supplies its password.
      signingConfig = signingConfigs.findByName("release")
    }
  }

  buildFeatures {
    buildConfig = true
    compose = true
  }

  lint {
    warningsAsErrors = true
    // Update notices, which change without a change here.
    disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion")
    // Attributes older phones ignore, and KTX style.
    disable += setOf("UnusedAttribute", "UseKtx")
    // Wrong here: data_extraction_rules.xml excludes everything and backup is off, and the receiver is not exported.
    disable += setOf("DataExtractionRules", "UnsafeProtectedBroadcastReceiver")
  }

  testOptions {
    unitTests {
      isIncludeAndroidResources = true
      all {
        // Names each failed test in a quiet build too, as `pnpm gate:android` runs.
        it.testLogging.quiet { events("failed"); exceptionFormat = TestExceptionFormat.FULL }
        it.inputs.file(rootProject.file("../../packages/convex/fixtures/noticeTextCases.json"))
        it.jvmArgs(
          "--add-opens=java.base/java.lang=ALL-UNNAMED",
          "--add-opens=java.base/java.util=ALL-UNNAMED",
          "--add-opens=java.base/java.io=ALL-UNNAMED",
          "--add-opens=java.base/java.net=ALL-UNNAMED",
          "--add-opens=java.base/java.security=ALL-UNNAMED",
          "--add-opens=java.base/java.text=ALL-UNNAMED",
          "--add-opens=java.base/jdk.internal.access=ALL-UNNAMED",
          "--add-opens=java.desktop/java.awt.font=ALL-UNNAMED",
          "--add-opens=jdk.compiler/com.sun.tools.javac.api=ALL-UNNAMED",
        )
      }
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

dependencies {
  implementation("androidx.core:core-ktx:1.16.0")
  implementation(platform("androidx.compose:compose-bom:2026.06.01"))
  implementation("androidx.compose.material3:material3")
  implementation("androidx.compose.material:material-icons-core")
  implementation("androidx.activity:activity-compose:1.10.1")
  implementation("androidx.lifecycle:lifecycle-runtime-compose:2.10.0")
  implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.10.0")
  implementation("androidx.navigation:navigation-compose:2.9.4")
  implementation("androidx.appcompat:appcompat:1.7.1")
  implementation("androidx.browser:browser:1.10.0")
  implementation("androidx.glance:glance-appwidget:1.1.1")
  implementation("androidx.work:work-runtime-ktx:2.10.1")
  implementation("sh.calvin.reorderable:reorderable:3.1.0")
  implementation("com.clerk:clerk-android-api:1.5.1")
  implementation("dev.convex:android-convexmobile:0.9.0")
  implementation("com.google.firebase:firebase-messaging:24.1.2")
  implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.10.0")
  debugImplementation("androidx.compose.ui:ui-test-manifest")
  testImplementation(platform("androidx.compose:compose-bom:2026.06.01"))
  testImplementation("androidx.compose.ui:ui-test-junit4")
  testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")
  testImplementation("junit:junit:4.13.2")
  testImplementation("androidx.glance:glance-testing:1.1.1")
  testImplementation("androidx.glance:glance-appwidget-testing:1.1.1")
  testImplementation("org.robolectric:robolectric:4.15.1")
  androidTestImplementation("androidx.test:runner:1.6.2")
  androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
