import React, { useState, useCallback } from 'react'
import AudioUploader from './AudioUploader'
import Waveform from './Waveform'
import SegmentList from './SegmentList'
import ImageLibrary from './ImageLibrary'
import SettingsPanel from './SettingsPanel'
import PreviewPlayer from './PreviewPlayer'
import RenderProgress from './RenderProgress'
import BRollFinder from './BRollFinder'
import { useSegments } from '../hooks/useSegments'
import { useUndoRedo } from '../hooks/useUndoRedo'

export default function App() {
  // Audio state
  const [audioId, setAudioId] = useState(null)
  const [audioFile, setAudioFile] = useState(null)
  const [audioDuration, setAudioDuration] = useState(0)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Segments state with undo/redo
  const {
    segments,
    setSegments,
    updateSegment,
    mergeSegments,
    splitSegment,
    deleteSegment,
    addSegment,
    assignImage,
    assignments
  } = useSegments()

  const { canUndo, canRedo, undo, redo, pushState } = useUndoRedo(segments)

  // Images state
  const [images, setImages] = useState([])

  // UI state
  const [showSettings, setShowSettings] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [showBRollFinder, setShowBRollFinder] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isRendering, setIsRendering] = useState(false)
  const [renderJobId, setRenderJobId] = useState(null)
  const [selectedSegmentId, setSelectedSegmentId] = useState(null)

  // Settings state
  const [settings, setSettings] = useState({
    resolution: [1080, 1920],
    quality: 'medium',
    ken_burns: true,
    saturation: 0.78,
    contrast: 1.18,
    vignette: true,
    vignette_strength: 0.4,
    grain: true,
    grain_opacity: 0.18
  })

  // Handle audio upload success
  const handleAudioUploaded = useCallback((data) => {
    setAudioId(data.audio_id)
    setAudioDuration(data.duration)
    setAudioFile(data.filename)
  }, [])

  // Handle segments from analysis
  const handleSegmentsReady = useCallback((data) => {
    setSegments(data.segments)
    setIsAnalyzing(false)
  }, [setSegments])

  // Handle segment timing change from waveform
  const handleSegmentBoundaryChange = useCallback((segmentId, newEnd) => {
    pushState(segments)
    updateSegment(segmentId, { end: newEnd })
  }, [segments, pushState, updateSegment])

  // Handle undo/redo with state restoration
  const handleUndo = useCallback(() => {
    const prevState = undo()
    if (prevState) {
      setSegments(prevState)
    }
  }, [undo, setSegments])

  const handleRedo = useCallback(() => {
    const nextState = redo()
    if (nextState) {
      setSegments(nextState)
    }
  }, [redo, setSegments])

  // Wrap segment operations with undo state
  const handleMerge = useCallback((segmentId) => {
    pushState(segments)
    mergeSegments(segmentId)
  }, [segments, pushState, mergeSegments])

  const handleSplit = useCallback((segmentId, splitTime) => {
    pushState(segments)
    splitSegment(segmentId, splitTime)
  }, [segments, pushState, splitSegment])

  const handleDelete = useCallback((segmentId, behavior) => {
    pushState(segments)
    deleteSegment(segmentId, behavior)
  }, [segments, pushState, deleteSegment])

  const handleAddSegment = useCallback((data) => {
    pushState(segments)
    addSegment(data)
  }, [segments, pushState, addSegment])

  // Keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          handleRedo()
        } else {
          handleUndo()
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault()
        handleRedo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleUndo, handleRedo])

  const assignedCount = Object.keys(assignments).length
  const unassignedImageCount = images.length - assignedCount

  return (
    <div className="min-h-screen bg-dark-900">
      {/* Header */}
      <header className="bg-dark-800 border-b border-dark-600 px-6 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <h1 className="text-xl font-bold text-white">VIDEO AUTOMATOR</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowBRollFinder(true)}
              className="btn btn-primary flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              B-Roll Finder
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="btn btn-secondary flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Settings
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* Audio Upload Section */}
        {!audioId && (
          <AudioUploader
            onUploaded={handleAudioUploaded}
            onAnalyzing={setIsAnalyzing}
            onSegmentsReady={handleSegmentsReady}
          />
        )}

        {/* Analyzing State */}
        {isAnalyzing && (
          <div className="card p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
            <p className="text-lg text-gray-300">Analyzing audio with Whisper AI...</p>
            <p className="text-sm text-gray-500 mt-2">This may take a moment depending on the length of your audio.</p>
          </div>
        )}

        {/* Main Editor */}
        {audioId && segments.length > 0 && !isAnalyzing && (
          <>
            {/* Waveform Section */}
            <div className="card p-4 mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-white">AUDIO WAVEFORM</h2>
                <span className="text-sm text-gray-400">{audioFile}</span>
              </div>
              <Waveform
                audioId={audioId}
                segments={segments}
                onSegmentBoundaryChange={handleSegmentBoundaryChange}
                selectedSegmentId={selectedSegmentId}
                onSegmentSelect={setSelectedSegmentId}
              />
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Segments Column */}
              <div className="lg:col-span-2">
                <SegmentList
                  audioId={audioId}
                  segments={segments}
                  assignments={assignments}
                  images={images}
                  onMerge={handleMerge}
                  onSplit={handleSplit}
                  onDelete={handleDelete}
                  onUpdateText={(id, text) => updateSegment(id, { text })}
                  onAssignImage={assignImage}
                  selectedSegmentId={selectedSegmentId}
                  onSegmentSelect={setSelectedSegmentId}
                />
              </div>

              {/* Images Column */}
              <div>
                <ImageLibrary
                  images={images}
                  setImages={setImages}
                  assignments={assignments}
                  segmentCount={segments.length}
                />
              </div>
            </div>

            {/* Action Bar */}
            <div className="card p-4 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleUndo}
                    disabled={!canUndo}
                    className="btn btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Undo (Ctrl+Z)"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                    </svg>
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={!canRedo}
                    className="btn btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Redo (Ctrl+Y)"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleAddSegment({ start: audioDuration, end: audioDuration + 3, text: '' })}
                    className="btn btn-secondary"
                  >
                    + Add Segment
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowPreview(true)}
                    className="btn btn-secondary flex items-center gap-2"
                    disabled={assignedCount === 0}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Preview
                  </button>
                  <button
                    onClick={() => {
                      setIsRendering(true)
                    }}
                    className="btn btn-success flex items-center gap-2"
                    disabled={assignedCount === 0}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Render Final Video
                  </button>
                </div>
              </div>
            </div>

            {/* Stats Bar */}
            <div className="text-center text-sm text-gray-500">
              <span>{segments.length} segments</span>
              <span className="mx-2">|</span>
              <span>{assignedCount} / {segments.length} assigned</span>
              <span className="mx-2">|</span>
              <span>{unassignedImageCount} unassigned images</span>
              <span className="mx-2">|</span>
              <span>Duration: {formatTime(audioDuration)}</span>
            </div>
          </>
        )}
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <SettingsPanel
          settings={settings}
          onSettingsChange={setSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Preview Modal */}
      {showPreview && (
        <PreviewPlayer
          audioId={audioId}
          segments={segments}
          assignments={assignments}
          settings={settings}
          onClose={() => {
            setShowPreview(false)
            setPreviewUrl(null)
          }}
        />
      )}

      {/* Render Progress Modal */}
      {isRendering && (
        <RenderProgress
          audioId={audioId}
          segments={segments}
          settings={settings}
          onComplete={(url) => {
            setIsRendering(false)
          }}
          onClose={() => setIsRendering(false)}
        />
      )}

      {/* B-Roll Finder Modal */}
      {showBRollFinder && (
        <div className="fixed inset-0 z-50 overflow-auto bg-black/90">
          <div className="min-h-screen">
            <div className="sticky top-0 bg-dark-900 border-b border-dark-600 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-xl font-bold text-white">B-Roll Clip Finder</h2>
              <button
                onClick={() => setShowBRollFinder(false)}
                className="btn btn-secondary"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Close
              </button>
            </div>
            <BRollFinder
              onClipSelect={(clip) => {
                console.log('Selected clip:', clip)
                setShowBRollFinder(false)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
