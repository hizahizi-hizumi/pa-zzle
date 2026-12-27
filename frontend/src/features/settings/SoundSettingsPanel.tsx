import { createLucideIcon, Music, Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { playSoundEffectsVolumePreview } from "@/components/app-decision-sound";
import { VolumeSettingRow } from "@/features/settings/SoundSettingsPanel/VolumeSettingRow";
import { backgroundMusicVolumeSetting } from "@/lib/audio/background-music-setting";
import { soundEffectsVolumeSetting } from "@/lib/audio/sound-effects-setting";

const MusicOff = createLucideIcon("music-off", [
  ["path", { d: "M9 18V5l12-2v13", key: "music-stem" }],
  ["circle", { cx: "6", cy: "18", r: "3", key: "music-left-head" }],
  ["circle", { cx: "18", cy: "16", r: "3", key: "music-right-head" }],
  ["path", { d: "m2 2 20 20", key: "off-slash" }],
]);

function commitSoundEffectsVolume(volume: number) {
  soundEffectsVolumeSetting.commitVolume(volume);
  playSoundEffectsVolumePreview();
}

export function SoundSettingsPanel() {
  const soundEffectsVolume = useSyncExternalStore(
    soundEffectsVolumeSetting.subscribe,
    soundEffectsVolumeSetting.getVolume,
  );
  const backgroundMusicVolume = useSyncExternalStore(
    backgroundMusicVolumeSetting.subscribe,
    backgroundMusicVolumeSetting.getVolume,
  );

  return (
    <div className="grid gap-4 py-1">
      <VolumeSettingRow
        label="効果音"
        volume={soundEffectsVolume}
        icon={Volume2}
        mutedIcon={VolumeX}
        onChange={soundEffectsVolumeSetting.setVolume}
        onCommit={commitSoundEffectsVolume}
        onToggleMuted={soundEffectsVolumeSetting.toggleMuted}
      />
      <VolumeSettingRow
        label="BGM"
        volume={backgroundMusicVolume}
        icon={Music}
        mutedIcon={MusicOff}
        onChange={backgroundMusicVolumeSetting.setVolume}
        onCommit={backgroundMusicVolumeSetting.commitVolume}
        onToggleMuted={backgroundMusicVolumeSetting.toggleMuted}
      />
    </div>
  );
}
