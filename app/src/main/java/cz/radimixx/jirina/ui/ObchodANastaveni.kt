package cz.radimixx.jirina.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.radimixx.jirina.data.Obchod
import cz.radimixx.jirina.data.SekceObchodu
import cz.radimixx.jirina.data.Spotrebni
import cz.radimixx.jirina.data.Vylepseni
import cz.radimixx.jirina.ui.theme.Barvy

// ---------------------------------------------------------------- obchod

@Composable
fun ObchodObrazovka(vm: HerniViewModel) {
    BackHandler { vm.prejdi(Obrazovka.MENU) }
    val p = vm.postup
    RamecObrazovky(
        "Obchod",
        onZpet = { vm.prejdi(Obrazovka.MENU) },
        vpravo = {
            Text("💰 ${p.penize} Kč", color = Barvy.Horcice, fontWeight = FontWeight.Bold,
                fontSize = 18.sp, modifier = Modifier.padding(end = 12.dp))
        }
    ) {
        LazyColumn(
            Modifier.fillMaxSize().padding(horizontal = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            for (sekce in SekceObchodu.entries) {
                item { NadpisSekce(sekce.nazev) }
                if (sekce == SekceObchodu.ZACHRANA) {
                    items(Obchod.spotrebni) { s ->
                        val mam = if (s.id == Obchod.DEKA) p.deky else p.rezervy
                        KartaSpotrebni(s, mam, p.penize >= s.cena) { vm.koupitSpotrebni(s.id) }
                    }
                } else {
                    items(Obchod.vylepseni.filter { it.sekce == sekce }) { v ->
                        val lvl = p.uroven(v.id)
                        KartaVylepseni(v, lvl, lvl < v.maxUroven && p.penize >= v.ceny[lvl]) {
                            vm.koupitVylepseni(v.id)
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}

@Composable
private fun KartaVylepseni(v: Vylepseni, uroven: Int, lzeKoupit: Boolean, onKoupit: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Barvy.Bila), shape = RoundedCornerShape(16.dp)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(v.emoji, fontSize = 34.sp)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(v.nazev, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Barvy.DrevoTmave)
                Text(v.popis, fontSize = 12.sp, color = Barvy.Drevo)
                Text(
                    "●".repeat(uroven) + "○".repeat(v.maxUroven - uroven) +
                        if (uroven > 0) "  ${v.popisUrovni[uroven - 1]}" else "",
                    fontSize = 13.sp, color = Barvy.Cervena
                )
                if (uroven < v.maxUroven) {
                    Text("Další: ${v.popisUrovni[uroven]}", fontSize = 12.sp, color = Barvy.Zelena)
                }
            }
            Spacer(Modifier.width(8.dp))
            if (uroven >= v.maxUroven) {
                Text("MAX ✔", fontWeight = FontWeight.Bold, color = Barvy.Zelena)
            } else {
                Button(
                    onClick = onKoupit,
                    enabled = lzeKoupit,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Barvy.Zelena)
                ) { Text("${v.ceny[uroven]} Kč") }
            }
        }
    }
}

@Composable
private fun KartaSpotrebni(s: Spotrebni, mam: Int, lzeKoupit: Boolean, onKoupit: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = Barvy.Bila), shape = RoundedCornerShape(16.dp)) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(s.emoji, fontSize = 34.sp)
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(s.nazev, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Barvy.DrevoTmave)
                Text(s.popis, fontSize = 12.sp, color = Barvy.Drevo)
                Text("Máš: $mam ks", fontSize = 13.sp, color = Barvy.Cervena)
            }
            Spacer(Modifier.width(8.dp))
            Button(
                onClick = onKoupit,
                enabled = lzeKoupit,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Barvy.Modra)
            ) { Text("${s.cena} Kč") }
        }
    }
}

// ---------------------------------------------------------------- nastavení a záloha

@Composable
fun NastaveniObrazovka(vm: HerniViewModel) {
    BackHandler { vm.prejdi(Obrazovka.MENU) }
    val p = vm.postup
    val schranka = LocalClipboardManager.current
    var potvrditSmazani by remember { mutableStateOf(false) }
    var potvrditCheckpoint by remember { mutableStateOf(false) }

    val exportLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri -> if (uri != null) vm.exportDoSouboru(uri) }
    val importLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri -> if (uri != null) vm.importZeSouboru(uri) }

    RamecObrazovky("Nastavení", onZpet = { vm.prejdi(Obrazovka.MENU) }) {
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 14.dp)
        ) {
            NadpisSekce("Zvuk a vibrace")
            Prepinac("🔊 Zvukové efekty", p.zvuk, vm::nastavZvuk)
            Prepinac("📳 Vibrace", p.vibrace, vm::nastavVibrace)

            NadpisSekce("Ochrana postupu")
            Text(
                "Hra se ukládá automaticky po každé změně. Checkpoint vzniká po každém vyhraném dni " +
                    "a před importem nebo smazáním.",
                fontSize = 13.sp, color = Barvy.Drevo
            )
            Spacer(Modifier.height(6.dp))
            Text("Poslední checkpoint: ${vm.checkpointPopis ?: "zatím žádný"}", fontSize = 13.sp,
                fontWeight = FontWeight.Bold, color = Barvy.DrevoTmave)
            Spacer(Modifier.height(8.dp))
            VelkeTlacitko("⏪ Obnovit checkpoint", barva = Barvy.Horcice) { potvrditCheckpoint = true }

            NadpisSekce("Ruční záloha (JSON)")
            VelkeTlacitko("💾 Exportovat do souboru", barva = Barvy.Zelena) {
                exportLauncher.launch("vareni-u-jiriny-zaloha.json")
            }
            Spacer(Modifier.height(8.dp))
            VelkeTlacitko("📂 Importovat ze souboru", barva = Barvy.Modra) {
                importLauncher.launch(arrayOf("application/json", "text/plain", "application/octet-stream"))
            }
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                VelkeTlacitko("📋 Kopírovat", Modifier.weight(1f), barva = Barvy.Drevo) {
                    schranka.setText(AnnotatedString(vm.exportJson()))
                    vm.zpravaPrimo("Záloha zkopírována do schránky.")
                }
                VelkeTlacitko("📥 Vložit", Modifier.weight(1f), barva = Barvy.Drevo) {
                    val text = schranka.getText()?.text
                    if (text.isNullOrBlank()) vm.zpravaPrimo("Schránka je prázdná.") else vm.importJson(text)
                }
            }

            NadpisSekce("Nebezpečná zóna")
            VelkeTlacitko("🗑️ Smazat postup", barva = Barvy.Cervena) { potvrditSmazani = true }

            Spacer(Modifier.height(20.dp))
            Text("Vaření u Jiřiny 1.0 · vyrobeno s láskou ke knedlíkům", fontSize = 12.sp, color = Barvy.Drevo)
            Spacer(Modifier.height(20.dp))
        }
    }

    if (potvrditSmazani) {
        AlertDialog(
            onDismissRequest = { potvrditSmazani = false },
            title = { Text("Smazat postup?") },
            text = { Text("Přijdeš o peníze, dny i vylepšení. Před smazáním se uloží checkpoint, takže to půjde vrátit.") },
            confirmButton = {
                TextButton(onClick = { potvrditSmazani = false; vm.smazatPostup() }) { Text("Smazat", color = Barvy.Cervena) }
            },
            dismissButton = { TextButton(onClick = { potvrditSmazani = false }) { Text("Zpět") } }
        )
    }
    if (potvrditCheckpoint) {
        AlertDialog(
            onDismissRequest = { potvrditCheckpoint = false },
            title = { Text("Obnovit checkpoint?") },
            text = { Text("Současný postup nahradí: ${vm.checkpointPopis ?: "—"}") },
            confirmButton = {
                TextButton(onClick = { potvrditCheckpoint = false; vm.obnovitCheckpoint() }) { Text("Obnovit") }
            },
            dismissButton = { TextButton(onClick = { potvrditCheckpoint = false }) { Text("Zpět") } }
        )
    }
}

@Composable
private fun Prepinac(text: String, hodnota: Boolean, onZmena: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, Modifier.weight(1f), fontSize = 16.sp, color = Barvy.DrevoTmave)
        Switch(checked = hodnota, onCheckedChange = onZmena)
    }
}
