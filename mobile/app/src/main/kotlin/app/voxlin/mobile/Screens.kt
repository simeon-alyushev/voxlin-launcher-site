package app.voxlin.mobile

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import voxlin.mobile.Json
import java.net.URLEncoder

/** The site that also serves the desktop launcher's API (CurseForge key lives on its server, never in the app). */
const val SITE = "https://voxlin-launcher.pages.dev"

fun openUrl(ctx: Context, url: String) {
    if (!url.startsWith("https://")) return
    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

/** Bottom navigation in the desktop style: text items, the active one gets an accent line (.nav.on). */
@Composable
fun VoxNav(names: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    val ac = LocalAccent.current
    Row(Modifier.fillMaxWidth().background(Vox.Card).border(BorderStroke(1.dp, ac.copy(alpha = 0.38f)))) {
        names.forEachIndexed { i, n ->
            val on = i == selected
            Column(Modifier.weight(1f).clickable { onSelect(i) }, horizontalAlignment = Alignment.CenterHorizontally) {
                Text(n.uppercase(), Modifier.padding(vertical = 14.dp), color = if (on) Vox.Tx else Vox.Mu, fontSize = 12.sp, letterSpacing = 1.sp)
                Box(Modifier.fillMaxWidth().height(2.dp).background(if (on) ac else Color.Transparent))
            }
        }
    }
}

private data class Hit(val src: String, val title: String, val desc: String, val icon: String?, val downloads: Long, val author: String, val url: String)

private fun str(m: Map<*, *>, k: String): String = (m[k] as? String) ?: ""

/** Discover: the same Modrinth + CurseForge search as the desktop launcher (shared site API, same result format). */
@Composable
fun Discover(ctx: Context) {
    var src by remember { mutableStateOf("modrinth") }
    var type by remember { mutableStateOf("mod") }
    var q by remember { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<Hit>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    fun search() {
        busy = true; err = null
        scope.launch {
            try {
                hits = withContext(Dispatchers.IO) {
                    val d = Json.parse(http("$SITE/api/search?src=$src&type=$type&q=" + URLEncoder.encode(q, "UTF-8"))) as Map<*, *>
                    ((d["results"] as? List<*>) ?: emptyList<Any>()).map { it as Map<*, *> }.map {
                        Hit(src, str(it, "title"), str(it, "desc"), it["icon"] as? String, ((it["downloads"] as? Double) ?: 0.0).toLong(), str(it, "author"), str(it, "url"))
                    }
                }
            } catch (e: Exception) { err = e.message ?: e.toString(); hits = emptyList() } finally { busy = false }
        }
    }
    LaunchedEffect(src, type) { search() }                       // opens with the popular list, like the desktop Discover page
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = src == "modrinth", onClick = { src = "modrinth" }, label = { Text("Modrinth") })
            FilterChip(selected = src == "curseforge", onClick = { src = "curseforge" }, label = { Text("CurseForge") })
        }
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = type == "mod", onClick = { type = "mod" }, label = { Text(stringResource(R.string.type_mod)) })
            FilterChip(selected = type == "modpack", onClick = { type = "modpack" }, label = { Text(stringResource(R.string.type_modpack)) })
            FilterChip(selected = type == "resourcepack", onClick = { type = "resourcepack" }, label = { Text(stringResource(R.string.type_resourcepack)) })
            FilterChip(selected = type == "shader", onClick = { type = "shader" }, label = { Text(stringResource(R.string.type_shader)) })
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(q, { q = it }, Modifier.weight(1f), label = { Text(stringResource(R.string.search)) }, singleLine = true)
            Button(onClick = { search() }, enabled = !busy) { Text(stringResource(R.string.go)) }
        }
        if (busy) Text(stringResource(R.string.loading), color = Vox.Mu)
        val e = err
        if (e != null) Text(stringResource(R.string.error, e), color = MaterialTheme.colorScheme.error)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(hits) { h ->
                VoxCard(Modifier.fillMaxWidth().clickable { if (h.url.isNotEmpty()) openUrl(ctx, h.url) }) {
                    Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        if (h.icon != null) AsyncImage(model = h.icon, contentDescription = null, modifier = Modifier.size(52.dp), contentScale = ContentScale.Crop)
                        else Box(Modifier.size(52.dp).background(Vox.Card2))
                        Column(Modifier.weight(1f)) {
                            Text(h.title, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (h.author.isNotEmpty()) Text(stringResource(R.string.by_author, h.author), style = MaterialTheme.typography.labelSmall, color = Vox.Mu)
                            Text(h.desc, style = MaterialTheme.typography.bodySmall, maxLines = 3, overflow = TextOverflow.Ellipsis)
                            Text(stringResource(R.string.downloads, h.downloads.toString()), style = MaterialTheme.typography.labelSmall, color = LocalAccent.current)
                        }
                    }
                }
            }
        }
    }
}

/** Settings: accent colour (as in the desktop launcher), links and the app version. */
@Composable
fun SettingsScreen(ctx: Context, accent: Color, onAccent: (Color) -> Unit) {
    @Suppress("DEPRECATION")
    val ver = try { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        VoxCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(stringResource(R.string.accent), style = MaterialTheme.typography.titleMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Vox.Accents.forEach { c ->
                        Box(Modifier.size(40.dp).background(c).border(BorderStroke(if (c == accent) 3.dp else 1.dp, if (c == accent) Vox.Tx else Vox.Card2)).clickable { onAccent(c) })
                    }
                }
            }
        }
        VoxCard(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.about), style = MaterialTheme.typography.titleMedium)
                Text("Voxlin Mobile $ver", color = Vox.Mu)
                OutlinedButton(onClick = { openUrl(ctx, SITE) }, modifier = Modifier.fillMaxWidth(), shape = RectangleShape) { Text(stringResource(R.string.link_site)) }
                OutlinedButton(onClick = { openUrl(ctx, "https://github.com/simeon-alyushev/voxlin-launcher-site") }, modifier = Modifier.fillMaxWidth(), shape = RectangleShape) { Text("GitHub") }
            }
        }
    }
}
