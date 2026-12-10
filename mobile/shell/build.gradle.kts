plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Voxlin Mobile: WebView + embedded Node (nodejs-mobile) running the real launcher core (mobile/host).
// libnode comes from CI: -PlibnodeDir=<dir with bin/<abi>/libnode.so and include/node/node.h>.
val libnodeDir: String? = (project.findProperty("libnodeDir") as String?) ?: System.getenv("LIBNODE_DIR")
val stage = layout.buildDirectory.dir("staged-assets")

val stageAssets by tasks.registering(Copy::class) {
    into(stage)
    from("../../launcher/src/renderer") { into("www") }
    from("../../launcher/src/main") { into("node/launcher/src/main") }
    from("../../launcher/package.json") { into("node/launcher") }
    from("../host") { into("node/mobile/host"); exclude("**/node_modules/**") }
}

android {
    namespace = "app.voxlin.shell"
    compileSdk = 34
    defaultConfig {
        applicationId = "app.voxlin.mobile"
        minSdk = 26
        targetSdk = 34
        versionCode = (System.getenv("VOX_VCODE") ?: "1").toInt()
        versionName = System.getenv("VOX_VNAME") ?: "0.1.0"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
        if (libnodeDir != null) externalNativeBuild { cmake { arguments += listOf("-DLIBNODE_DIR=$libnodeDir", "-DANDROID_STL=c++_shared") } }
    }
    val ks = System.getenv("VOX_KEYSTORE")
    signingConfigs {
        if (ks != null && file(ks).exists()) create("vox") {
            storeFile = file(ks); storePassword = System.getenv("VOX_KS_PASS")
            keyAlias = System.getenv("VOX_KEY_ALIAS"); keyPassword = System.getenv("VOX_KEY_PASS")
        }
    }
    buildTypes { debug { signingConfigs.findByName("vox")?.let { signingConfig = it } } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    sourceSets { getByName("main") {
        assets.srcDir(stage)
        if (libnodeDir != null) jniLibs.srcDir("$libnodeDir/bin")
    } }
    if (libnodeDir != null) externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt") } }
    packaging { jniLibs { useLegacyPackaging = true } }
}
tasks.matching { it.name.startsWith("merge") && it.name.endsWith("Assets") }.configureEach { dependsOn(stageAssets) }
