"""
B-Roll Finder API Routes

Endpoints for searching and downloading B-roll video clips
from various stock video sources.
"""

from flask import Blueprint, request, jsonify, send_file
from services.broll_finder import get_broll_finder, VideoOrientation
import os

broll_bp = Blueprint('broll', __name__)


@broll_bp.route('/search', methods=['GET'])
def search_clips():
    """
    Search for B-roll clips across configured sources.

    Query Parameters:
        q (str): Search query (required)
        sources (str): Comma-separated list of sources (pexels,pixabay)
        orientation (str): landscape, portrait, square, or all
        min_duration (int): Minimum duration in seconds
        max_duration (int): Maximum duration in seconds
        per_page (int): Results per page (default 20)
        page (int): Page number (default 1)

    Returns:
        JSON with search results and metadata
    """
    query = request.args.get('q', '').strip()

    if not query:
        return jsonify({
            "error": "Search query is required",
            "message": "Please provide a 'q' parameter with your search terms"
        }), 400

    # Parse sources
    sources_param = request.args.get('sources', '')
    sources = [s.strip() for s in sources_param.split(',') if s.strip()] if sources_param else None

    # Parse orientation
    orientation_param = request.args.get('orientation', 'all').lower()
    try:
        orientation = VideoOrientation(orientation_param)
    except ValueError:
        orientation = VideoOrientation.ALL

    # Parse duration filters
    min_duration = request.args.get('min_duration', type=int)
    max_duration = request.args.get('max_duration', type=int)

    # Parse pagination
    per_page = min(request.args.get('per_page', 20, type=int), 50)
    page = max(request.args.get('page', 1, type=int), 1)

    finder = get_broll_finder()
    results = finder.search(
        query=query,
        sources=sources,
        orientation=orientation,
        min_duration=min_duration,
        max_duration=max_duration,
        per_page=per_page,
        page=page
    )

    return jsonify(results)


@broll_bp.route('/download', methods=['POST'])
def download_clip():
    """
    Start downloading a B-roll clip.

    Request Body (JSON):
        clip_id (str): Unique clip identifier
        download_url (str): URL to download from
        quality (str): Quality level (sd, hd, full_hd, 4k)

    Returns:
        JSON with download job information
    """
    data = request.get_json()

    if not data:
        return jsonify({"error": "Request body is required"}), 400

    clip_id = data.get('clip_id')
    download_url = data.get('download_url')
    quality = data.get('quality', 'hd')

    if not clip_id or not download_url:
        return jsonify({
            "error": "Missing required fields",
            "message": "clip_id and download_url are required"
        }), 400

    finder = get_broll_finder()
    job = finder.download_clip(clip_id, download_url, quality)

    return jsonify(job)


@broll_bp.route('/download/status/<job_id>', methods=['GET'])
def download_status(job_id):
    """
    Get the status of a download job.

    Path Parameters:
        job_id (str): Download job ID

    Returns:
        JSON with job status and progress
    """
    finder = get_broll_finder()
    job = finder.get_download_status(job_id)

    if not job:
        return jsonify({
            "error": "Job not found",
            "message": f"No download job found with ID: {job_id}"
        }), 404

    return jsonify(job)


@broll_bp.route('/download/file/<job_id>', methods=['GET'])
def get_downloaded_file(job_id):
    """
    Get the downloaded file for a completed job.

    Path Parameters:
        job_id (str): Download job ID

    Returns:
        The video file or error JSON
    """
    finder = get_broll_finder()
    job = finder.get_download_status(job_id)

    if not job:
        return jsonify({
            "error": "Job not found",
            "message": f"No download job found with ID: {job_id}"
        }), 404

    if job['status'] != 'completed':
        return jsonify({
            "error": "Download not complete",
            "status": job['status'],
            "progress": job.get('progress', 0)
        }), 400

    filepath = job['filepath']
    if not os.path.exists(filepath):
        return jsonify({
            "error": "File not found",
            "message": "Downloaded file no longer exists"
        }), 404

    return send_file(
        filepath,
        mimetype='video/mp4',
        as_attachment=True,
        download_name=job['filename']
    )


@broll_bp.route('/topics', methods=['GET'])
def get_popular_topics():
    """
    Get a list of popular B-roll topics for inspiration.

    Returns:
        JSON with list of popular topics and categories
    """
    finder = get_broll_finder()
    topics = finder.get_popular_topics()
    return jsonify({
        "topics": topics,
        "total": len(topics)
    })


@broll_bp.route('/suggestions', methods=['GET'])
def get_suggestions():
    """
    Get search suggestions for a topic.

    Query Parameters:
        topic (str): Topic to get suggestions for

    Returns:
        JSON with list of related search suggestions
    """
    topic = request.args.get('topic', '').strip()

    if not topic:
        return jsonify({
            "error": "Topic is required",
            "message": "Please provide a 'topic' parameter"
        }), 400

    finder = get_broll_finder()
    suggestions = finder.get_clip_suggestions(topic)

    return jsonify({
        "topic": topic,
        "suggestions": suggestions
    })


@broll_bp.route('/api-status', methods=['GET'])
def api_status():
    """
    Check the status of configured API keys.

    Returns:
        JSON with API key status for each source
    """
    finder = get_broll_finder()

    return jsonify({
        "pexels": {
            "configured": bool(finder.pexels_api_key),
            "api_url": "https://www.pexels.com/api/"
        },
        "pixabay": {
            "configured": bool(finder.pixabay_api_key),
            "api_url": "https://pixabay.com/api/docs/"
        },
        "instructions": {
            "pexels": "Set PEXELS_API_KEY environment variable. Get free key at https://www.pexels.com/api/",
            "pixabay": "Set PIXABAY_API_KEY environment variable. Get free key at https://pixabay.com/api/docs/"
        }
    })


@broll_bp.route('/config', methods=['POST'])
def configure_api_keys():
    """
    Configure API keys for video sources.

    Request Body (JSON):
        pexels_api_key (str, optional): Pexels API key
        pixabay_api_key (str, optional): Pixabay API key

    Returns:
        JSON with updated configuration status
    """
    data = request.get_json()

    if not data:
        return jsonify({"error": "Request body is required"}), 400

    finder = get_broll_finder()

    if 'pexels_api_key' in data and data['pexels_api_key']:
        finder.pexels_api_key = data['pexels_api_key']

    if 'pixabay_api_key' in data and data['pixabay_api_key']:
        finder.pixabay_api_key = data['pixabay_api_key']

    return jsonify({
        "success": True,
        "pexels_configured": bool(finder.pexels_api_key),
        "pixabay_configured": bool(finder.pixabay_api_key)
    })
