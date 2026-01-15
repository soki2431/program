"""Video rendering endpoints."""

from flask import Blueprint, request, jsonify, current_app
import os
import uuid
import threading

from routes.audio import audio_store
from routes.images import image_store
from routes.segments import segment_assignments
from services.video_builder import VideoBuilder

render_bp = Blueprint('render', __name__)

# Store render jobs
render_jobs = {}


@render_bp.route('/start', methods=['POST'])
def start_render():
    """
    Start full quality render.

    Request: {audio_id, segments, settings}
    Response: {success, job_id, status}
    """
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    audio_id = data.get('audio_id')
    segments = data.get('segments')
    settings = data.get('settings', {})

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    # Create job
    job_id = f"render_{uuid.uuid4().hex[:8]}"

    render_jobs[job_id] = {
        'status': 'processing',
        'progress': 0,
        'current_step': 'Initializing...',
        'output_url': None,
        'error': None
    }

    # Start background render
    thread = threading.Thread(
        target=_render_video_background,
        args=(job_id, audio_id, segments, settings, current_app.config.copy())
    )
    thread.daemon = True
    thread.start()

    return jsonify({
        'success': True,
        'job_id': job_id,
        'status': 'processing'
    })


@render_bp.route('/status/<job_id>', methods=['GET'])
def get_render_status(job_id):
    """
    Check render progress.

    Response: {job_id, status, progress, current_step, output_url}
    """
    if job_id not in render_jobs:
        return jsonify({'success': False, 'error': 'Job not found'}), 404

    job = render_jobs[job_id]
    return jsonify({
        'job_id': job_id,
        'status': job['status'],
        'progress': job['progress'],
        'current_step': job['current_step'],
        'output_url': job['output_url'],
        'error': job['error']
    })


@render_bp.route('/cancel/<job_id>', methods=['POST'])
def cancel_render(job_id):
    """Cancel a render job."""
    if job_id not in render_jobs:
        return jsonify({'success': False, 'error': 'Job not found'}), 404

    render_jobs[job_id]['status'] = 'cancelled'
    render_jobs[job_id]['current_step'] = 'Cancelled by user'

    return jsonify({
        'success': True,
        'message': 'Render cancelled'
    })


@render_bp.route('/list', methods=['GET'])
def list_render_jobs():
    """List all render jobs."""
    jobs = []
    for job_id, job in render_jobs.items():
        jobs.append({
            'job_id': job_id,
            'status': job['status'],
            'progress': job['progress'],
            'output_url': job['output_url']
        })
    return jsonify({
        'success': True,
        'jobs': jobs
    })


def _render_video_background(job_id, audio_id, segments, settings, config):
    """Background video rendering."""
    try:
        audio_info = audio_store[audio_id]

        def progress_callback(step, progress):
            if render_jobs[job_id]['status'] == 'cancelled':
                raise Exception('Render cancelled')
            render_jobs[job_id]['current_step'] = step
            render_jobs[job_id]['progress'] = progress

        progress_callback('Loading assets...', 5)

        # Build render settings
        render_settings = {
            'resolution': settings.get('resolution', [1080, 1920]),
            'fps': settings.get('fps', 30),
            'effects': settings.get('effects', {
                'ken_burns': True,
                'color_grade': True,
                'saturation': 0.78,
                'contrast': 1.18,
                'brightness': 0.96,
                'vignette': True,
                'vignette_strength': 0.4,
                'grain': True,
                'grain_opacity': 0.18
            })
        }

        # Get quality preset
        quality = settings.get('quality', 'medium')
        if quality == 'high':
            render_settings['crf'] = 18
        elif quality == 'low':
            render_settings['crf'] = 28
        else:
            render_settings['crf'] = 23

        # Get image paths from assignments
        assignments = segment_assignments.get(audio_id, {})
        image_paths = {}
        for seg_id, img_id in assignments.items():
            if img_id in image_store:
                image_paths[img_id] = image_store[img_id]['filepath']

        progress_callback('Preparing segments...', 10)

        # Get segments
        if not segments:
            segments = audio_info.get('segments', [])

        # Add image_id to segments from assignments
        for seg in segments:
            seg_id = seg['id']
            if str(seg_id) in assignments:
                seg['image_id'] = assignments[str(seg_id)]
            elif seg_id in assignments:
                seg['image_id'] = assignments[seg_id]

        # Output path
        output_folder = config['OUTPUT_FOLDER']
        output_filename = f"video_{audio_id}_{uuid.uuid4().hex[:6]}.mp4"
        output_path = os.path.join(output_folder, output_filename)

        # Build video
        builder = VideoBuilder(render_settings)
        builder.build_video(
            audio_path=audio_info['filepath'],
            segments=segments,
            image_paths=image_paths,
            output_path=output_path,
            progress_callback=progress_callback
        )

        render_jobs[job_id]['status'] = 'complete'
        render_jobs[job_id]['progress'] = 100
        render_jobs[job_id]['current_step'] = 'Complete!'
        render_jobs[job_id]['output_url'] = f'/output/{output_filename}'

    except Exception as e:
        if 'cancelled' in str(e).lower():
            render_jobs[job_id]['status'] = 'cancelled'
        else:
            render_jobs[job_id]['status'] = 'error'
            render_jobs[job_id]['error'] = str(e)
            render_jobs[job_id]['current_step'] = f'Error: {str(e)}'
