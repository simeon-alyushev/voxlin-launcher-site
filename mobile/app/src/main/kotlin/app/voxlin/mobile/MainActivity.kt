package app.voxlin.mobile

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import voxlin.mobile.DownloadPlan
import voxlin.mobile.Json
import voxlin.mobile.LaunchPlan
import voxlin.mobile.UpdateCheck
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** GitHub repository whose Releases hold the installers and the APK (the same ones the site's /download/<os> links point to). */
private const val RELEASES_REPO = "simeon-alyushev/voxlin-launcher-site"

private val VoxColors: ColorScheme = darkColorScheme(
    primary = Color(0xFFB07CFF), onPrimary = Color(0xFF12082A),
    background = Color(0xFF0B0716), surface = Color(0xFF150E27), onSurface = Color(0xFFEDE6FF), onBackground = Color(0xFFEDE6FF)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme(colorScheme = VoxColors) { Surface(Modifier.fillMaxSize()) { App(this) } } }
    }
}

private fun http(url: String): String {
    val c = URL(url).openConnection() as HttpURLConnection
    c.connectTimeout = 10000; c.readTimeout = 20000
    c.setRequestProperty("User-Agent", "Voxlin-Mobile/0.1")
    try {
        if (c.responseCode !in 200..299) throw RuntimeException("HTTP " + c.responseCode)
        return c.inputStream.bufferedReader().use { it.readText() }
    } finally { c.disconnect() }
}

/** Mojang rule architecture name for this device. */
private fun mojangArch(): String = when (Build.SUPPORTED_ABIS.firstOrNull()) {
    "arm64-v8a" -> "arm64"; "armeabi-v7a" -> "arm"; "x86_64" -> "x86_64"; else -> "x86"
}

@Composable
private fun App(ctx: Context) {
    var tab by remember { mutableStateOf(0) }
    val names = listOf(stringResource(R.string.tab_home), stringResource(R.string.tab_versions), stringResource(R.string.tab_mods))
    Column(Modifier.fillMaxSize().padding(top = 24.dp)) {
        TabRow(selectedTabIndex = tab) {
            names.forEachIndexed { i, n -> Tab(selected = tab == i, onClick = { tab = i }, text = { Text(n) }) }
        }
        when (tab) { 0 -> Home(ctx); 1 -> Versions(ctx); else -> Mods() }
    }
}

@Composable
private fun Home(ctx: Context) {
    val mem = ActivityManager.MemoryInfo().also { (ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(it) }
    var upd by remember { mutableStateOf<UpdateCheck.Result?>(null) }
    // Looks at the latest GitHub Release; offline or no release yet simply shows no banner.
    LaunchedEffect(Unit) {
        try {
            @Suppress("DEPRECATION")
            val current = ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "0"
            upd = withContext(Dispatchers.IO) { UpdateCheck.parse(http("https://api.github.com/repos/$RELEASES_REPO/releases/latest"), current) }
        } catch (e: Exception) { /* no banner */ }
    }
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("VOXLIN", style = MaterialTheme.typography.headlineMedium, color = MaterialTheme.colorScheme.primary)
        val u = upd
        if (u != null && u.newer) {
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(R.string.update_title, u.latest), style = MaterialTheme.typography.titleMedium)
                    Button(onClick = {
                        val link = u.apkUrl ?: u.pageUrl
                        if (link != null) ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.update_btn)) }
                }
            }
        }
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(stringResource(R.string.status_title), style = MaterialTheme.typography.titleMedium)
                Text(stringResource(R.string.status_body))
            }
        }
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(stringResource(R.string.device), style = MaterialTheme.typography.titleMedium)
                Text("Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})")
                Text("ABI: ${Build.SUPPORTED_ABIS.joinToString()}")
                Text("RAM: ${mem.totalMem / (1024 * 1024)} MB")
            }
        }
        Button(onClick = {}, enabled = false, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.play_disabled)) }
    }
}

private data class Ver(val id: String, val url: String)

@Composable
private fun Versions(ctx: Context) {
    var list by remember { mutableStateOf<List<Ver>?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var picked by remember { mutableStateOf<String?>(null) }
    var plan by remember { mutableStateOf<LaunchPlan?>(null) }
    var versionJson by remember { mutableStateOf<String?>(null) }
    var downloading by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf<Pair<Long, Long>?>(null) }
    var downloaded by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) {
        try {
            list = withContext(Dispatchers.IO) {
                val m = Json.parse(http("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")) as Map<*, *>
                (m["versions"] as List<*>).map { it as Map<*, *> }.filter { it["type"] == "release" }.map { Ver(it["id"] as String, it["url"] as String) }
            }
        } catch (e: Exception) { err = e.message ?: e.toString() }
    }
    LazyColumn(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (err != null) item { Text(stringResource(R.string.error, err!!)) }
        else if (list == null) item { Text(stringResource(R.string.loading)) }
        val p = plan
        if (p != null) item {
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(picked ?: "", style = MaterialTheme.typography.titleMedium)
                    Text(stringResource(R.string.plan_java, p.javaMajor))
                    Text(stringResource(R.string.plan_main, p.mainClass))
                    Text(stringResource(R.string.plan_libs, p.classpath.size))
                    Text(stringResource(R.string.plan_args, p.jvmArgs.size, p.gameArgs.size))
                    val pr = progress
                    if (pr != null && downloading) {
                        val pct = if (pr.second > 0) (pr.first * 100 / pr.second).toInt() else 0
                        Text(stringResource(R.string.download_progress, pct, (pr.first / 1048576).toInt(), (pr.second / 1048576).toInt()))
                    }
                    val doneId = downloaded
                    if (doneId != null && doneId == picked) Text(stringResource(R.string.download_done, doneId))
                    Button(onClick = {
                        val vj = versionJson
                        val id = picked
                        if (vj != null && id != null && !downloading) {
                            downloading = true; downloaded = null; progress = null; err = null
                            scope.launch {
                                try {
                                    withContext(Dispatchers.IO) {
                                        val dp = DownloadPlan.fromVersion(vj, mojangArch(), emptySet())
                                        Downloader(File(ctx.filesDir, "game")).downloadVersion(dp) { d, t -> progress = Pair(d, t) }
                                    }
                                    downloaded = id
                                } catch (e: Exception) { err = e.message ?: e.toString() } finally { downloading = false }
                            }
                        }
                    }, enabled = !downloading, modifier = Modifier.fillMaxWidth()) { Text(stringResource(R.string.download_btn)) }
                }
            }
        }
        items(list ?: emptyList()) { v ->
            Text(v.id, Modifier.fillMaxWidth().clickable {
                if (downloading) return@clickable
                picked = v.id; plan = null; err = null; versionJson = null; progress = null; downloaded = null
                scope.launch {
                    try {
                        val result = withContext(Dispatchers.IO) {
                            val vars = mapOf("auth_player_name" to "Player", "version_name" to v.id, "game_directory" to "/data/game", "natives_directory" to "/data/natives", "classpath" to "cp")
                            val json = http(v.url)
                            Pair(json, LaunchPlan.build(json, vars, mojangArch(), emptySet()))
                        }
                        versionJson = result.first
                        plan = result.second
                    } catch (e: Exception) { err = e.message ?: e.toString() }
                }
            }.padding(vertical = 10.dp))
        }
    }
}

private data class Hit(val title: String, val desc: String, val downloads: Long)

@Composable
private fun Mods() {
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
                    val facets = URLEncoder.encode("[[\"project_type:mod\"]]", "UTF-8")
                    val m = Json.parse(http("https://api.modrinth.com/v2/search?limit=20&query=" + URLEncoder.encode(q, "UTF-8") + "&facets=" + facets)) as Map<*, *>
                    (m["hits"] as List<*>).map { it as Map<*, *> }.map { Hit(it["title"] as String, (it["description"] ?: "") as String, ((it["downloads"] ?: 0.0) as Double).toLong()) }
                }
            } catch (e: Exception) { err = e.message ?: e.toString() } finally { busy = false }
        }
    }
    Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(q, { q = it }, Modifier.weight(1f), label = { Text(stringResource(R.string.search)) }, singleLine = true)
            Button(onClick = { search() }, enabled = !busy) { Text(stringResource(R.string.go)) }
        }
        if (busy) Text(stringResource(R.string.loading))
        if (err != null) Text(stringResource(R.string.error, err!!))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(hits) { h ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp)) {
                        Text(h.title, style = MaterialTheme.typography.titleMedium)
                        Text(h.desc, style = MaterialTheme.typography.bodySmall)
                        Text(stringResource(R.string.downloads, h.downloads.toString()), style = MaterialTheme.typography.labelSmall)
                    }
                }
            }
        }
    }
}
