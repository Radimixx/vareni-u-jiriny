package cz.radimixx.jirina.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.radimixx.jirina.data.Katalog
import cz.radimixx.jirina.data.Obchod
import cz.radimixx.jirina.ui.theme.Barvy

// ---------------------------------------------------------------- hlavní menu

@Composable
fun MenuObrazovka(vm: HerniViewModel) {
    val p = vm.postup
    var napoveda by remember { mutableStateOf(false) }
    val kyvani by rememberInfiniteTransition(label = "kyv").animateFloat(
        initialValue = -6f, targetValue = 6f,
        animationSpec = infiniteRepeatable(tween(1400), RepeatMode.Reverse), label = "kyvJirina"
    )

    Column(
        Modifier
            .fillMaxSize()
            .background(pozadiUbrus)
            .statusBarsPadding()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(12.dp))
        Text("👩‍🍳", fontSize = 84.sp, modifier = Modifier.rotate(kyvani))
        Text("Vaření u Jiřiny", fontSize = 34.sp, fontWeight = FontWeight.Black, color = Barvy.Cervena)
        Text("Česká kuchyně na čas – svíčková, řízek, kulajda a spol.", fontSize = 14.sp,
            color = Barvy.Drevo, textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))

        Card(
            colors = CardDefaults.cardColors(containerColor = Barvy.Bila),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                Statistika("💰", "${p.penize} Kč", Modifier.weight(1f))
                Statistika("📅", "Den ${p.dalsiDen}", Modifier.weight(1f))
                Statistika("⭐", "${p.hvezdCelkem}", Modifier.weight(1f))
                Statistika("🧯💪", "${p.deky} / ${p.rezervy}", Modifier.weight(1f))
            }
        }
        Spacer(Modifier.height(18.dp))

        VelkeTlacitko("▶ Hrát – den ${p.dalsiDen}", barva = Barvy.Zelena) { vm.spustitDen(p.dalsiDen) }
        Spacer(Modifier.height(10.dp))
        VelkeTlacitko("📅 Vybrat den", barva = Barvy.Horcice) { vm.prejdi(Obrazovka.VYBER_DNE) }
        Spacer(Modifier.height(10.dp))
        VelkeTlacitko("🛒 Obchod a vylepšení", barva = Barvy.Cervena) { vm.prejdi(Obrazovka.OBCHOD) }
        Spacer(Modifier.height(10.dp))
        VelkeTlacitko("📖 Jiřinina kuchařka", barva = Barvy.Drevo) { vm.prejdi(Obrazovka.KUCHARKA) }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            VelkeTlacitko("⚙️ Nastavení", Modifier.weight(1f), barva = Barvy.DrevoTmave) { vm.prejdi(Obrazovka.NASTAVENI) }
            VelkeTlacitko("❓ Jak hrát", Modifier.weight(1f), barva = Barvy.DrevoTmave) { napoveda = true }
        }

        if (p.uroven(Obchod.TROUBA) == 0 && p.dalsiDen >= 5) {
            Spacer(Modifier.height(14.dp))
            Text("Tip: Kup si troubu – odemkne svíčkovou na smetaně!", color = Barvy.Cervena,
                fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        }
        Spacer(Modifier.height(12.dp))
        Text("Obslouženo celkem: ${p.obslouzenoCelkem} hostů · vyděláno ${p.vydelanoCelkem} Kč",
            fontSize = 12.sp, color = Barvy.Drevo)
    }

    if (napoveda) {
        AlertDialog(
            onDismissRequest = { napoveda = false },
            confirmButton = { TextButton(onClick = { napoveda = false }) { Text("Jasně, jdu vařit!") } },
            title = { Text("Jak se vaří u Jiřiny") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        "1. Host si objedná jídlo – vidíš ho na kartě i se složkami.\n" +
                            "2. Klepni na surovinu ve spíži. Sama se položí na správnou stanici.\n" +
                            "3. 🔪 Prkénko: klepej, dokud není nakrájeno.\n" +
                            "4. 🍳 Plotýnka a ♨️ trouba vaří samy. Když je hotovo, klepni – jinak se to připálí!\n" +
                            "5. Hotové složky čekají na výdeji a pomalu chladnou.\n" +
                            "6. Když má host všechno připravené, jeho karta zezelená. Klepni na něj a obsluž ho.\n\n" +
                            "🧯 Hasicí deka zachrání spálené jídlo.\n" +
                            "💪 Jiřinina rezerva jednou za den zachrání kolo.\n" +
                            "Podržením vyhodíš věc ze stanice nebo z výdeje.\n" +
                            "Peníze utrácej v obchodě za lepší plotny, nože, troubu a dekorace."
                    )
                }
            }
        )
    }
}

@Composable
private fun Statistika(ikona: String, hodnota: String, modifier: Modifier = Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(ikona, fontSize = 20.sp)
        Text(hodnota, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Barvy.DrevoTmave)
    }
}

// ---------------------------------------------------------------- výběr dne

@Composable
fun VyberDneObrazovka(vm: HerniViewModel) {
    BackHandler { vm.prejdi(Obrazovka.MENU) }
    val p = vm.postup
    RamecObrazovky("Vybrat den", onZpet = { vm.prejdi(Obrazovka.MENU) }) {
        LazyColumn(
            Modifier.fillMaxSize().padding(horizontal = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item { Spacer(Modifier.height(4.dp)) }
            items((p.dalsiDen downTo 1).toList()) { den ->
                val hvezdy = p.hvezdy[den] ?: 0
                val novy = den == p.dalsiDen
                val recepty = p.receptyProDen(den)
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (novy) Barvy.ZelenaSvetla else Barvy.Bila)
                        .clickable { vm.spustitDen(den) }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Den $den" + if (novy) " – nový!" else "", fontWeight = FontWeight.Bold,
                            fontSize = 17.sp, color = Barvy.DrevoTmave)
                        Text(recepty.joinToString(" ") { it.emoji }, fontSize = 16.sp)
                    }
                    Text(if (novy) "▶" else hvezdyText(hvezdy), fontSize = 20.sp)
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

// ---------------------------------------------------------------- kuchařka

@Composable
fun KucharkaObrazovka(vm: HerniViewModel) {
    BackHandler { vm.prejdi(Obrazovka.MENU) }
    val p = vm.postup
    RamecObrazovky("Jiřinina kuchařka", onZpet = { vm.prejdi(Obrazovka.MENU) }) {
        LazyColumn(
            Modifier.fillMaxSize().padding(horizontal = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item { Spacer(Modifier.height(4.dp)) }
            items(Katalog.recepty) { r ->
                val odemceno = p.jeReceptOdemcen(r)
                val chybiTrouba = r.potrebujeTroubu && p.bonusy.mistTrouba == 0
                Card(
                    colors = CardDefaults.cardColors(containerColor = if (odemceno) Barvy.Bila else Color(0xFFE0D6CC)),
                    shape = RoundedCornerShape(16.dp)
                ) {
                    Column(Modifier.padding(14.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(if (odemceno) r.emoji else "🔒", fontSize = 34.sp)
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(r.nazev, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = Barvy.DrevoTmave)
                                Text("${r.cena} Kč · od dne ${r.odDne}", fontSize = 13.sp, color = Barvy.Drevo)
                            }
                        }
                        Text(r.popis, fontSize = 13.sp, color = Barvy.Drevo, modifier = Modifier.padding(vertical = 4.dp))
                        if (odemceno) {
                            r.slozky.forEach { id ->
                                val s = Katalog.surovina(id)
                                val postup = if (s.kroky.isEmpty()) "rovnou na výdej"
                                else s.kroky.joinToString(" → ") { "${it.stanice.emoji} ${it.popis}" }
                                Text("${s.emoji} ${s.nazev}: $postup", fontSize = 13.sp, color = Barvy.DrevoTmave)
                            }
                            if (chybiTrouba) {
                                Text("Potřebuješ troubu z obchodu!", color = Barvy.Cervena,
                                    fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            }
                        } else {
                            Text("Odemkne se v den ${r.odDne}.", color = Barvy.Cervena, fontSize = 13.sp)
                        }
                    }
                }
            }
            item {
                Box(Modifier.fillMaxWidth().padding(vertical = 12.dp), contentAlignment = Alignment.Center) {
                    Text("Dobrou chuť! 🍺", color = Barvy.Drevo)
                }
            }
        }
    }
}
