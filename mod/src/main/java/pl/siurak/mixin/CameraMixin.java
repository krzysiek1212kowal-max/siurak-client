package pl.siurak.mixin;

import com.llamalad7.mixinextras.injector.ModifyReturnValue;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;
import pl.siurak.Siurak;

@Mixin(Camera.class)
public class CameraMixin {
	@ModifyReturnValue(method = "calculateFov", at = @At("RETURN"))
	private float siurak$zoom(float fov) {
		return Siurak.zooming ? fov / Math.max(2, Siurak.config.zoom) : fov;
	}

	// Freelook: kamera uzywa wlasnych katow. Punkt zaczepienia NIESPRAWDZONY dla 26.3.
	@ModifyArg(method = "alignWithEntity", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/Camera;setRotation(FF)V"), index = 0)
	private float siurak$yaw(float yaw) {
		return Siurak.freelook ? Siurak.lookYaw : yaw;
	}

	@ModifyArg(method = "alignWithEntity", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/Camera;setRotation(FF)V"), index = 1)
	private float siurak$pitch(float pitch) {
		return Siurak.freelook ? Siurak.lookPitch : pitch;
	}
}
