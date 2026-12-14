package pl.ramclient.menu;

import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import net.fabricmc.loader.api.FabricLoader;

public final class Config {
	/** Element HUD: wlaczony, polozenie (ulamek ekranu) i skala. Przesuwany w edytorze (prawy Shift). */
	public static final class El {
		public final String id, label;
		public boolean on = true;
		public double x, y;
		public float scale = 1F;
		final double dx, dy;

		El(String id, String label, double dx, double dy) {
			this.id = id; this.label = label; this.dx = dx; this.dy = dy; this.x = dx; this.y = dy;
		}

		void reset() { x = dx; y = dy; scale = 1F; }
	}

	public static final El[] ALL = {
		new El("fps", "FPS", 0.012, 0.02), new El("ping", "Ping", 0.012, 0.075),
		new El("coords", "Koordynaty", 0.012, 0.13), new El("armor", "Armor status", 0.93, 0.35)
	};

	private static Path file() { return FabricLoader.getInstance().getConfigDir().resolve("ramclient-menu.properties"); }

	public static void resetLayout() { for (El e : ALL) e.reset(); }

	private static double num(Properties p, String key, double def) {
		try { return Double.parseDouble(p.getProperty(key)); } catch (Throwable t) { return def; }
	}

	public static void load() {
		try (InputStream in = Files.newInputStream(file())) {
			Properties p = new Properties();
			p.load(in);
			for (El e : ALL) {
				e.on = !"false".equals(p.getProperty(e.id));
				e.x = Math.max(0, Math.min(1, num(p, e.id + ".x", e.dx)));
				e.y = Math.max(0, Math.min(1, num(p, e.id + ".y", e.dy)));
				e.scale = (float) Math.max(0.5, Math.min(3, num(p, e.id + ".scale", 1)));
			}
		} catch (Throwable ignored) { }
	}

	public static void save() {
		try {
			Properties p = new Properties();
			for (El e : ALL) {
				p.setProperty(e.id, String.valueOf(e.on));
				p.setProperty(e.id + ".x", String.valueOf(e.x));
				p.setProperty(e.id + ".y", String.valueOf(e.y));
				p.setProperty(e.id + ".scale", String.valueOf(e.scale));
			}
			try (OutputStream out = Files.newOutputStream(file())) { p.store(out, "RAM Client menu"); }
		} catch (Throwable ignored) { }
	}
}
