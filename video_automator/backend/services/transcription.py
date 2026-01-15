"""Whisper transcription service for audio analysis."""

import whisper
import os


class TranscriptionService:
    """Service for transcribing audio using OpenAI Whisper."""

    def __init__(self, model_name: str = "base"):
        """
        Initialize the transcription service.

        Args:
            model_name: Whisper model to use. Options: "tiny", "base", "small", "medium", "large"
                       "base" is a good balance of speed and accuracy.
        """
        self.model_name = model_name
        self.model = None

    def _load_model(self):
        """Lazy load the Whisper model."""
        if self.model is None:
            print(f"Loading Whisper model '{self.model_name}'...")
            self.model = whisper.load_model(self.model_name)
            print("Whisper model loaded successfully.")

    def transcribe(self, audio_path: str) -> dict:
        """
        Transcribe audio and return segments with timestamps.

        Args:
            audio_path: Path to the audio file.

        Returns:
            Dictionary with segments, total_duration, segment_count, and full_text.
        """
        if not os.path.exists(audio_path):
            raise FileNotFoundError(f"Audio file not found: {audio_path}")

        self._load_model()

        # Transcribe with word timestamps for precise segmentation
        result = self.model.transcribe(
            audio_path,
            word_timestamps=True,
            verbose=False
        )

        segments = []
        for i, seg in enumerate(result['segments']):
            segments.append({
                'id': i + 1,
                'start': round(seg['start'], 2),
                'end': round(seg['end'], 2),
                'duration': round(seg['end'] - seg['start'], 2),
                'text': seg['text'].strip()
            })

        total_duration = 0
        if segments:
            total_duration = round(segments[-1]['end'], 2)

        return {
            'segments': segments,
            'total_duration': total_duration,
            'segment_count': len(segments),
            'full_text': result['text'].strip()
        }

    def get_word_timestamps(self, audio_path: str) -> list:
        """
        Get word-level timestamps for precise splitting.

        Args:
            audio_path: Path to the audio file.

        Returns:
            List of words with start and end timestamps.
        """
        if not os.path.exists(audio_path):
            raise FileNotFoundError(f"Audio file not found: {audio_path}")

        self._load_model()

        result = self.model.transcribe(
            audio_path,
            word_timestamps=True,
            verbose=False
        )

        words = []
        for segment in result['segments']:
            if 'words' in segment:
                for word in segment['words']:
                    words.append({
                        'word': word['word'].strip(),
                        'start': round(word['start'], 2),
                        'end': round(word['end'], 2)
                    })

        return words

    def transcribe_with_options(self, audio_path: str, options: dict = None) -> dict:
        """
        Transcribe audio with custom options.

        Args:
            audio_path: Path to the audio file.
            options: Dictionary of Whisper options (language, task, etc.)

        Returns:
            Transcription result.
        """
        if not os.path.exists(audio_path):
            raise FileNotFoundError(f"Audio file not found: {audio_path}")

        self._load_model()

        opts = options or {}

        result = self.model.transcribe(
            audio_path,
            word_timestamps=True,
            verbose=False,
            **opts
        )

        segments = []
        for i, seg in enumerate(result['segments']):
            segment_data = {
                'id': i + 1,
                'start': round(seg['start'], 2),
                'end': round(seg['end'], 2),
                'duration': round(seg['end'] - seg['start'], 2),
                'text': seg['text'].strip()
            }

            # Include word-level data if available
            if 'words' in seg:
                segment_data['words'] = [
                    {
                        'word': w['word'].strip(),
                        'start': round(w['start'], 2),
                        'end': round(w['end'], 2)
                    }
                    for w in seg['words']
                ]

            segments.append(segment_data)

        return {
            'segments': segments,
            'total_duration': round(segments[-1]['end'], 2) if segments else 0,
            'segment_count': len(segments),
            'full_text': result['text'].strip(),
            'language': result.get('language', 'unknown')
        }
