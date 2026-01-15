import React, { useState, useEffect } from 'react'
import axios from 'axios'

export default function RenderProgress({ audioId, segments, settings, onComplete, onClose }) {
  const [isRendering, setIsRendering] = useState(true)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState('Initializing...')
  const [outputUrl, setOutputUrl] = useState(null)
  const [error, setError] = useState(null)
  const [jobId, setJobId] = useState(null)

  useEffect(() => {
    startRender()
  }, [])

  const startRender = async () => {
    try {
      const response = await axios.post('/api/render/start', {
        audio_id: audioId,
        segments: segments,
        settings: {
          resolution: settings.resolution,
          quality: settings.quality,
          fps: 30,
          effects: {
            ken_burns: settings.ken_burns,
            color_grade: true,
            saturation: settings.saturation,
            contrast: settings.contrast,
            brightness: 0.96,
            vignette: settings.vignette,
            vignette_strength: settings.vignette_strength,
            grain: settings.grain,
            grain_opacity: settings.grain_opacity
          }
        }
      })

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to start render')
      }

      const newJobId = response.data.job_id
      setJobId(newJobId)

      // Poll for status
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await axios.get(`/api/render/status/${newJobId}`)
          const status = statusResponse.data

          setProgress(status.progress || 0)
          setCurrentStep(status.current_step || 'Processing...')

          if (status.status === 'complete') {
            clearInterval(pollInterval)
            setOutputUrl(status.output_url)
            setIsRendering(false)
            onComplete(status.output_url)
          } else if (status.status === 'error' || status.status === 'cancelled') {
            clearInterval(pollInterval)
            if (status.status === 'error') {
              throw new Error(status.error || 'Render failed')
            }
            setIsRendering(false)
          }
        } catch (err) {
          clearInterval(pollInterval)
          setError(err.message)
          setIsRendering(false)
        }
      }, 1000)

      return () => clearInterval(pollInterval)

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to start render')
      setIsRendering(false)
    }
  }

  const handleCancel = async () => {
    if (jobId) {
      try {
        await axios.post(`/api/render/cancel/${jobId}`)
      } catch (err) {
        // Ignore cancel errors
      }
    }
    onClose()
  }

  const handleDownload = () => {
    if (outputUrl) {
      const link = document.createElement('a')
      link.href = outputUrl
      link.download = 'video.mp4'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content max-w-lg">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">
            {isRendering ? 'Rendering Video' : outputUrl ? 'Render Complete!' : 'Render Failed'}
          </h2>
          {!isRendering && (
            <button onClick={onClose} className="text-gray-400 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {isRendering && (
          <div className="py-8">
            <div className="flex justify-center mb-6">
              <div className="relative">
                <svg className="w-24 h-24 transform -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-dark-600"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 - (251.2 * progress) / 100}
                    className="text-blue-500 transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xl font-bold text-white">{progress}%</span>
                </div>
              </div>
            </div>

            <p className="text-center text-gray-300 mb-2">{currentStep}</p>

            <div className="progress-bar">
              <div
                className="progress-bar-fill"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex justify-center mt-6">
              <button onClick={handleCancel} className="btn btn-secondary">
                Cancel
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="py-8">
            <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-center">
              <svg className="w-12 h-12 text-red-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-red-400 mb-4">{error}</p>
              <div className="flex justify-center gap-3">
                <button onClick={onClose} className="btn btn-secondary">
                  Close
                </button>
                <button onClick={startRender} className="btn btn-primary">
                  Try Again
                </button>
              </div>
            </div>
          </div>
        )}

        {outputUrl && !isRendering && !error && (
          <div className="py-4">
            <div className="text-center mb-6">
              <svg className="w-16 h-16 text-green-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-gray-300">Your video has been rendered successfully!</p>
            </div>

            <div className="aspect-[9/16] max-h-[40vh] bg-black rounded-lg overflow-hidden mx-auto mb-6">
              <video
                src={outputUrl}
                controls
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex justify-center gap-3">
              <button onClick={onClose} className="btn btn-secondary">
                Close
              </button>
              <button onClick={handleDownload} className="btn btn-success flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
