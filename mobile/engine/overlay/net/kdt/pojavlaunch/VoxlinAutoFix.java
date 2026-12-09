package net.kdt.pojavlaunch;

import java.io.File;
import java.io.RandomAccessFile;

import net.kdt.pojavlaunch.value.launcherprofiles.LauncherProfiles;
import voxlin.mobile.CrashBlame;

/** Auto Fix on Android: after a crash, find the mod whose code is in the stack of the log (voxlin.mobile.CrashBlame, unit-tested)
 *  and offer to disable it (reversible rename to .jar.disabled — nothing is deleted). */
public final class VoxlinAutoFix {
    private VoxlinAutoFix() {}

    /** Last ~300 KB of latestlog.txt. */
    static String readLogTail() {
        File f = new File(Tools.DIR_GAME_HOME, "latestlog.txt");
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) {
            long len = r.length(), from = Math.max(0, len - 300 * 1024);
            byte[] b = new byte[(int) (len - from)]; r.seek(from); r.readFully(b);
            return new String(b, "UTF-8");
        } catch (Exception e) { return ""; }
    }

    public static File modsDir() {
        try { return new File(Tools.getGameDirPath(LauncherProfiles.getCurrentProfile()), "mods"); } catch (Throwable t) { return null; }
    }

    /** null when the log does not point at any mod (we say nothing rather than guess). */
    public static CrashBlame.Suspect find() {
        try { return CrashBlame.diagnose(readLogTail(), modsDir()); } catch (Throwable t) { return null; }
    }

    public static boolean disable(CrashBlame.Suspect s) {
        File d = modsDir();
        return d != null && CrashBlame.disable(new File(d, s.file)) != null;
    }
}
