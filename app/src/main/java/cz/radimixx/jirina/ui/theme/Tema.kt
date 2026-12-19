package cz.radimixx.jirina.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** Teplé barvy české hospody a babiččiny kuchyně. */
object Barvy {
    val Krem = Color(0xFFFFF4E0)
    val KremTmavsi = Color(0xFFFBE3BE)
    val Drevo = Color(0xFF6D4C41)
    val DrevoTmave = Color(0xFF4E342E)
    val DrevoSvetle = Color(0xFFA1887F)
    val Cervena = Color(0xFFC62828)
    val Horcice = Color(0xFFF9A825)
    val Zelena = Color(0xFF2E7D32)
    val ZelenaSvetla = Color(0xFFC8E6C9)
    val Oranzova = Color(0xFFEF6C00)
    val Uhel = Color(0xFF37474F)
    val Modra = Color(0xFF1565C0)
    val Bila = Color(0xFFFFFFFF)
}

private val schema = lightColorScheme(
    primary = Barvy.Cervena,
    onPrimary = Barvy.Bila,
    secondary = Barvy.Horcice,
    onSecondary = Barvy.DrevoTmave,
    tertiary = Barvy.Zelena,
    background = Barvy.Krem,
    onBackground = Barvy.DrevoTmave,
    surface = Barvy.Bila,
    onSurface = Barvy.DrevoTmave,
    surfaceVariant = Barvy.KremTmavsi,
    onSurfaceVariant = Barvy.Drevo
)

@Composable
fun JirinaTema(obsah: @Composable () -> Unit) {
    MaterialTheme(colorScheme = schema, content = obsah)
}
