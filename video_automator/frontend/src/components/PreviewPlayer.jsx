import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function PreviewPlayer({ audioId, segments, assignments, settings, onClose }) {
  const [isGenerating, setIsGenerating] = useState(true)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [error, setError] = useState(null)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState('Starting preview generation...')

  useEffect(() => {
    generatePreview()
  }, [])

  const generatePreview = async () => {
    try {
      // Start async preview generation
      const response = await axios.post('/api/preview/generate-async', {
        audio_id: audioId,
        segments: segments,
        settings: {
          ken_burns: settings.ken_burns,
          saturation: settings.saturation,
          contrast: settings.contrast
        }
      })

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to start preview')
      }

      const jobId = response.data.job_id

      // Poll for status
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await axios.get(`/api/preview/status/${jobId}`)
          const status = statusResponse.data

          setProgress(status.progress || 0)
          setStatusMessage(status.message || 'Processing...')

          if (status.status === 'complete') {
            clearInterval(pollInterval)
            setPreviewUrl(status.output_url)
            setIsGenerating(false)
          } else if (status.status === 'error') {
            clearInterval(pollInterval)
            throw new Error(status.error || 'Preview generation failed')
          }
        } catch (err) {
          clearInterval(pollInterval)
          setError(err.message)
          setIsGenerating(false)
        }
      }, 1000)

      // Cleanup on unmount
      return () => clearInterval(pollInterval)

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to generate preview')
      setIsGenerating(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="bg-dark-700 rounded-xl p-6 max-w-2xl w-full mx-4 border border-dark-500"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-white">Preview</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {isGenerating && (
          <div className="py-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
            <p className="text-gray-300 mb-2">{statusMessage}</p>
            <div className="max-w-xs mx-auto">
              <div className="progress-bar">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-sm text-gray-500 mt-2">{progress}% complete</p>
            </div>
          </div>
        )}

        {error && (
          <div className="py-8">
            <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-center">
              <svg className="w-12 h-12 text-red-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-400">{error}</p>
              <button
                onClick={generatePreview}
                className="btn btn-primary mt-4"
              >
                Try Again
              </button>
            </div>
          </div>
        )}

        {previewUrl && !isGenerating && (
          <div>
            <div className="aspect-[9/16] max-h-[60vh] bg-black rounded-lg overflow-hidden mx-auto">
              <video
                src={previewUrl}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-center text-sm text-gray-500 mt-4">
              This is a low-resolution preview. Render for full quality.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
