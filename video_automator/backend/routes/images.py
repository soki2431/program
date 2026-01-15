"""Image upload and management endpoints."""

from flask import Blueprint, request, jsonify, current_app
import os
import uuid
from werkzeug.utils import secure_filename
from PIL import Image

images_bp = Blueprint('images', __name__)

# Store image metadata in memory (in production, use a database)
image_store = {}

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
THUMBNAIL_SIZE = (200, 200)


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@images_bp.route('/upload', methods=['POST'])
def upload_images():
    """
    Upload images.

    Request: multipart/form-data with image files
    Response: {success, images: [{id, filename, thumbnail_url, width, height}]}
    """
    if 'files' not in request.files and 'file' not in request.files:
        return jsonify({'success': False, 'error': 'No files provided'}), 400

    # Handle both single and multiple file uploads
    files = request.files.getlist('files') or request.files.getlist('file')

    if not files or all(f.filename == '' for f in files):
        return jsonify({'success': False, 'error': 'No files selected'}), 400

    uploaded_images = []
    errors = []

    images_folder = os.path.join(current_app.config['UPLOAD_FOLDER'], 'images')
    thumbs_folder = os.path.join(images_folder, 'thumbs')

    for file in files:
        if file.filename == '':
            continue

        if not allowed_file(file.filename):
            errors.append(f'{file.filename}: Invalid file type')
            continue

        try:
            # Generate unique ID
            image_id = f"img_{str(uuid.uuid4())[:8]}"

            # Secure the filename
            original_filename = secure_filename(file.filename)
            extension = original_filename.rsplit('.', 1)[1].lower()
            filename = f"{image_id}.{extension}"

            # Save original file
            filepath = os.path.join(images_folder, filename)
            file.save(filepath)

            # Open image and get dimensions
            with Image.open(filepath) as img:
                width, height = img.size

                # Create thumbnail
                img_thumb = img.copy()
                img_thumb.thumbnail(THUMBNAIL_SIZE, Image.LANCZOS)
                thumb_filename = f"{image_id}_thumb.{extension}"
                thumb_path = os.path.join(thumbs_folder, thumb_filename)
                img_thumb.save(thumb_path)

            # Store metadata
            image_info = {
                'id': image_id,
                'filename': original_filename,
                'filepath': filepath,
                'thumbnail_url': f'/uploads/images/thumbs/{thumb_filename}',
                'full_url': f'/uploads/images/{filename}',
                'width': width,
                'height': height
            }

            image_store[image_id] = image_info
            uploaded_images.append(image_info)

        except Exception as e:
            errors.append(f'{file.filename}: {str(e)}')

    return jsonify({
        'success': len(uploaded_images) > 0,
        'images': uploaded_images,
        'errors': errors if errors else None
    })


@images_bp.route('/list', methods=['GET'])
def list_images():
    """Get list of all uploaded images."""
    images = list(image_store.values())
    return jsonify({
        'success': True,
        'images': images,
        'count': len(images)
    })


@images_bp.route('/delete/<image_id>', methods=['DELETE'])
def delete_image(image_id):
    """Delete an image."""
    if image_id not in image_store:
        return jsonify({'success': False, 'error': 'Image not found'}), 404

    try:
        image_info = image_store[image_id]

        # Delete files
        if os.path.exists(image_info['filepath']):
            os.remove(image_info['filepath'])

        thumb_path = os.path.join(
            current_app.config['UPLOAD_FOLDER'],
            image_info['thumbnail_url'].lstrip('/')
        )
        if os.path.exists(thumb_path):
            os.remove(thumb_path)

        # Remove from store
        del image_store[image_id]

        return jsonify({'success': True, 'message': 'Image deleted'})

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


def get_image_store():
    """Get the image store (for use by other modules)."""
    return image_store
