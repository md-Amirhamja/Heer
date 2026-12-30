import java.util.Properties

plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }

// The signing key is never in this repository. Without it you get a normal test build.
val signing = Properties().apply { val f = System.getenv("HEER_SIGNING")?.let(::File); if (f?.exists() == true) f.inputStream().use(::load) }

android {
    namespace = "com.amir.heer"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.amir.heer"
        minSdk = 26
        targetSdk = 35
        versionCode = 15
        (findProperty("code") as String?)?.let { versionCode = it.toInt() } // only for testing updates
        versionName = "1.3.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        ndk { abiFilters += (findProperty("abis") as String? ?: "arm64-v8a").split(",") }
    }
    signingConfigs { if (signing.isNotEmpty()) create("heer") { storeFile = File(signing.getProperty("file")); storePassword = signing.getProperty("password"); keyAlias = "heer"; keyPassword = signing.getProperty("password") } }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.findByName("heer") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    buildFeatures { buildConfig = true }
    androidResources { noCompress += listOf("onnx") }
    packaging { jniLibs { useLegacyPackaging = true; pickFirsts += "**/libonnxruntime.so"; excludes += listOf("lib/armeabi-v7a/libLiteRt*.so", "lib/armeabi-v7a/liblitert_jni.so", "**/libsherpa-onnx-c-api.so", "**/libsherpa-onnx-cxx-api.so") } }
    lint { checkReleaseBuilds = false }
}
kotlin { jvmToolchain(21); compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core:1.13.1")
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.21.0") // the offline brain
    implementation("com.github.k2-fsa:sherpa-onnx:1.12.20")               // private hearing
    implementation("com.microsoft.onnxruntime:onnxruntime-android:1.17.1")  // hears "Hey Heer"; the same version as inside sherpa-onnx
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
}
