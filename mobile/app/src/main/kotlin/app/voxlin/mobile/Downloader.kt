package app.voxlin.mobile

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import voxlin.mobile.DownloadPlan
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicLong

/**
 * Downloads everything DownloadPlan lists into [root]. What to download, the paths and the checks live in the tested core;
 * this class only does the network and file work: files that are already valid are skipped (resume after a failure),
 * every file goes to ".part" first and is renamed only after its size and SHA-1 match, each file is retried 3 times.
 */
class Downloader(private val root: File, private val parallel: Int = 6) {
    private val done = AtomicLong()

    /** Client jar, asset index and libraries first, then the asset objects listed in the index. [onProgress] gets (bytes done, bytes total). */
    suspend fun downloadVersion(plan: DownloadPlan, onProgress: (Long, Long) -> Unit) {
        done.set(0)
        val base = listOf(plan.client, plan.assetIndex) + plan.libraries
        var total = DownloadPlan.totalBytes(base)
        onProgress(0L, total)
        fetchAll(base) { onProgress(it, total) }
        val assets = DownloadPlan.assetObjects(File(root, plan.assetIndex.path).readText())
        total += DownloadPlan.totalBytes(assets)
        fetchAll(assets) { onProgress(it, total) }
    }

    private suspend fun fetchAll(items: List<DownloadPlan.Item>, report: (Long) -> Unit) {
        coroutineScope {
            val gate = Semaphore(parallel)
            items.map { item ->
                async(Dispatchers.IO) {
                    gate.withPermit {
                        fetch(item)
                        report(done.addAndGet(maxOf(item.size, 0L)))
                    }
                }
            }.awaitAll()
        }
    }

    private suspend fun fetch(item: DownloadPlan.Item) {
        val target = File(root, item.path)
        if (DownloadPlan.isValid(target, item)) return
        target.parentFile?.mkdirs()
        val tmp = File(target.path + ".part")
        var last: IOException? = null
        for (attempt in 1..3) {
            currentCoroutineContext().ensureActive()
            try {
                val c = URL(item.url).openConnection() as HttpURLConnection
                c.connectTimeout = 15000
                c.readTimeout = 30000
                c.setRequestProperty("User-Agent", "Voxlin-Mobile/0.1")
                try {
                    if (c.responseCode !in 200..299) throw IOException("HTTP ${c.responseCode}: ${item.url}")
                    c.inputStream.use { input -> tmp.outputStream().use { out -> input.copyTo(out) } }
                } finally {
                    c.disconnect()
                }
                if (!DownloadPlan.isValid(tmp, item)) throw IOException("checksum mismatch: ${item.path}")
                if (!tmp.renameTo(target)) {
                    target.delete()
                    if (!tmp.renameTo(target)) throw IOException("cannot write ${item.path}")
                }
                return
            } catch (e: IOException) {
                last = e
                tmp.delete()
                delay(500L * attempt)
            }
        }
        throw last ?: IOException("download failed: ${item.path}")
    }
}
