import { useState, useCallback } from 'react'
import axios from 'axios'

export function useAudioAnalysis() {
  const [isUploading, setIsUploading] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState(null)
  const [audioId, setAudioId] = useState(null)
  const [audioDuration, setAudioDuration] = useState(0)
  const [segments, setSegments] = useState([])

  // Upload audio file
  const uploadAudio = useCallback(async (file) => {
    setError(null)
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await axios.post('/api/audio/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (!response.data.success) {
        throw new Error(response.data.error || 'Upload failed')
      }

      setAudioId(response.data.audio_id)
      setAudioDuration(response.data.duration)

      return response.data

    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || 'Upload failed'
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setIsUploading(false)
    }
  }, [])

  // Analyze audio with Whisper
  const analyzeAudio = useCallback(async (audioIdToAnalyze) => {
    const id = audioIdToAnalyze || audioId
    if (!id) {
      setError('No audio to analyze')
      return null
    }

    setError(null)
    setIsAnalyzing(true)

    try {
      const response = await axios.post('/api/audio/analyze', {
        audio_id: id
      })

      if (!response.data.success) {
        throw new Error(response.data.error || 'Analysis failed')
      }

      setSegments(response.data.segments)

      return response.data

    } catch (err) {
      const errorMessage = err.response?.data?.error || err.message || 'Analysis failed'
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setIsAnalyzing(false)
    }
  }, [audioId])

  // Upload and analyze in one step
  const uploadAndAnalyze = useCallback(async (file) => {
    try {
      const uploadResult = await uploadAudio(file)
      const analyzeResult = await analyzeAudio(uploadResult.audio_id)
      return { upload: uploadResult, analysis: analyzeResult }
    } catch (err) {
      throw err
    }
  }, [uploadAudio, analyzeAudio])

  // Get word-level timestamps
  const getWordTimestamps = useCallback(async (audioIdForWords) => {
    const id = audioIdForWords || audioId
    if (!id) return []

    try {
      const response = await axios.get(`/api/audio/word-timestamps/${id}`)
      return response.data.words || []
    } catch (err) {
      console.error('Failed to get word timestamps:', err)
      return []
    }
  }, [audioId])

  // Reset state
  const reset = useCallback(() => {
    setIsUploading(false)
    setIsAnalyzing(false)
    setError(null)
    setAudioId(null)
    setAudioDuration(0)
    setSegments([])
  }, [])

  return {
    isUploading,
    isAnalyzing,
    error,
    audioId,
    audioDuration,
    segments,
    uploadAudio,
    analyzeAudio,
    uploadAndAnalyze,
    getWordTimestamps,
    reset
  }
}
