package cz.radimixx.jirina.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.radimixx.jirina.ui.theme.Barvy

/** Čitelný progress bar s vlastní barvou. */
@Composable
fun Ukazatel(
    hodnota: Float,
    barva: Color,
    modifier: Modifier = Modifier,
    vyska: Dp = 8.dp,
    pozadi: Color = Color(0x33000000)
) {
    Box(
        modifier
            .fillMaxWidth()
            .height(vyska)
            .clip(RoundedCornerShape(50))
            .background(pozadi)
    ) {
        Box(
            Modifier
                .fillMaxHeight()
                .fillMaxWidth(hodnota.coerceIn(0f, 1f))
                .clip(RoundedCornerShape(50))
                .background(barva)
        )
    }
}

/** Velké hlavní tlačítko v hospodském stylu. */
@Composable
fun VelkeTlacitko(
    text: String,
    modifier: Modifier = Modifier,
    barva: Color = Barvy.Cervena,
    povoleno: Boolean = true,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = povoleno,
        modifier = modifier.fillMaxWidth().height(54.dp),
        shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = barva, contentColor = Barvy.Bila)
    ) {
        Text(text, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

/** Kostkovaný „ubrus“ jako pozadí obrazovek. */
val pozadiUbrus: Brush = Brush.verticalGradient(listOf(Barvy.Krem, Barvy.KremTmavsi))

/** Rámec podobrazovky: hlavička se zpět a obsah. */
@Composable
fun RamecObrazovky(
    nadpis: String,
    onZpet: () -> Unit,
    vpravo: @Composable () -> Unit = {},
    obsah: @Composable ColumnScope.() -> Unit
) {
    Column(
        Modifier
            .fillMaxSize()
            .background(pozadiUbrus)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .background(Barvy.Drevo)
                .padding(horizontal = 4.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = onZpet) { Text("⬅ Zpět", color = Barvy.Bila, fontSize = 16.sp) }
            Spacer(Modifier.width(4.dp))
            Text(
                nadpis,
                color = Barvy.Bila,
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.weight(1f)
            )
            vpravo()
        }
        obsah()
    }
}

@Composable
fun NadpisSekce(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier = modifier.padding(top = 10.dp, bottom = 4.dp),
        fontWeight = FontWeight.Bold,
        fontSize = 15.sp,
        color = Barvy.DrevoTmave
    )
}

fun formatCas(sekundy: Float): String {
    val s = sekundy.coerceAtLeast(0f).toInt()
    return "%d:%02d".format(s / 60, s % 60)
}

fun hvezdyText(pocet: Int): String = "⭐".repeat(pocet) + "☆".repeat((3 - pocet).coerceAtLeast(0))
