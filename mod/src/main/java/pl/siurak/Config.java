package pl.siurak;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import net.fabricmc.loader.api.FabricLoader;

public final class Config {
	public boolean armor = true, coords = true, fps = true, ping = true, keys = false, waypoints = true;
	public boolean toggleSprint = false, miniTotem = true, customEsc = true;
	public boolean customTab = true;
	public String theme = "red";
	public int zoom = 4;          // krotnosc przyblizenia
	public int handX = 0, handY = 0, handZ = 0; // przesuniecie reki, w setnych bloku
	public int handScale = 100;   // procent
	public List<Waypoint> points = new ArrayList<>();
	/** Polozenie (ulamek ekranu) i skala kazdego elementu HUD: przesuwane w edytorze (prawy Shift). */
	public java.util.Map<String, Pos> layout = new java.util.HashMap<>();

	public static final class Pos {
		public double x, y;
		public float scale = 1F;
		public Pos() {}
		public Pos(double x, double y) { this.x = x; this.y = y; }
	}

	public Pos pos(String id) {
		Pos p = layout.get(id);
		if (p == null) {
			p = DEFAULTS.containsKey(id) ? new Pos(DEFAULTS.get(id)[0], DEFAULTS.get(id)[1]) : new Pos(0.02, 0.02);
			layout.put(id, p);
		}
		if (p.scale < 0.5F || p.scale > 3F) p.scale = 1F;
		return p;
	}

	public static final java.util.Map<String, double[]> DEFAULTS = java.util.Map.of(
			"FPS", new double[] {0.012, 0.02}, "PING", new double[] {0.012, 0.075}, "COORDS", new double[] {0.012, 0.13},
			"WAYPOINTS", new double[] {0.012, 0.19}, "ARMOR", new double[] {0.93, 0.35}, "KEYS", new double[] {0.012, 0.78});

	public record Waypoint(String name, String world, String dimension, int x, int y, int z) {}

	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("siurak.json");

	public static Config load() {
		try {
			Config c = GSON.fromJson(Files.readString(FILE), Config.class);
			if (c != null) {
				if (c.points == null) c.points = new ArrayList<>();
				if (c.layout == null) c.layout = new java.util.HashMap<>();
				return c;
			}
		} catch (IOException | RuntimeException e) {
			// brak lub uszkodzony plik: ustawienia domyslne
		}
		return new Config();
	}

	public void save() {
		try {
			Files.writeString(FILE, GSON.toJson(this));
		} catch (IOException e) {
			System.err.println("[siurak] Nie zapisano ustawien: " + e.getMessage());
		}
	}
}
