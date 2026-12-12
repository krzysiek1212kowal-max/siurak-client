package pl.siurak;

/** Motywy kolorystyczne clienta (wybierane w launcherze lub w opcjach w grze). */
public final class Theme {
	public record T(String id, String name, int accent, int dark, int hot, int tint) {}

	public static final T[] ALL = {
		new T("red", "Czerwony", 0xFFE0182D, 0xFF5A0A13, 0xFFFF3B4F, 0xFF23161A),
		new T("green", "Zielony", 0xFF1FBF5B, 0xFF0A4A22, 0xFF3DE07A, 0xFF132319),
		new T("purple", "Fioletowy", 0xFF8B3DFF, 0xFF2E1470, 0xFFA66BFF, 0xFF1D1530),
		new T("grey", "Czarno-szary", 0xFFB4B4BE, 0xFF3A3A42, 0xFFDADAE2, 0xFF1F1F24),
		new T("babyblue", "Baby blue", 0xFF7CC8FF, 0xFF1E4A6E, 0xFFA8DBFF, 0xFF152230),
	};

	public static T current() {
		String id = Siurak.config == null ? "red" : Siurak.config.theme;
		for (T t : ALL) if (t.id().equals(id)) return t;
		return ALL[0];
	}

	public static void next() {
		T now = current();
		for (int i = 0; i < ALL.length; i++)
			if (ALL[i] == now) {
				Siurak.config.theme = ALL[(i + 1) % ALL.length].id();
				return;
			}
	}

	public static int accent() { return current().accent(); }
	public static int dark() { return current().dark(); }
	public static int hot() { return current().hot(); }
	public static int tint() { return current().tint(); }

	private Theme() {}
}
