# Most pro JavaScript se volá reflexí z WebView – nesmí se přejmenovat.
-keepclassmembers class cz.radimixx.jirina.MainActivity$Most {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
