import React, { useEffect, useRef, useState, useCallback } from 'react'
import WaveSurfer from 'wavesurfer.js'

export default function Waveform({
  audioId,
  segments,
  onSegmentBoundaryChange,
  selectedSegmentId,
  onSegmentSelect
}) {
  const containerRef = useRef(null)
  const wavesurferRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isReady, setIsReady] = useState(false)

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current || !audioId) return

    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#4a5568',
      progressColor: '#3b82f6',
      cursorColor: '#f59e0b',
      cursorWidth: 2,
      height: 100,
      normalize: true,
      backend: 'WebAudio',
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
    })

    wavesurfer.load(`/uploads/audio/${audioId}.mp3`)

    wavesurfer.on('ready', () => {
      setDuration(wavesurfer.getDuration())
      setIsReady(true)
    })

    wavesurfer.on('audioprocess', () => {
      setCurrentTime(wavesurfer.getCurrentTime())
    })

    wavesurfer.on('play', () => setIsPlaying(true))
    wavesurfer.on('pause', () => setIsPlaying(false))
    wavesurfer.on('finish', () => setIsPlaying(false))

    wavesurfer.on('click', (progress) => {
      const clickTime = progress * wavesurfer.getDuration()
      // Find which segment was clicked
      const segment = segments.find(s => clickTime >= s.start && clickTime < s.end)
      if (segment) {
        onSegmentSelect(segment.id)
      }
    })

    wavesurferRef.current = wavesurfer

    return () => {
      wavesurfer.destroy()
    }
  }, [audioId])

  // Handle play/pause
  const togglePlayPause = useCallback(() => {
    if (wavesurferRef.current) {
      wavesurferRef.current.playPause()
    }
  }, [])

  // Play specific segment
  const playSegment = useCallback((start, end) => {
    if (wavesurferRef.current) {
      wavesurferRef.current.setTime(start)
      wavesurferRef.current.play()

      // Stop at segment end
      const checkTime = () => {
        if (wavesurferRef.current && wavesurferRef.current.getCurrentTime() >= end) {
          wavesurferRef.current.pause()
        } else if (wavesurferRef.current && wavesurferRef.current.isPlaying()) {
          requestAnimationFrame(checkTime)
        }
      }
      requestAnimationFrame(checkTime)
    }
  }, [])

  // Seek to time
  const seekTo = useCallback((time) => {
    if (wavesurferRef.current && duration > 0) {
      wavesurferRef.current.setTime(time)
    }
  }, [duration])

  // Calculate segment positions
  const getSegmentStyle = (segment) => {
    if (duration === 0) return {}
    const left = (segment.start / duration) * 100
    const width = ((segment.end - segment.start) / duration) * 100
    return {
      left: `${left}%`,
      width: `${width}%`
    }
  }

  return (
    <div className="waveform-container">
      {/* Controls */}
      <div className="flex items-center gap-4 mb-4">
        <button
          onClick={togglePlayPause}
          className="btn btn-primary flex items-center gap-2"
          disabled={!isReady}
        >
          {isPlaying ? (
            <>
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
              </svg>
              Pause
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
              Play All
            </>
          )}
        </button>
        <span className="text-sm text-gray-400">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      {/* Waveform */}
      <div className="relative bg-dark-800 rounded-lg p-2">
        <div ref={containerRef} className="relative z-0" />

        {/* Segment Overlays */}
        {isReady && duration > 0 && (
          <div className="absolute inset-0 pointer-events-none">
            {segments.map((segment, index) => (
              <div
                key={segment.id}
                className={`
                  absolute top-0 bottom-0 border-l-2
                  ${segment.id === selectedSegmentId
                    ? 'bg-blue-500/20 border-blue-500'
                    : index % 2 === 0
                      ? 'bg-purple-500/10 border-purple-500/30'
                      : 'bg-blue-500/10 border-blue-500/30'
                  }
                `}
                style={getSegmentStyle(segment)}
              >
                <div className="absolute bottom-0 left-1 text-xs text-gray-400 whitespace-nowrap">
                  {formatTime(segment.start)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Segment Timeline */}
      {isReady && segments.length > 0 && (
        <div className="mt-2 flex text-xs text-gray-500 relative h-6">
          {segments.map((segment) => (
            <div
              key={segment.id}
              className={`
                absolute truncate px-1 cursor-pointer hover:text-gray-300 transition-colors
                ${segment.id === selectedSegmentId ? 'text-blue-400' : ''}
              `}
              style={{
                left: `${(segment.start / duration) * 100}%`,
                width: `${((segment.end - segment.start) / duration) * 100}%`
              }}
              onClick={() => {
                onSegmentSelect(segment.id)
                seekTo(segment.start)
              }}
            >
              Seg {segment.id}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 10)
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`
}
