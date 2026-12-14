package pl.siurak;

import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.resources.Identifier;

public final class Siurak implements ClientModInitializer {
	public static Config config;
	public static boolean zooming, freelook;
	public static float lookYaw, lookPitch;
	/** Gdy true, otwieramy zwykle menu pauzy zamiast naszego. */
	public static boolean vanillaPause;
	private static boolean shiftWas;

	@Override
	public void onInitializeClient() {
		config = Config.load();
		System.out.println("[RAM Client] zaladowany");
		KeyMapping menu = null, zoom = null, look = null;
		try {
			KeyMapping.Category category = KeyMapping.Category.register(Identifier.fromNamespaceAndPath("siurak", "keys"));
			menu = key("menu", InputConstants.KEY_RSHIFT, category);
			zoom = key("zoom", InputConstants.KEY_C, category);
			look = key("freelook", InputConstants.KEY_LALT, category);
		} catch (Throwable t) {
			System.err.println("[RAM Client] klawisze: " + t); // prawy Shift nadal dziala przez odczyt wprost
		}
		final KeyMapping menuKey = menu, zoomKey = zoom, lookKey = look;

		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			zooming = zoomKey != null && zoomKey.isDown() && mc.gui.screen() == null;
			boolean want = lookKey != null && lookKey.isDown() && mc.player != null && mc.gui.screen() == null;
			if (want && !freelook) {
				lookYaw = mc.player.getYRot();
				lookPitch = mc.player.getXRot();
				previousCamera = mc.options.getCameraType();
				mc.options.setCameraType(net.minecraft.client.CameraType.THIRD_PERSON_BACK);
			} else if (!want && freelook) {
				mc.options.setCameraType(previousCamera);
			}
			freelook = want;
			// Dodatkowo czytamy prawy Shift bezposrednio, gdyby przypisanie klawisza nie zadzialalo.
			boolean shift = InputConstants.isKeyDown(InputConstants.KEY_RSHIFT);
			try {
				long win = org.lwjgl.glfw.GLFW.glfwGetCurrentContext();
				shift |= win != 0 && org.lwjgl.glfw.GLFW.glfwGetKey(win, org.lwjgl.glfw.GLFW.GLFW_KEY_RIGHT_SHIFT) == org.lwjgl.glfw.GLFW.GLFW_PRESS;
			} catch (Throwable ignored) { }
			boolean open = shift && !shiftWas;
			shiftWas = shift;
			while (menuKey != null && menuKey.consumeClick()) open = true;
			if (open && mc.player != null) {
				if (mc.gui.screen() == null) mc.gui.setScreen(new Editor());
				else if (mc.gui.screen() instanceof Editor) mc.gui.setScreen(null);
			}
			if (config.toggleSprint && mc.player != null && mc.options.keyUp.isDown()) mc.player.setSprinting(true);
		});

		ScreenEvents.AFTER_INIT.register((mc, screen, width, height) -> {
			if (!(screen instanceof PauseScreen pause) || !config.customEsc || !pause.showsPauseMenu()) return;
			if (vanillaPause) return;
			// Podmiana po zakonczeniu inicjalizacji ekranu.
			mc.execute(() -> {
				if (mc.gui.screen() == screen) mc.gui.setScreen(new Screens.Pause());
			});
		});
		ClientTickEvents.END_CLIENT_TICK.register(mc -> {
			if (mc.gui.screen() == null) vanillaPause = false;
		});

		HudElementRegistry.replaceElement(VanillaHudElements.PLAYER_LIST, original -> (graphics, delta) -> {
			Minecraft mc = Minecraft.getInstance();
			if (!config.customTab || mc.player == null) original.extractRenderState(graphics, delta);
			else if (mc.options.keyPlayerList.isDown()) TabList.draw(mc, graphics);
		});

		HudElementRegistry.addLast(Identifier.fromNamespaceAndPath("siurak", "hud"),
				(graphics, delta) -> Hud.draw(Minecraft.getInstance(), graphics));
	}

	private static net.minecraft.client.CameraType previousCamera;

	private static KeyMapping key(String name, int code, KeyMapping.Category category) {
		return KeyMappingHelper.registerKeyMapping(
				new KeyMapping("key.siurak." + name, InputConstants.Type.KEYBOARD, code, category));
	}

	/** Identyfikator swiata, zeby waypointy nie mieszaly sie miedzy serwerami. */
	public static String world(Minecraft mc) {
		if (mc.getCurrentServer() != null) return mc.getCurrentServer().ip;
		if (mc.getSingleplayerServer() != null) return "sp:" + mc.getSingleplayerServer().getWorldData().getLevelName();
		return "?";
	}

	public static String dimension(Minecraft mc) {
		return mc.level.dimension().identifier().toString();
	}
}
