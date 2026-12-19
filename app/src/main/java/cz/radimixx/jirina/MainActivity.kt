package cz.radimixx.jirina

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import cz.radimixx.jirina.ui.HerniViewModel
import cz.radimixx.jirina.ui.HraObrazovka
import cz.radimixx.jirina.ui.KucharkaObrazovka
import cz.radimixx.jirina.ui.MenuObrazovka
import cz.radimixx.jirina.ui.NastaveniObrazovka
import cz.radimixx.jirina.ui.ObchodObrazovka
import cz.radimixx.jirina.ui.Obrazovka
import cz.radimixx.jirina.ui.VyberDneObrazovka
import cz.radimixx.jirina.ui.pozadiUbrus
import cz.radimixx.jirina.ui.theme.Barvy
import cz.radimixx.jirina.ui.theme.JirinaTema

class MainActivity : ComponentActivity() {

    private val vm: HerniViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // Během hraní nezhasínat displej.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Při odchodu z aplikace hru automaticky pozastavíme.
        lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStop(owner: LifecycleOwner) {
                if (vm.obrazovka == Obrazovka.HRA) vm.nastavPauzu(true)
            }
        })

        setContent {
            JirinaTema {
                val snackbar = remember { SnackbarHostState() }
                val zprava = vm.zprava
                LaunchedEffect(zprava) {
                    if (zprava != null) {
                        snackbar.showSnackbar(zprava)
                        vm.zpravaZobrazena()
                    }
                }
                Box(Modifier.fillMaxSize().background(pozadiUbrus)) {
                    if (!vm.nacteno) {
                        CircularProgressIndicator(Modifier.align(Alignment.Center), color = Barvy.Cervena)
                    } else {
                        when (vm.obrazovka) {
                            Obrazovka.MENU -> MenuObrazovka(vm)
                            Obrazovka.HRA -> HraObrazovka(vm)
                            Obrazovka.VYBER_DNE -> VyberDneObrazovka(vm)
                            Obrazovka.OBCHOD -> ObchodObrazovka(vm)
                            Obrazovka.KUCHARKA -> KucharkaObrazovka(vm)
                            Obrazovka.NASTAVENI -> NastaveniObrazovka(vm)
                        }
                    }
                    SnackbarHost(
                        snackbar,
                        Modifier
                            .align(Alignment.BottomCenter)
                            .navigationBarsPadding()
                            .padding(12.dp)
                    )
                }
            }
        }
    }
}
