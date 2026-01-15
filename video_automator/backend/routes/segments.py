"""Segment management endpoints."""

from flask import Blueprint, request, jsonify
from routes.audio import audio_store

segments_bp = Blueprint('segments', __name__)

# Store segment-image assignments in memory
segment_assignments = {}


@segments_bp.route('/update', methods=['POST'])
def update_segments():
    """
    Update segment timing, merge, split, etc.

    Request: {audio_id, action, segment_id, data}
    Response: {success, segments}
    """
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    audio_id = data.get('audio_id')
    action = data.get('action')
    segment_id = data.get('segment_id')
    action_data = data.get('data', {})

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    segments = audio_store[audio_id].get('segments', [])

    if not segments:
        return jsonify({'success': False, 'error': 'No segments available'}), 400

    try:
        if action == 'adjust_timing':
            segments = adjust_timing(segments, segment_id, action_data)
        elif action == 'merge':
            segments = merge_segments(segments, segment_id)
        elif action == 'split':
            segments = split_segment(segments, segment_id, action_data)
        elif action == 'delete':
            segments = delete_segment(segments, segment_id, action_data)
        elif action == 'add':
            segments = add_segment(segments, action_data)
        elif action == 'edit_text':
            segments = edit_segment_text(segments, segment_id, action_data)
        else:
            return jsonify({'success': False, 'error': f'Unknown action: {action}'}), 400

        # Update stored segments
        audio_store[audio_id]['segments'] = segments

        return jsonify({
            'success': True,
            'segments': segments,
            'segment_count': len(segments)
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@segments_bp.route('/assign-image', methods=['POST'])
def assign_image():
    """
    Assign an image to a segment.

    Request: {segment_id, image_id}
    Response: {success, message}
    """
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    segment_id = data.get('segment_id')
    image_id = data.get('image_id')
    audio_id = data.get('audio_id')

    if segment_id is None:
        return jsonify({'success': False, 'error': 'segment_id required'}), 400

    # Store assignment
    if audio_id not in segment_assignments:
        segment_assignments[audio_id] = {}

    if image_id:
        segment_assignments[audio_id][segment_id] = image_id
    elif segment_id in segment_assignments.get(audio_id, {}):
        # Remove assignment if image_id is None
        del segment_assignments[audio_id][segment_id]

    return jsonify({
        'success': True,
        'message': 'Image assigned to segment' if image_id else 'Image removed from segment'
    })


@segments_bp.route('/assignments/<audio_id>', methods=['GET'])
def get_assignments(audio_id):
    """Get all image assignments for an audio."""
    assignments = segment_assignments.get(audio_id, {})
    return jsonify({
        'success': True,
        'assignments': assignments
    })


@segments_bp.route('/bulk-update', methods=['POST'])
def bulk_update_segments():
    """
    Bulk update segments (for undo/redo or full state restore).

    Request: {audio_id, segments}
    Response: {success, segments}
    """
    data = request.get_json()

    if not data:
        return jsonify({'success': False, 'error': 'No data provided'}), 400

    audio_id = data.get('audio_id')
    segments = data.get('segments')

    if audio_id not in audio_store:
        return jsonify({'success': False, 'error': 'Audio not found'}), 404

    if not segments:
        return jsonify({'success': False, 'error': 'No segments provided'}), 400

    # Update stored segments
    audio_store[audio_id]['segments'] = segments

    return jsonify({
        'success': True,
        'segments': segments,
        'segment_count': len(segments)
    })


# Helper functions for segment operations

def adjust_timing(segments, segment_id, data):
    """Adjust segment timing."""
    new_start = data.get('new_start')
    new_end = data.get('new_end')

    for i, seg in enumerate(segments):
        if seg['id'] == segment_id:
            if new_start is not None:
                segments[i]['start'] = round(new_start, 2)
            if new_end is not None:
                segments[i]['end'] = round(new_end, 2)
            segments[i]['duration'] = round(segments[i]['end'] - segments[i]['start'], 2)

            # Adjust adjacent segments
            if new_end is not None and i + 1 < len(segments):
                segments[i + 1]['start'] = round(new_end, 2)
                segments[i + 1]['duration'] = round(
                    segments[i + 1]['end'] - segments[i + 1]['start'], 2
                )
            if new_start is not None and i > 0:
                segments[i - 1]['end'] = round(new_start, 2)
                segments[i - 1]['duration'] = round(
                    segments[i - 1]['end'] - segments[i - 1]['start'], 2
                )
            break

    return segments


def merge_segments(segments, segment_id):
    """Merge segment with the next one."""
    for i, seg in enumerate(segments):
        if seg['id'] == segment_id and i + 1 < len(segments):
            next_seg = segments[i + 1]

            # Merge text and timing
            segments[i]['text'] = f"{seg['text']} {next_seg['text']}"
            segments[i]['end'] = next_seg['end']
            segments[i]['duration'] = round(segments[i]['end'] - segments[i]['start'], 2)

            # Remove next segment
            segments.pop(i + 1)

            # Renumber remaining segments
            for j in range(i + 1, len(segments)):
                segments[j]['id'] = j + 1

            break

    return segments


def split_segment(segments, segment_id, data):
    """Split segment at specified time."""
    split_time = data.get('split_time')

    if split_time is None:
        raise ValueError('split_time required')

    for i, seg in enumerate(segments):
        if seg['id'] == segment_id:
            if not (seg['start'] < split_time < seg['end']):
                raise ValueError('split_time must be within segment bounds')

            # Create two new segments
            new_seg1 = {
                'id': seg['id'],
                'start': seg['start'],
                'end': round(split_time, 2),
                'duration': round(split_time - seg['start'], 2),
                'text': seg['text']  # Text stays with first segment
            }

            new_seg2 = {
                'id': seg['id'] + 1,
                'start': round(split_time, 2),
                'end': seg['end'],
                'duration': round(seg['end'] - split_time, 2),
                'text': ''  # Empty text for second segment
            }

            # Replace and insert
            segments[i] = new_seg1
            segments.insert(i + 1, new_seg2)

            # Renumber remaining segments
            for j in range(i + 2, len(segments)):
                segments[j]['id'] = j + 1

            break

    return segments


def delete_segment(segments, segment_id, data):
    """Delete a segment."""
    behavior = data.get('behavior', 'extend_previous')

    for i, seg in enumerate(segments):
        if seg['id'] == segment_id:
            if behavior == 'extend_previous' and i > 0:
                # Extend previous segment to cover this time
                segments[i - 1]['end'] = seg['end']
                segments[i - 1]['duration'] = round(
                    segments[i - 1]['end'] - segments[i - 1]['start'], 2
                )
            elif behavior == 'extend_next' and i + 1 < len(segments):
                # Extend next segment to cover this time
                segments[i + 1]['start'] = seg['start']
                segments[i + 1]['duration'] = round(
                    segments[i + 1]['end'] - segments[i + 1]['start'], 2
                )
            # 'black_screen' behavior - just delete, gap will be black

            # Remove segment
            segments.pop(i)

            # Renumber remaining segments
            for j in range(i, len(segments)):
                segments[j]['id'] = j + 1

            break

    return segments


def add_segment(segments, data):
    """Add a new segment."""
    start_time = data.get('start')
    end_time = data.get('end')
    text = data.get('text', '')
    insert_at = data.get('insert_at', len(segments))

    if start_time is None or end_time is None:
        raise ValueError('start and end times required')

    new_segment = {
        'id': insert_at + 1,
        'start': round(start_time, 2),
        'end': round(end_time, 2),
        'duration': round(end_time - start_time, 2),
        'text': text
    }

    # Insert at position
    segments.insert(insert_at, new_segment)

    # Renumber all segments
    for i, seg in enumerate(segments):
        seg['id'] = i + 1

    return segments


def edit_segment_text(segments, segment_id, data):
    """Edit segment text."""
    new_text = data.get('text', '')

    for seg in segments:
        if seg['id'] == segment_id:
            seg['text'] = new_text
            break

    return segments


def get_segment_assignments():
    """Get segment assignments store (for use by other modules)."""
    return segment_assignments
