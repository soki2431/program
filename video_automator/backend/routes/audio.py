"""Audio upload and analysis endpoints."""

from flask import Blueprint, request, jsonify, current_app
import os
import uuid
from werkzeug.utils import secure_filename
from pydub import AudioSegment

from services.transcription import TranscriptionService

audio_bp = Blueprint('audio', __name__)

# Store audio metadata in memory (in production, use a database)
audio_store = {}

# Initialize transcription service
transcription_service = None


def get_transcription_service():
    """Lazy load transcription service."""
    global transcription_service
    if transcription_service is None:
        transcription_service = TranscriptionService()
    return transcription_service


ALLOWED_EXTENSIONS = {'mp3', 'wav', 'ogg', 'm4a', 'flac'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@audio_bp.route('/upload', methods=['POST'])
def upload_audio():
    """
    Upload audio file for analysis.

    Request: multipart/form-data with audio file
    Response: {success, audio_id, duration, filename}
    """
    if 'file' not in request.files:
        return jsonify({'success': False, 'error': 'No file provided'}), 400

    file = request.files['file']

    if file.filename == '':
        return jsonify({'success': False, 'error': 'No file selected'}), 400

    if not allowed_file(file.filename):
        return jsonify({
            'success': False,
            'error': f'Invalid file type. Allowed: {", ".join(ALLOWED_EXTENSIONS)}'
        }), 400

    try:
        # Generate unique ID
        audio_id = str(uuid.uuid4())[:8]

        # Secure the filename
        original_filename = secure_filename(file.filename)
        extension = original_filename.rsplit('.', 1)[1].lower()
        filename = f"{audio_id}.{extension}"

        # Save file
        audio_folder = os.path.join(current_app.config['UPLOAD_FOLDER'], 'audio')
        filepath = os.path.join(audio_folder, filename)
        file.save(filepath)

        # Get duration using pydub
        audio = AudioSegment.from_file(filepath)
        duration = len(audio) / 1000.0  # Convert ms to seconds

        # Store metadata
        audio_store[audio_id] = {
            'id': audio_id,
            'filename': original_filename,
            'filepath': filepath,
            'duration': round(duration, 2),
            'segments': None
        }

        return jsonify({
            'success': True,
            'audio_id': audio_id,
            'duration': round(duration, 2),
            'filename': original_filename
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@audio_bp.route('/analyze', methods=['POST'])
def analyze_audio():
    """
    Transcribe audio and get segments.

    Request: {audio_id}
    Response: {success, segments, total_duration, segment_count}
    """
    data = request.get_json()

    if not data or 'audio_id' not in data:
        return jsonify({'success': False, 'error': 'audio_id required'}), 400

    audio_id = data['audio_id']

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    try:
        audio_info = audio_store[audio_id]
        filepath = audio_info['filepath']

        # Transcribe with Whisper
        service = get_transcription_service()
        result = service.transcribe(filepath)

        # Store segments
        audio_store[audio_id]['segments'] = result['segments']

        return jsonify({
            'success': True,
            'segments': result['segments'],
            'total_duration': result['total_duration'],
            'segment_count': result['segment_count'],
            'full_text': result.get('full_text', '')
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@audio_bp.route('/info/<audio_id>', methods=['GET'])
def get_audio_info(audio_id):
    """Get audio file information."""
    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    info = audio_store[audio_id]
    return jsonify({
        'success': True,
        'audio_id': info['id'],
        'filename': info['filename'],
        'duration': info['duration'],
        'has_segments': info['segments'] is not None
    })


@audio_bp.route('/word-timestamps/<audio_id>', methods=['GET'])
def get_word_timestamps(audio_id):
    """Get word-level timestamps for precise splitting."""
    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    try:
        audio_info = audio_store[audio_id]
        filepath = audio_info['filepath']

        service = get_transcription_service()
        words = service.get_word_timestamps(filepath)

        return jsonify({
            'success': True,
            'words': words
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


def get_audio_store():
    """Get the audio store (for use by other modules)."""
    return audio_store
