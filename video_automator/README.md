# Video Automator

A web-based video creation tool that transforms voiceover audio + images into polished "Dark Documentary" style vertical videos. The tool intelligently analyzes speech to determine natural cut points, then provides a visual drag-and-drop interface for matching images to script segments.

## Features

- **Smart Audio Analysis**: Uses OpenAI Whisper to transcribe audio and find natural sentence breaks
- **Visual Waveform Editor**: Interactive waveform display with segment boundaries
- **Drag-and-Drop Interface**: Easily assign images to audio segments
- **Segment Editing**: Split, merge, delete, and adjust segment timing
- **Ken Burns Effects**: Automatic zoom and pan animations on images
- **Dark Documentary Style**: Professional color grading, vignette, and film grain
- **Undo/Redo Support**: Full editing history with keyboard shortcuts
- **Preview & Render**: Quick preview mode and full-quality final render

## Project Structure

```
video_automator/
├── frontend/                 # React frontend
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── hooks/           # Custom React hooks
│   │   └── utils/           # Utility functions
│   └── package.json
├── backend/                  # Python Flask backend
│   ├── routes/              # API endpoints
│   ├── services/            # Core services
│   └── requirements.txt
├── assets/                   # Static assets (film grain, etc.)
├── uploads/                  # Temporary upload storage
└── output/                   # Rendered videos
```

## Prerequisites

- **Python 3.9+**
- **Node.js 18+**
- **FFmpeg** (must be installed and in PATH)
- **8GB+ RAM** recommended (Whisper uses significant memory)

## Installation

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
```

### Frontend Setup

```bash
cd frontend
npm install
```

## Running the Application

### Development Mode

Terminal 1 - Start Backend:
```bash
cd backend
python app.py
# Server runs at http://localhost:5000
```

Terminal 2 - Start Frontend:
```bash
cd frontend
npm run dev
# UI runs at http://localhost:3000
```

### Production Mode

```bash
# Build frontend
cd frontend
npm run build

# Run with production server
cd backend
gunicorn app:app --bind 0.0.0.0:8000
```

## Usage

1. **Upload Audio**: Drag and drop your voiceover file (MP3, WAV, etc.)
2. **Review Segments**: The tool will transcribe and segment your audio automatically
3. **Edit Segments**: Adjust timing, merge, or split segments as needed
4. **Upload Images**: Add your images to the library
5. **Assign Images**: Drag images to their corresponding segments
6. **Preview**: Generate a quick preview to verify your work
7. **Render**: Create the final full-quality video

## Keyboard Shortcuts

- `Ctrl+Z` / `Cmd+Z`: Undo
- `Ctrl+Y` / `Cmd+Y`: Redo
- `Ctrl+Shift+Z` / `Cmd+Shift+Z`: Redo

## Output Specifications

| Property | Value |
|----------|-------|
| Resolution | 1080x1920 (9:16 vertical) |
| Frame Rate | 30 fps |
| Video Codec | H.264 |
| Audio Codec | AAC |
| Format | MP4 |

## Visual Effects

### Ken Burns Motion
- Zoom In/Out with 10% scale range
- Pan Left/Right/Up/Down with 3% movement
- Smart motion selection to avoid repetition

### Color Grading (Dark Documentary)
- Saturation: 78%
- Contrast: 118%
- Brightness: 96%

### Additional Effects
- Vignette: 40% darkening at corners
- Film Grain: 18% opacity overlay

## API Endpoints

### Audio
- `POST /api/audio/upload` - Upload audio file
- `POST /api/audio/analyze` - Transcribe and segment audio

### Images
- `POST /api/images/upload` - Upload images
- `GET /api/images/list` - List uploaded images
- `DELETE /api/images/delete/:id` - Delete an image

### Segments
- `POST /api/segments/update` - Update segment (timing, merge, split, etc.)
- `POST /api/segments/assign-image` - Assign image to segment

### Render
- `POST /api/preview/generate` - Generate quick preview
- `POST /api/render/start` - Start full render
- `GET /api/render/status/:id` - Check render progress

## Tech Stack

### Frontend
- React 18
- Tailwind CSS
- WaveSurfer.js
- React DnD

### Backend
- Flask
- OpenAI Whisper
- MoviePy
- Pillow
- FFmpeg

## License

MIT License
