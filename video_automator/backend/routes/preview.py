"""Preview generation endpoints."""

from flask import Blueprint, request, jsonify, current_app
import os
import uuid
import threading

from routes.audio import audio_store
from routes.images import image_store
from routes.segments import segment_assignments
from services.video_builder import VideoBuilder

preview_bp = Blueprint('preview', __name__)

# Store preview jobs
preview_jobs = {}


@preview_bp.route('/generate', methods=['POST'])
def generate_preview():
    """
    Generate quick preview video.

    Request: {audio_id, segments, settings}
    Response: {success, preview_url} or {success, job_id} for async
    """
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    audio_id = data.get('audio_id')
    segments = data.get('segments')
    settings = data.get('settings', {})

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    audio_info = audio_store[audio_id]

    try:
        # Use lower resolution for preview
        preview_settings = {
            'resolution': [540, 960],  # Half size
            'fps': 24,
            'effects': {
                'ken_burns': settings.get('ken_burns', True),
                'color_grade': True,
                'saturation': settings.get('saturation', 0.78),
                'contrast': settings.get('contrast', 1.18),
                'brightness': 0.96,
                'vignette': False,  # Skip for speed
                'grain': False  # Skip for speed
            }
        }

        # Get image paths
        assignments = segment_assignments.get(audio_id, {})
        image_paths = {}
        for seg_id, img_id in assignments.items():
            if img_id in image_store:
                image_paths[img_id] = image_store[img_id]['filepath']

        # Generate preview
        output_folder = current_app.config['OUTPUT_FOLDER']
        preview_filename = f"preview_{audio_id}_{uuid.uuid4().hex[:6]}.mp4"
        output_path = os.path.join(output_folder, preview_filename)

        builder = VideoBuilder(preview_settings)

        # Use segments from request or from store
        if not segments:
            segments = audio_info.get('segments', [])

        # Add image_id to segments from assignments
        for seg in segments:
            seg_id = seg['id']
            if str(seg_id) in assignments:
                seg['image_id'] = assignments[str(seg_id)]
            elif seg_id in assignments:
                seg['image_id'] = assignments[seg_id]

        builder.build_video(
            audio_path=audio_info['filepath'],
            segments=segments,
            image_paths=image_paths,
            output_path=output_path
        )

        return jsonify({
            'success': True,
            'preview_url': f'/output/{preview_filename}'
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@preview_bp.route('/generate-async', methods=['POST'])
def generate_preview_async():
    """Generate preview asynchronously."""
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    audio_id = data.get('audio_id')

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    job_id = f"preview_{uuid.uuid4().hex[:8]}"

    preview_jobs[job_id] = {
        'status': 'processing',
        'progress': 0,
        'message': 'Starting preview generation...',
        'output_url': None,
        'error': None
    }

    # Start background thread
    thread = threading.Thread(
        target=_generate_preview_background,
        args=(job_id, data, current_app.config.copy())
    )
    thread.daemon = True
    thread.start()

    return jsonify({
        'success': True,
        'job_id': job_id,
        'status': 'processing'
    })


@preview_bp.route('/status/<job_id>', methods=['GET'])
def get_preview_status(job_id):
    """Get preview generation status."""
    if job_id not in preview_jobs:
        return jsonify({'success': False, 'error': 'Job not found'}), 404

    job = preview_jobs[job_id]
    return jsonify({
        'success': True,
        'job_id': job_id,
        'status': job['status'],
        'progress': job['progress'],
        'message': job['message'],
        'output_url': job['output_url'],
        'error': job['error']
    })


def _generate_preview_background(job_id, data, config):
    """Background preview generation."""
    try:
        audio_id = data.get('audio_id')
        segments = data.get('segments')
        settings = data.get('settings', {})

        audio_info = audio_store[audio_id]

        def progress_callback(message, progress):
            preview_jobs[job_id]['message'] = message
            preview_jobs[job_id]['progress'] = progress

        progress_callback('Preparing preview...', 5)

        preview_settings = {
            'resolution': [540, 960],
            'fps': 24,
            'effects': {
                'ken_burns': settings.get('ken_burns', True),
                'color_grade': True,
                'saturation': settings.get('saturation', 0.78),
                'contrast': settings.get('contrast', 1.18),
                'brightness': 0.96,
                'vignette': False,
                'grain': False
            }
        }

        # Get image paths
        assignments = segment_assignments.get(audio_id, {})
        image_paths = {}
        for seg_id, img_id in assignments.items():
            if img_id in image_store:
                image_paths[img_id] = image_store[img_id]['filepath']

        output_folder = config['OUTPUT_FOLDER']
        preview_filename = f"preview_{audio_id}_{uuid.uuid4().hex[:6]}.mp4"
        output_path = os.path.join(output_folder, preview_filename)

        builder = VideoBuilder(preview_settings)

        if not segments:
            segments = audio_info.get('segments', [])

        for seg in segments:
            seg_id = seg['id']
            if str(seg_id) in assignments:
                seg['image_id'] = assignments[str(seg_id)]
            elif seg_id in assignments:
                seg['image_id'] = assignments[seg_id]

        builder.build_video(
            audio_path=audio_info['filepath'],
            segments=segments,
            image_paths=image_paths,
            output_path=output_path,
            progress_callback=progress_callback
        )

        preview_jobs[job_id]['status'] = 'complete'
        preview_jobs[job_id]['progress'] = 100
        preview_jobs[job_id]['message'] = 'Preview complete!'
        preview_jobs[job_id]['output_url'] = f'/output/{preview_filename}'

    except Exception as e:
        preview_jobs[job_id]['status'] = 'error'
        preview_jobs[job_id]['error'] = str(e)
        preview_jobs[job_id]['message'] = f'Error: {str(e)}'
