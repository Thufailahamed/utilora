import { mediaFixtures } from "./fixtures.ts";
import { createMediaHelpers, type MediaHelpers } from "./helpers.ts";
import { createAudioTools } from "./audio.ts";
import { createVideoTools } from "./video.ts";

/** Every media tool id, in catalog order (audio A1–A24, video V1–V18). */
export const MEDIA_TOOL_IDS = [
  "audio_trimmer",
  "audio_cutter",
  "audio_splitter",
  "audio_merger",
  "audio_speed_changer",
  "audio_pitch_changer",
  "reverse_audio",
  "audio_loop_maker",
  "audio_fade",
  "silence_remover",
  "audio_volume_booster",
  "audio_normalizer",
  "audio_equalizer",
  "audio_noise_reduction",
  "audio_compressor_limiter",
  "stereo_to_mono",
  "mono_to_stereo",
  "audio_channel_splitter",
  "audio_file_size_compressor",
  "universal_audio_converter",
  "audio_metadata_inspector",
  "audio_waveform_generator",
  "audio_spectrum_analyzer",
  "audio_tone_generator",
  "audio_stats_analyzer",
  "video_trim_planner",
  "video_splitter_planner",
  "video_cutter_planner",
  "video_merger_planner",
  "video_speed_planner",
  "video_loop_planner",
  "video_aspect_ratio_changer",
  "video_resolution_changer",
  "video_bitrate_changer",
  "video_frame_rate_changer",
  "video_compressor",
  "compress_video_to_target_size",
  "bulk_video_compressor",
  "video_thumbnail_generator",
  "video_to_gif_planner",
  "video_subtitle_editor",
  "gif_inspector",
  "gif_optimizer",
] as const;

export type MediaToolId = (typeof MEDIA_TOOL_IDS)[number];

export function createMediaTools(options: {
  define: Parameters<typeof createMediaHelpers>[0]["define"];
  maxLocalFileBytes: number;
}) {
  const helpers: MediaHelpers = createMediaHelpers({
    define: options.define,
    fixtures: mediaFixtures,
    maxLocalFileBytes: options.maxLocalFileBytes,
  });
  return [...createAudioTools(helpers), ...createVideoTools(helpers)];
}
