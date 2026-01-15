import { useState, useCallback, useRef, useEffect } from 'react'
import axios from 'axios'

export function useRender() {
  const [isRendering, setIsRendering] = useState(false)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState('')
  const [outputUrl, setOutputUrl] = useState(null)
  const [error, setError] = useState(null)
  const [jobId, setJobId] = useState(null)

  const pollIntervalRef = useRef(null)

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current)
      }
    }
  }, [])

  // Start rendering
  const startRender = useCallback(async (audioId, segments, settings) => {
    setIsRendering(true)
    setProgress(0)
    setCurrentStep('Starting render...')
    setOutputUrl(null)
    setError(null)

    try {
      const response = await axios.post('/api/render/start', {
        audio_id: audioId,
        segments: segments,
        settings: settings
      })

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to start render')
      }

      const newJobId = response.data.job_id
      setJobId(newJobId)

      // Start polling for status
      pollIntervalRef.current = setInterval(async () => {
        try {
          const statusResponse = await axios.get(`/api/render/status/${newJobId}`)
          const status = statusResponse.data

          setProgress(status.progress || 0)
          setCurrentStep(status.current_step || 'Processing...')

          if (status.status === 'complete') {
            clearInterval(pollIntervalRef.current)
            pollIntervalRef.current = null
            setOutputUrl(status.output_url)
            setIsRendering(false)
          } else if (status.status === 'error') {
            clearInterval(pollIntervalRef.current)
            pollIntervalRef.current = null
            setError(status.error || 'Render failed')
            setIsRendering(false)
          } else if (status.status === 'cancelled') {
            clearInterval(pollIntervalRef.current)
            pollIntervalRef.current = null
            setIsRendering(false)
          }
        } catch (err) {
          clearInterval(pollIntervalRef.current)
          pollIntervalRef.current = null
          setError(err.message || 'Failed to check render status')
          setIsRendering(false)
        }
      }, 1000)

      return newJobId

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Failed to start render')
      setIsRendering(false)
      return null
    }
  }, [])

  // Cancel rendering
  const cancelRender = useCallback(async () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }

    if (jobId) {
      try {
        await axios.post(`/api/render/cancel/${jobId}`)
      } catch (err) {
        // Ignore cancel errors
      }
    }

    setIsRendering(false)
    setCurrentStep('Cancelled')
  }, [jobId])

  // Reset state
  const reset = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current)
      pollIntervalRef.current = null
    }

    setIsRendering(false)
    setProgress(0)
    setCurrentStep('')
    setOutputUrl(null)
    setError(null)
    setJobId(null)
  }, [])

  return {
    isRendering,
    progress,
    currentStep,
    outputUrl,
    error,
    jobId,
    startRender,
    cancelRender,
    reset
  }
}
