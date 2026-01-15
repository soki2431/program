import React, { useState, useRef } from 'react'
import axios from 'axios'

export default function AudioUploader({ onUploaded, onAnalyzing, onSegmentsReady }) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState(null)
  const fileInputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files.length > 0) {
      await handleFile(files[0])
    }
  }

  const handleFileInput = async (e) => {
    const files = e.target.files
    if (files.length > 0) {
      await handleFile(files[0])
    }
  }

  const handleFile = async (file) => {
    // Validate file type
    const validTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/x-m4a', 'audio/flac', 'audio/mp3']
    const validExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.flac']

    const hasValidType = validTypes.includes(file.type)
    const hasValidExtension = validExtensions.some(ext => file.name.toLowerCase().endsWith(ext))

    if (!hasValidType && !hasValidExtension) {
      setError('Please upload an audio file (MP3, WAV, OGG, M4A, or FLAC)')
      return
    }

    setError(null)
    setIsUploading(true)

    try {
      // Upload audio
      const formData = new FormData()
      formData.append('file', file)

      const uploadResponse = await axios.post('/api/audio/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (!uploadResponse.data.success) {
        throw new Error(uploadResponse.data.error || 'Upload failed')
      }

      onUploaded(uploadResponse.data)
      setIsUploading(false)
      onAnalyzing(true)

      // Analyze audio
      const analyzeResponse = await axios.post('/api/audio/analyze', {
        audio_id: uploadResponse.data.audio_id
      })

      if (!analyzeResponse.data.success) {
        throw new Error(analyzeResponse.data.error || 'Analysis failed')
      }

      onSegmentsReady(analyzeResponse.data)

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Upload failed')
      setIsUploading(false)
      onAnalyzing(false)
    }
  }

  return (
    <div className="card p-8">
      <div
        className={`
          border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer
          ${isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-dark-500 hover:border-dark-400'}
          ${isUploading ? 'pointer-events-none opacity-60' : ''}
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileInput}
          className="hidden"
        />

        {isUploading ? (
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mb-4"></div>
            <p className="text-lg text-gray-300">Uploading audio...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <svg className="w-16 h-16 text-gray-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <h3 className="text-xl font-semibold text-white mb-2">Upload Voiceover Audio</h3>
            <p className="text-gray-400 mb-4">
              Drag and drop your audio file here, or click to browse
            </p>
            <p className="text-sm text-gray-500">
              Supports MP3, WAV, OGG, M4A, FLAC
            </p>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400">
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
