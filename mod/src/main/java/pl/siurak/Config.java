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
	public boolean armor = true, coords = true, fps = true, keys = false, waypoints = true;
	public boolean toggleSprint = false, miniTotem = true, customEsc = true;
	public boolean customTab = true;
	public String theme = "red";
	public int zoom = 4;          // krotnosc przyblizenia
	public int handX = 0, handY = 0, handZ = 0; // przesuniecie reki, w setnych bloku
	public int handScale = 100;   // procent
	public List<Waypoint> points = new ArrayList<>();

	public record Waypoint(String name, String world, String dimension, int x, int y, int z) {}

	private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
	private static final Path FILE = FabricLoader.getInstance().getConfigDir().resolve("siurak.json");

	public static Config load() {
		try {
			Config c = GSON.fromJson(Files.readString(FILE), Config.class);
			if (c != null) {
				if (c.points == null) c.points = new ArrayList<>();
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
