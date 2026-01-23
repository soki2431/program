"""
Video Automator - Main Flask Application
A web-based video creation tool that transforms voiceover audio + images
into polished "Dark Documentary" style vertical videos.
"""

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import os
import uuid

from routes.audio import audio_bp
from routes.render import render_bp
from routes.preview import preview_bp
from routes.images import images_bp
from routes.segments import segments_bp
from routes.broll import broll_bp

app = Flask(__name__)
CORS(app)

# Configuration
app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
app.config['OUTPUT_FOLDER'] = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'output')
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB max upload

# Ensure directories exist
os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'audio'), exist_ok=True)
os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'images'), exist_ok=True)
os.makedirs(os.path.join(app.config['UPLOAD_FOLDER'], 'images', 'thumbs'), exist_ok=True)
os.makedirs(app.config['OUTPUT_FOLDER'], exist_ok=True)

# Register blueprints
app.register_blueprint(audio_bp, url_prefix='/api/audio')
app.register_blueprint(render_bp, url_prefix='/api/render')
app.register_blueprint(preview_bp, url_prefix='/api/preview')
app.register_blueprint(images_bp, url_prefix='/api/images')
app.register_blueprint(segments_bp, url_prefix='/api/segments')
app.register_blueprint(broll_bp, url_prefix='/api/broll')

# Ensure B-roll download directory exists
os.makedirs(os.path.join(os.path.dirname(os.path.dirname(__file__)), 'downloads', 'broll'), exist_ok=True)


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({
        'status': 'healthy',
        'message': 'Video Automator API is running'
    })


@app.route('/uploads/<path:filename>')
def serve_upload(filename):
    """Serve uploaded files."""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


@app.route('/output/<path:filename>')
def serve_output(filename):
    """Serve output files."""
    return send_from_directory(app.config['OUTPUT_FOLDER'], filename)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
