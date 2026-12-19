package cz.radimixx.jirina.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.radimixx.jirina.data.Katalog
import cz.radimixx.jirina.data.Stanice
import cz.radimixx.jirina.data.Surovina
import cz.radimixx.jirina.engine.DuvodRezervy
import cz.radimixx.jirina.engine.FazePolozky
import cz.radimixx.jirina.engine.HerniEngine
import cz.radimixx.jirina.engine.Host
import cz.radimixx.jirina.engine.Misto
import cz.radimixx.jirina.engine.NaVydeji
import cz.radimixx.jirina.engine.StavDne
import cz.radimixx.jirina.ui.theme.Barvy

/** Hlavní herní obrazovka – kuchyně u Jiřiny. */
@Composable
fun HraObrazovka(vm: HerniViewModel) {
    val s = vm.stavDne ?: return

    // Herní smyčka synchronizovaná se snímky obrazovky (60+ FPS).
    LaunchedEffect(vm.hranyDen, s.vysledek == null) {
        var posledni = 0L
        while (true) {
            androidx.compose.runtime.withFrameNanos { ted ->
                if (posledni != 0L) vm.tick((ted - posledni) / 1_000_000_000f)
                posledni = ted
            }
        }
    }

    BackHandler(enabled = s.vysledek == null) { vm.nastavPauzu(true) }

    Box(
        Modifier
            .fillMaxSize()
            .background(pozadiUbrus)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        Column(Modifier.fillMaxSize()) {
            HorniLista(s, onPauza = { vm.nastavPauzu(true) })
            Column(
                Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 8.dp)
            ) {
                BublinaJiriny(s.hlaska)
                Hoste(s, onObslouzit = vm::obslouzit)
                Kuchyne(
                    s,
                    onKlepnout = vm::klepnoutNaMisto,
                    onVyhodit = vm::vyhoditZMista,
                    onZachranit = vm::zachranit
                )
                Vydej(s, onVyhodit = vm::vyhoditZVydeje)
                Spiz(s.spiz, onVzit = vm::vzitSurovinu)
                Spacer(Modifier.height(16.dp))
            }
        }

        when {
            s.vysledek != null -> VysledekPanel(vm, s)
            s.cekaRezerva != null -> RezervaPanel(s, vm::pouzitRezervu, vm::odmitnoutRezervu)
            vm.pauza -> PauzaPanel(
                onPokracovat = { vm.nastavPauzu(false) },
                onVzdat = { vm.vzdat() },
                onMenu = { vm.prejdi(Obrazovka.MENU) }
            )
        }
    }
}

// ---------------------------------------------------------------- horní lišta

@Composable
private fun HorniLista(s: StavDne, onPauza: () -> Unit) {
    Column(Modifier.fillMaxWidth().background(Barvy.Drevo).padding(horizontal = 10.dp, vertical = 6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Den ${s.den}", color = Barvy.Bila, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            Spacer(Modifier.width(10.dp))
            Text(
                "❤️".repeat(s.srdce) + "🤍".repeat((HerniEngine.MAX_SRDCI - s.srdce).coerceAtLeast(0)),
                fontSize = 16.sp
            )
            Spacer(Modifier.weight(1f))
            Text("⏱ ${formatCas(s.cas)}", color = Barvy.Bila, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.width(10.dp))
            Text("💰 ${s.trzba + s.dysko} Kč", color = Barvy.Horcice, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.width(6.dp))
            Box(
                Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(Barvy.DrevoTmave)
                    .clickable(onClick = onPauza)
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) { Text("⏸", color = Barvy.Bila, fontSize = 18.sp) }
        }
        Spacer(Modifier.height(4.dp))
        val podil = s.cas / s.casCelkem
        Ukazatel(podil, if (podil > 0.25f) Barvy.Horcice else Barvy.Cervena, vyska = 6.dp)
        Spacer(Modifier.height(2.dp))
        Row {
            Text(
                "Obslouženo ${s.obslouzeno}/${s.celkemHostu} · ve frontě ${s.zbyvaPrijit}",
                color = Barvy.KremTmavsi, fontSize = 12.sp, modifier = Modifier.weight(1f)
            )
            Text("🧯${s.deky}  💪${s.rezervy}", color = Barvy.KremTmavsi, fontSize = 12.sp)
        }
    }
}

@Composable
private fun BublinaJiriny(hlaska: String) {
    Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text("👩‍🍳", fontSize = 40.sp)
        Spacer(Modifier.width(6.dp))
        Card(
            colors = CardDefaults.cardColors(containerColor = Barvy.Bila),
            shape = RoundedCornerShape(topStart = 4.dp, topEnd = 16.dp, bottomEnd = 16.dp, bottomStart = 16.dp),
            modifier = Modifier.weight(1f)
        ) {
            AnimatedContent(
                targetState = hlaska,
                transitionSpec = { fadeIn(tween(150)) togetherWith fadeOut(tween(150)) },
                label = "hlaska"
            ) { text ->
                Text(
                    text,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    fontSize = 14.sp,
                    color = Barvy.DrevoTmave,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

// ---------------------------------------------------------------- hosté

/** Které složky receptu už leží na výdeji (respektuje násobné kusy). */
private fun pripraveneSlozky(slozky: List<String>, vydej: List<NaVydeji>): List<Boolean> {
    val dostupne = vydej.map { it.surovinaId }.toMutableList()
    return slozky.map { dostupne.remove(it) }
}

@Composable
private fun Hoste(s: StavDne, onObslouzit: (Int) -> Unit) {
    NadpisSekce("🪑 Hosté – klepni na hosta a obsluž ho")
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        val pocetMist = 4
        for (i in 0 until pocetMist) {
            val host = s.hoste.getOrNull(i)
            Box(Modifier.weight(1f)) {
                if (host != null) HostKarta(host, s.vydej, onObslouzit)
                else PrazdnyStul()
            }
        }
    }
}

@Composable
private fun PrazdnyStul() {
    Box(
        Modifier
            .fillMaxWidth()
            .height(132.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0x22000000)),
        contentAlignment = Alignment.Center
    ) { Text("🍽️", fontSize = 26.sp, color = Color(0x55000000)) }
}

@Composable
private fun HostKarta(host: Host, vydej: List<NaVydeji>, onObslouzit: (Int) -> Unit) {
    val recept = Katalog.recept(host.receptId)
    val pripraveno = pripraveneSlozky(recept.slozky, vydej)
    val lzeObslouzit = pripraveno.all { it }
    val netrpelivy = host.pomer < 0.3f
    val puls by rememberInfiniteTransition(label = "puls").animateFloat(
        initialValue = 0f, targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(500, easing = LinearEasing), RepeatMode.Reverse),
        label = "pulsHost"
    )
    val okraj = when {
        lzeObslouzit -> lerp(Barvy.Zelena, Barvy.Horcice, puls)
        netrpelivy -> lerp(Barvy.Cervena, Color.Transparent, puls)
        else -> Color.Transparent
    }
    Column(
        Modifier
            .fillMaxWidth()
            .height(132.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(if (lzeObslouzit) Barvy.ZelenaSvetla else Barvy.Bila)
            .border(3.dp, okraj, RoundedCornerShape(14.dp))
            .clickable { onObslouzit(host.uid) }
            .padding(5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(host.typ.emoji + if (netrpelivy) "💢" else "", fontSize = 20.sp)
        Text(
            host.typ.jmeno, fontSize = 9.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
            color = Barvy.Drevo
        )
        Text(recept.emoji, fontSize = 22.sp)
        Text(
            recept.nazev, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1,
            overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center, color = Barvy.DrevoTmave
        )
        Row(horizontalArrangement = Arrangement.Center) {
            recept.slozky.forEachIndexed { i, id ->
                Text(
                    Katalog.surovina(id).emoji,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .padding(1.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(if (pripraveno[i]) Barvy.ZelenaSvetla else Color(0x15000000))
                        .padding(horizontal = 1.dp)
                )
            }
        }
        Spacer(Modifier.weight(1f))
        val barva = when {
            host.pomer > 0.6f -> Barvy.Zelena
            host.pomer > 0.3f -> Barvy.Horcice
            else -> Barvy.Cervena
        }
        Ukazatel(host.pomer, barva, vyska = 6.dp)
    }
}

// ---------------------------------------------------------------- kuchyně

@Composable
private fun Kuchyne(
    s: StavDne,
    onKlepnout: (Int) -> Unit,
    onVyhodit: (Int) -> Unit,
    onZachranit: (Int) -> Unit
) {
    for (stanice in Stanice.entries) {
        val indexy = s.mista.indices.filter { s.mista[it].stanice == stanice }
        if (indexy.isEmpty()) {
            if (stanice == Stanice.TROUBA) {
                NadpisSekce("${stanice.emoji} ${stanice.nazev}")
                Box(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0x22000000))
                        .padding(10.dp)
                ) {
                    Text("🔒 Trouba se kupuje v obchodě – odemkne svíčkovou a toasty.", fontSize = 12.sp, color = Barvy.Drevo)
                }
            }
            continue
        }
        val napoveda = when (stanice) {
            Stanice.PRKENKO -> "klepej pro krájení"
            Stanice.PLOTYNKA -> "hotové přesuň klepnutím, než se připálí"
            Stanice.TROUBA -> "hlídej, ať se nespálí"
        }
        NadpisSekce("${stanice.emoji} ${stanice.nazev} – $napoveda")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            indexy.forEach { i ->
                Box(Modifier.weight(1f)) {
                    MistoKarta(s.mista[i], s.deky, { onKlepnout(i) }, { onVyhodit(i) }, { onZachranit(i) })
                }
            }
            // Doplníme prázdné sloupce, ať karty nejsou přes celou šířku.
            repeat((4 - indexy.size).coerceAtLeast(0)) { Spacer(Modifier.weight(1f)) }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun MistoKarta(
    misto: Misto,
    deky: Int,
    onKlepnout: () -> Unit,
    onVyhodit: () -> Unit,
    onZachranit: () -> Unit
) {
    val p = misto.polozka
    val puls by rememberInfiniteTransition(label = "pulsMisto").animateFloat(
        initialValue = 0f, targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(260, easing = LinearEasing), RepeatMode.Reverse),
        label = "pulsSpaleni"
    )
    val pozadi = when {
        p == null -> Color(0x18000000)
        p.faze == FazePolozky.SPALENO -> Barvy.Uhel
        p.faze == FazePolozky.HOTOVO && misto.stanice != Stanice.PRKENKO && p.prepal > 0.55f ->
            lerp(Barvy.ZelenaSvetla, Color(0xFFFFCDD2), puls)
        p.faze == FazePolozky.HOTOVO -> Barvy.ZelenaSvetla
        else -> Barvy.Bila
    }
    Column(
        Modifier
            .fillMaxWidth()
            .height(112.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(pozadi)
            .border(2.dp, Barvy.DrevoSvetle, RoundedCornerShape(14.dp))
            .combinedClickable(onClick = onKlepnout, onLongClick = onVyhodit)
            .padding(5.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        if (p == null) {
            Spacer(Modifier.weight(1f))
            Text("volno", fontSize = 12.sp, color = Color(0x66000000))
            Spacer(Modifier.weight(1f))
        } else {
        val sur = p.surovina
        Text(if (p.faze == FazePolozky.SPALENO) "🔥" else sur.emoji, fontSize = 26.sp)
        Text(
            sur.nazev, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
            color = if (p.faze == FazePolozky.SPALENO) Barvy.Bila else Barvy.DrevoTmave,
            fontWeight = FontWeight.Bold
        )
        when (p.faze) {
            FazePolozky.ZPRACOVAVA -> {
                Text(
                    if (misto.stanice == Stanice.PRKENKO) "Klepej! 🔪" else "${p.krok.popis}…",
                    fontSize = 10.sp, color = Barvy.Drevo
                )
                Spacer(Modifier.weight(1f))
                Ukazatel(p.progres, Barvy.Oranzova)
            }
            FazePolozky.HOTOVO -> {
                Text("Hotovo – klepni!", fontSize = 10.sp, color = Barvy.Zelena, fontWeight = FontWeight.Bold)
                Spacer(Modifier.weight(1f))
                if (misto.stanice != Stanice.PRKENKO) {
                    Ukazatel(1f - p.prepal, if (p.prepal > 0.55f) Barvy.Cervena else Barvy.Zelena)
                }
            }
            FazePolozky.SPALENO -> {
                Spacer(Modifier.weight(1f))
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    MaleTlacitko("🧯$deky", if (deky > 0) Barvy.Modra else Barvy.DrevoSvetle, onZachranit)
                    MaleTlacitko("🗑️", Barvy.Cervena, onVyhodit)
                }
            }
        }
        }
    }
}

@Composable
private fun MaleTlacitko(text: String, barva: Color, onClick: () -> Unit) {
    Box(
        Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(barva)
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 4.dp)
    ) { Text(text, fontSize = 13.sp, color = Barvy.Bila) }
}

// ---------------------------------------------------------------- výdej a spíž

@OptIn(ExperimentalLayoutApi::class, ExperimentalFoundationApi::class)
@Composable
private fun Vydej(s: StavDne, onVyhodit: (Int) -> Unit) {
    NadpisSekce("🧺 Výdej ${s.vydej.size}/${s.kapacitaVydeje} – podržením vyhodíš")
    FlowRow(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Barvy.DrevoSvetle.copy(alpha = 0.35f))
            .padding(6.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        if (s.vydej.isEmpty()) {
            Text("Zatím prázdno – hotové složky se objeví tady.", fontSize = 12.sp, color = Barvy.Drevo,
                modifier = Modifier.padding(8.dp))
        }
        s.vydej.forEach { v ->
            val barva = lerp(Barvy.Modra, Barvy.Oranzova, v.cerstvost)
            Column(
                Modifier
                    .width(56.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Barvy.Bila)
                    .border(3.dp, barva, RoundedCornerShape(10.dp))
                    .combinedClickable(onClick = {}, onLongClick = { onVyhodit(v.uid) })
                    .padding(3.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(v.surovina.emoji, fontSize = 22.sp)
                Text(if (v.cerstvost > 0.15f) "♨️" else "🧊", fontSize = 10.sp)
                Ukazatel(v.cerstvost, barva, vyska = 4.dp)
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Spiz(suroviny: List<Surovina>, onVzit: (String) -> Unit) {
    NadpisSekce("🥫 Spíž – klepni na surovinu, sama se položí na správnou stanici")
    FlowRow(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        suroviny.forEach { sur ->
            Column(
                Modifier
                    .width(76.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Barvy.Bila)
                    .border(2.dp, Barvy.Horcice, RoundedCornerShape(12.dp))
                    .clickable { onVzit(sur.id) }
                    .padding(4.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(sur.emoji, fontSize = 26.sp)
                Text(
                    sur.nazev, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    color = Barvy.DrevoTmave, fontWeight = FontWeight.Bold
                )
                Text(
                    if (sur.kroky.isEmpty()) "→ výdej" else sur.kroky.joinToString("→") { it.stanice.emoji },
                    fontSize = 10.sp, color = Barvy.Drevo
                )
            }
        }
    }
}

// ---------------------------------------------------------------- překryvné panely

@Composable
private fun Prekryv(obsah: @Composable () -> Unit) {
    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xAA000000))
            .clickable(enabled = true, onClick = {}),
        contentAlignment = Alignment.Center
    ) {
        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Barvy.Krem),
            modifier = Modifier.padding(24.dp).fillMaxWidth()
        ) {
            Column(Modifier.padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) { obsah() }
        }
    }
}

@Composable
private fun PauzaPanel(onPokracovat: () -> Unit, onVzdat: () -> Unit, onMenu: () -> Unit) {
    Prekryv {
        Text("☕ Pauza", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = Barvy.DrevoTmave)
        Text("Jiřina si dala kafe. Plotny čekají.", fontSize = 14.sp, color = Barvy.Drevo)
        Spacer(Modifier.height(16.dp))
        VelkeTlacitko("▶ Pokračovat", barva = Barvy.Zelena, onClick = onPokracovat)
        Spacer(Modifier.height(8.dp))
        VelkeTlacitko("🏳️ Vzdát den", barva = Barvy.Drevo, onClick = onVzdat)
        Spacer(Modifier.height(8.dp))
        VelkeTlacitko("🏠 Do menu", barva = Barvy.DrevoTmave, onClick = onMenu)
        Text("Vydělané peníze ti zůstanou.", fontSize = 12.sp, color = Barvy.Drevo, modifier = Modifier.padding(top = 6.dp))
    }
}

@Composable
private fun RezervaPanel(s: StavDne, onAno: () -> Unit, onNe: () -> Unit) {
    Prekryv {
        Text("💪 Jiřinina rezerva", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = Barvy.DrevoTmave)
        Spacer(Modifier.height(8.dp))
        Text(
            if (s.cekaRezerva == DuvodRezervy.SRDCE)
                "Hosté ztratili trpělivost! Použít rezervu? Dostaneš 2 srdíčka a všichni hosté znovu plnou trpělivost."
            else
                "Je zavírací doba! Použít rezervu? Přidá ${HerniEngine.PRIDAVEK_CASU_REZERVA.toInt()} s a hosté počkají.",
            fontSize = 15.sp, textAlign = TextAlign.Center, color = Barvy.DrevoTmave
        )
        Spacer(Modifier.height(16.dp))
        VelkeTlacitko("Použít (máš ${s.rezervy})", barva = Barvy.Zelena, onClick = onAno)
        Spacer(Modifier.height(8.dp))
        VelkeTlacitko("Ne, ukončit den", barva = Barvy.Drevo, onClick = onNe)
    }
}

@Composable
private fun VysledekPanel(vm: HerniViewModel, s: StavDne) {
    val v = s.vysledek ?: return
    Prekryv {
        Text(if (v.vyhra) "🎉 Den ${s.den} zvládnut!" else "😓 Den ${s.den} se nepovedl", fontSize = 24.sp,
            fontWeight = FontWeight.Bold, color = Barvy.DrevoTmave, textAlign = TextAlign.Center)
        Text(hvezdyText(v.hvezdy), fontSize = 36.sp)
        Text("„${v.hlaska}“ – Jiřina", fontSize = 14.sp, color = Barvy.Drevo, textAlign = TextAlign.Center)
        Spacer(Modifier.height(12.dp))
        RadekVysledku("Tržba", "${v.trzba} Kč")
        RadekVysledku("Dýška", "${v.dysko} Kč")
        RadekVysledku("Celkem", "${v.celkemPenez} Kč", tucne = true)
        RadekVysledku("Obslouženo", "${v.obslouzeno} / ${v.celkem}")
        RadekVysledku("Odešlo naštvaných", "${v.odeslo}")
        RadekVysledku("Cíl ⭐⭐ / ⭐⭐⭐", "${s.cilDvou} / ${s.cilTri} Kč")
        if (!v.vyhra) {
            Text("Potřebuješ obsloužit aspoň polovinu hostů a neztratit všechna srdíčka.",
                fontSize = 12.sp, color = Barvy.Cervena, textAlign = TextAlign.Center)
        }
        Spacer(Modifier.height(14.dp))
        if (v.vyhra) {
            VelkeTlacitko("▶ Další den", barva = Barvy.Zelena) { vm.spustitDen(s.den + 1) }
            Spacer(Modifier.height(8.dp))
        }
        VelkeTlacitko("🔁 Zkusit znovu", barva = Barvy.Horcice) { vm.spustitDen(s.den) }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VelkeTlacitko("🛒 Obchod", Modifier.weight(1f), barva = Barvy.Drevo) { vm.prejdi(Obrazovka.OBCHOD) }
            VelkeTlacitko("🏠 Menu", Modifier.weight(1f), barva = Barvy.DrevoTmave) { vm.prejdi(Obrazovka.MENU) }
        }
    }
}

@Composable
private fun RadekVysledku(popis: String, hodnota: String, tucne: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
        Text(popis, Modifier.weight(1f), fontSize = 15.sp, color = Barvy.Drevo)
        Text(hodnota, fontSize = 15.sp, color = Barvy.DrevoTmave,
            fontWeight = if (tucne) FontWeight.Bold else FontWeight.Normal)
    }
}
