package app.voxlin.shell

import android.content.Context
import android.system.Os
import java.io.File

/** Unpacks the bundled launcher core and runs it in the embedded Node (one instance per process). */
class NodeRunner(private val ctx: Context, private val version: String, private val code: Int) {
    private val root = File(ctx.filesDir, "rt")
    val portFile = File(ctx.cacheDir, "host.json")
    @Volatile var exited: Int? = null

    external fun startNode(args: Array<String>): Int

    private fun copyAssets(path: String, to: File) {
        val kids = ctx.assets.list(path)
        if (kids.isNullOrEmpty()) { to.parentFile?.mkdirs(); ctx.assets.open(path).use { i -> to.outputStream().use { o -> i.copyTo(o) } }; return }
        to.mkdirs(); for (k in kids) copyAssets("$path/$k", File(to, k))
    }

    /** Fresh copy whenever the app version changes; user data lives elsewhere (filesDir/data) and is never touched. */
    private fun unpack() {
        val mark = File(root, ".v")
        if (mark.exists() && mark.readText() == code.toString()) return
        root.deleteRecursively(); root.mkdirs()
        copyAssets("www", File(root, "www")); copyAssets("node", File(root, "node"))
        mark.writeText(code.toString())
    }

    fun start() {
        unpack()
        portFile.delete()
        val data = File(ctx.filesDir, "data").apply { mkdirs() }
        Os.setenv("HOME", ctx.filesDir.absolutePath, true); Os.setenv("TMPDIR", ctx.cacheDir.absolutePath, true)
        val args = arrayOf("node", File(root, "node/mobile/host/host.js").absolutePath, data.absolutePath, version, File(root, "www").absolutePath, portFile.absolutePath)
        // Big stack: Node wants more than the default thread gives.
        Thread(null, {
            System.loadLibrary("c++_shared"); System.loadLibrary("node"); System.loadLibrary("voxnode")
            exited = try { startNode(args) } catch (e: Throwable) { -1 }
        }, "voxlin-node", 4L * 1024 * 1024).start()
    }

    /** Waits until the host has written {port, token}; null on timeout or if Node died. */
    fun waitReady(timeoutMs: Long): Pair<Int, String>? {
        val end = System.currentTimeMillis() + timeoutMs
        while (System.currentTimeMillis() < end) {
            if (exited != null) return null
            if (portFile.exists()) runCatching {
                val j = org.json.JSONObject(portFile.readText()); return j.getInt("port") to j.getString("token")
            }
            Thread.sleep(100)
        }
        return null
    }
}
