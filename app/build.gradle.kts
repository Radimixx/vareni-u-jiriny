plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "cz.radimixx.jirina"
    compileSdk = 35

    defaultConfig {
        applicationId = "cz.radimixx.jirina"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "2.0-3D"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Testovací release podepsaný debug klíčem, aby šel rovnou nainstalovat.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    androidResources {
        // hra.js nekomprimovat zbytečně dvakrát
        noCompress += listOf("js")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
}
