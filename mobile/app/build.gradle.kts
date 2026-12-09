plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.voxlin.mobile"
    compileSdk = 34
    defaultConfig {
        applicationId = "app.voxlin.mobile"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("VOX_VCODE") ?: "1").toInt()
        versionName = System.getenv("VOX_VNAME") ?: "0.1.0"
    }
    // A stable signing key (so updates install over each other) comes from CI secrets; without them the APK is signed with a throw-away debug key.
    val ks = System.getenv("VOX_KEYSTORE")
    signingConfigs {
        if (ks != null && file(ks).exists()) {
            create("vox") {
                storeFile = file(ks)
                storePassword = System.getenv("VOX_KS_PASS")
                keyAlias = System.getenv("VOX_KEY_ALIAS")
                keyPassword = System.getenv("VOX_KEY_PASS")
            }
        }
    }
    buildTypes {
        debug { signingConfigs.findByName("vox")?.let { signingConfig = it } }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
    // The shared, unit-tested core (plain Java) is compiled into the app as is.
    sourceSets { getByName("main") { java.srcDir("../core/src") } }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.09.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.2")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("io.coil-kt:coil-compose:2.7.0")
}
