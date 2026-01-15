"""Video builder service for composing final videos."""

from moviepy.editor import (
    ImageClip, AudioFileClip, CompositeVideoClip,
    concatenate_videoclips, VideoFileClip, ColorClip
)
from PIL import Image, ImageEnhance
import numpy as np
import random
import os


class VideoBuilder:
    """Service for building videos from audio and images."""

    def __init__(self, settings: dict):
        """
        Initialize video builder with settings.

        Args:
            settings: Dictionary containing:
                - resolution: [width, height] e.g., [1080, 1920]
                - fps: Frame rate (default 30)
                - effects: Effect settings dict
        """
        self.settings = settings
        self.output_width = settings.get('resolution', [1080, 1920])[0]
        self.output_height = settings.get('resolution', [1080, 1920])[1]
        self.fps = settings.get('fps', 30)

        # Effect settings
        self.effects = settings.get('effects', {})

        # Motion tracking to avoid repetition
        self.last_motion = None
        self.motion_types = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'pan_up', 'pan_down']

        # Pre-compute vignette mask if needed
        self._vignette_mask = None

    def build_video(self, audio_path: str, segments: list, image_paths: dict,
                    output_path: str, progress_callback=None):
        """
        Build the final video.

        Args:
            audio_path: Path to voiceover audio
            segments: List of segment dicts with timing and image assignments
            image_paths: Dict mapping image_id to file path
            output_path: Where to save the final video
            progress_callback: Function to call with (message, progress_percent)
        """
        clips = []
        total_segments = len(segments)

        for i, segment in enumerate(segments):
            if progress_callback:
                progress = int((i / total_segments) * 70)
                progress_callback(f"Processing segment {i + 1}/{total_segments}", progress)

            duration = segment['end'] - segment['start']

            # Get assigned image or use black
            image_id = segment.get('image_id')
            if image_id and image_id in image_paths:
                img_path = image_paths[image_id]
                clip = self._create_image_clip(img_path, duration, i, total_segments)
            else:
                # No image assigned — black screen
                clip = ColorClip(
                    size=(self.output_width, self.output_height),
                    color=(0, 0, 0),
                    duration=duration
                )

            clips.append(clip)

        if progress_callback:
            progress_callback("Concatenating clips...", 70)

        # Concatenate all clips (hard cuts)
        if clips:
            final = concatenate_videoclips(clips, method='compose')
        else:
            # Create a black clip if no segments
            final = ColorClip(
                size=(self.output_width, self.output_height),
                color=(0, 0, 0),
                duration=1
            )

        # Apply grain overlay if enabled and asset exists
        if progress_callback:
            progress_callback("Applying effects...", 80)

        assets_path = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
            'assets', 'film_grain.mp4'
        )
        if self.effects.get('grain') and os.path.exists(assets_path):
            final = self._apply_grain_overlay(final, assets_path)

        # Add audio
        if progress_callback:
            progress_callback("Adding audio...", 90)

        audio = AudioFileClip(audio_path)
        final = final.set_audio(audio)

        # Ensure video duration matches audio
        if final.duration != audio.duration:
            final = final.set_duration(audio.duration)

        # Render
        if progress_callback:
            progress_callback("Rendering final video...", 95)

        # Get quality setting
        crf = self.settings.get('crf', 23)

        final.write_videofile(
            output_path,
            fps=self.fps,
            codec='libx264',
            audio_codec='aac',
            verbose=False,
            logger=None,
            ffmpeg_params=['-crf', str(crf)]
        )

        # Clean up
        final.close()
        audio.close()
        for clip in clips:
            clip.close()

        if progress_callback:
            progress_callback("Complete!", 100)

        return output_path

    def _create_image_clip(self, img_path: str, duration: float, index: int, total: int):
        """Create a single image clip with fitting, motion, and effects."""
        # Load and fit image to canvas
        img = Image.open(img_path).convert('RGB')
        img_fitted = self._fit_image_to_canvas(img)
        img_array = np.array(img_fitted)

        # Create base clip
        clip = ImageClip(img_array).set_duration(duration)

        # Apply Ken Burns motion
        if self.effects.get('ken_burns', True):
            motion = self._select_motion(index, total)
            clip = self._apply_motion(clip, motion, duration)

        # Apply color grading
        if self.effects.get('color_grade', True):
            clip = self._apply_color_grade(clip)

        # Apply vignette
        if self.effects.get('vignette', True):
            clip = self._apply_vignette(clip)

        return clip

    def _fit_image_to_canvas(self, img: Image.Image) -> Image.Image:
        """
        Scale image to fill canvas completely (crop to fill).
        Adds slight overscale for Ken Burns motion room.
        """
        img_aspect = img.width / img.height
        canvas_aspect = self.output_width / self.output_height

        # Scale factor with 10% overscale for motion
        overscale = 1.10

        if img_aspect > canvas_aspect:
            # Image is wider — fit to height, crop sides
            new_height = int(self.output_height * overscale)
            new_width = int(new_height * img_aspect)
        else:
            # Image is taller — fit to width, crop top/bottom
            new_width = int(self.output_width * overscale)
            new_height = int(new_width / img_aspect)

        img_resized = img.resize((new_width, new_height), Image.LANCZOS)

        # Center crop to canvas size (with overscale)
        canvas_w = int(self.output_width * overscale)
        canvas_h = int(self.output_height * overscale)

        left = (new_width - canvas_w) // 2
        top = (new_height - canvas_h) // 2
        right = left + canvas_w
        bottom = top + canvas_h

        img_cropped = img_resized.crop((left, top, right, bottom))

        return img_cropped

    def _select_motion(self, index: int, total: int) -> str:
        """
        Select motion type with rules:
        - First image: always zoom_in
        - Last image: always zoom_out
        - Never repeat same motion twice
        - Alternate between zoom and pan categories
        """
        if index == 0:
            self.last_motion = 'zoom_in'
            return 'zoom_in'

        if index == total - 1:
            self.last_motion = 'zoom_out'
            return 'zoom_out'

        # Exclude last motion
        candidates = [m for m in self.motion_types if m != self.last_motion]

        # Prefer alternating categories
        if self.last_motion and 'zoom' in self.last_motion:
            # Prefer pans after zoom
            pan_options = [m for m in candidates if 'pan' in m]
            if pan_options and random.random() > 0.3:
                candidates = pan_options
        elif self.last_motion and 'pan' in self.last_motion:
            # Prefer zooms after pan
            zoom_options = [m for m in candidates if 'zoom' in m]
            if zoom_options and random.random() > 0.3:
                candidates = zoom_options

        selected = random.choice(candidates)
        self.last_motion = selected
        return selected

    def _apply_motion(self, clip, motion: str, duration: float):
        """Apply Ken Burns motion effect to clip."""
        w, h = clip.size
        target_w, target_h = self.output_width, self.output_height

        # Motion parameters
        scale_start, scale_end = 1.0, 1.0
        x_start, x_end = 0, 0
        y_start, y_end = 0, 0

        pan_distance = 0.03  # 3% of frame

        if motion == 'zoom_in':
            scale_start, scale_end = 1.0, 1.10
        elif motion == 'zoom_out':
            scale_start, scale_end = 1.10, 1.0
        elif motion == 'pan_left':
            x_start, x_end = w * pan_distance, -w * pan_distance
        elif motion == 'pan_right':
            x_start, x_end = -w * pan_distance, w * pan_distance
        elif motion == 'pan_up':
            y_start, y_end = h * pan_distance, -h * pan_distance
        elif motion == 'pan_down':
            y_start, y_end = -h * pan_distance, h * pan_distance

        def transform(get_frame, t):
            frame = get_frame(t)
            progress = t / duration if duration > 0 else 0  # Linear 0 to 1

            # Interpolate values
            scale = scale_start + (scale_end - scale_start) * progress
            x_offset = x_start + (x_end - x_start) * progress
            y_offset = y_start + (y_end - y_start) * progress

            # Apply transform using PIL
            img = Image.fromarray(frame)

            # Scale
            new_w = int(w * scale)
            new_h = int(h * scale)
            img_scaled = img.resize((new_w, new_h), Image.LANCZOS)

            # Calculate crop with offset
            cx = (new_w - target_w) // 2 + int(x_offset)
            cy = (new_h - target_h) // 2 + int(y_offset)

            # Clamp to valid range
            cx = max(0, min(cx, new_w - target_w))
            cy = max(0, min(cy, new_h - target_h))

            img_cropped = img_scaled.crop((cx, cy, cx + target_w, cy + target_h))

            return np.array(img_cropped)

        return clip.fl(transform)

    def _apply_color_grade(self, clip):
        """Apply dark documentary color grading."""
        saturation = self.effects.get('saturation', 0.78)
        contrast = self.effects.get('contrast', 1.18)
        brightness = self.effects.get('brightness', 0.96)

        def grade(frame):
            img = Image.fromarray(frame)

            # Saturation
            enhancer = ImageEnhance.Color(img)
            img = enhancer.enhance(saturation)

            # Contrast
            enhancer = ImageEnhance.Contrast(img)
            img = enhancer.enhance(contrast)

            # Brightness
            enhancer = ImageEnhance.Brightness(img)
            img = enhancer.enhance(brightness)

            return np.array(img)

        return clip.fl_image(grade)

    def _apply_vignette(self, clip):
        """Apply dark vignette to corners."""
        strength = self.effects.get('vignette_strength', 0.4)

        # Compute vignette mask once
        if self._vignette_mask is None or self._vignette_mask.shape[:2] != (self.output_height, self.output_width):
            h, w = self.output_height, self.output_width
            Y, X = np.ogrid[:h, :w]
            center_y, center_x = h / 2, w / 2

            # Distance from center, normalized
            dist = np.sqrt((X - center_x) ** 2 + (Y - center_y) ** 2)
            max_dist = np.sqrt(center_x ** 2 + center_y ** 2)
            dist_norm = dist / max_dist

            # Vignette falloff (stronger at edges)
            vignette = 1 - (dist_norm ** 2) * strength
            vignette = np.clip(vignette, 0, 1)
            self._vignette_mask = np.dstack([vignette, vignette, vignette])

        vignette_3ch = self._vignette_mask

        def apply_vig(frame):
            return (frame * vignette_3ch).astype(np.uint8)

        return clip.fl_image(apply_vig)

    def _apply_grain_overlay(self, clip, grain_path: str):
        """Overlay film grain on the entire video."""
        grain_opacity = self.effects.get('grain_opacity', 0.18)

        try:
            grain_clip = VideoFileClip(grain_path).loop(duration=clip.duration)
            grain_clip = grain_clip.resize((self.output_width, self.output_height))
            grain_clip = grain_clip.set_opacity(grain_opacity)

            return CompositeVideoClip([clip, grain_clip])
        except Exception:
            # If grain overlay fails, return original clip
            return clip
