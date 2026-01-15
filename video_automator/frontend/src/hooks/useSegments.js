import { useState, useCallback } from 'react'
import axios from 'axios'

export function useSegments() {
  const [segments, setSegments] = useState([])
  const [assignments, setAssignments] = useState({})

  // Update a segment's properties
  const updateSegment = useCallback((segmentId, updates) => {
    setSegments(prev => prev.map(seg => {
      if (seg.id === segmentId) {
        const updated = { ...seg, ...updates }

        // Recalculate duration if timing changed
        if (updates.start !== undefined || updates.end !== undefined) {
          updated.duration = updated.end - updated.start
        }

        return updated
      }
      return seg
    }))
  }, [])

  // Merge segment with the next one
  const mergeSegments = useCallback((segmentId) => {
    setSegments(prev => {
      const index = prev.findIndex(s => s.id === segmentId)
      if (index === -1 || index >= prev.length - 1) return prev

      const current = prev[index]
      const next = prev[index + 1]

      const merged = {
        ...current,
        text: `${current.text} ${next.text}`.trim(),
        end: next.end,
        duration: next.end - current.start
      }

      const newSegments = [
        ...prev.slice(0, index),
        merged,
        ...prev.slice(index + 2)
      ]

      // Renumber segments
      return newSegments.map((seg, i) => ({ ...seg, id: i + 1 }))
    })
  }, [])

  // Split a segment at a specific time
  const splitSegment = useCallback((segmentId, splitTime) => {
    setSegments(prev => {
      const index = prev.findIndex(s => s.id === segmentId)
      if (index === -1) return prev

      const segment = prev[index]

      if (splitTime <= segment.start || splitTime >= segment.end) {
        return prev
      }

      const first = {
        ...segment,
        end: splitTime,
        duration: splitTime - segment.start
      }

      const second = {
        id: segment.id + 1,
        start: splitTime,
        end: segment.end,
        duration: segment.end - splitTime,
        text: ''
      }

      const newSegments = [
        ...prev.slice(0, index),
        first,
        second,
        ...prev.slice(index + 1)
      ]

      // Renumber segments
      return newSegments.map((seg, i) => ({ ...seg, id: i + 1 }))
    })
  }, [])

  // Delete a segment
  const deleteSegment = useCallback((segmentId, behavior = 'extend_previous') => {
    setSegments(prev => {
      const index = prev.findIndex(s => s.id === segmentId)
      if (index === -1) return prev

      const segment = prev[index]
      let newSegments = [...prev]

      if (behavior === 'extend_previous' && index > 0) {
        // Extend previous segment
        newSegments[index - 1] = {
          ...newSegments[index - 1],
          end: segment.end,
          duration: segment.end - newSegments[index - 1].start
        }
      } else if (behavior === 'extend_next' && index < prev.length - 1) {
        // Extend next segment
        newSegments[index + 1] = {
          ...newSegments[index + 1],
          start: segment.start,
          duration: newSegments[index + 1].end - segment.start
        }
      }
      // 'black_screen' - just remove the segment

      // Remove the segment
      newSegments.splice(index, 1)

      // Renumber segments
      return newSegments.map((seg, i) => ({ ...seg, id: i + 1 }))
    })

    // Remove any image assignment for this segment
    setAssignments(prev => {
      const newAssignments = { ...prev }
      delete newAssignments[segmentId]
      return newAssignments
    })
  }, [])

  // Add a new segment
  const addSegment = useCallback((data) => {
    setSegments(prev => {
      const insertAt = data.insert_at ?? prev.length

      const newSegment = {
        id: insertAt + 1,
        start: data.start,
        end: data.end,
        duration: data.end - data.start,
        text: data.text || ''
      }

      const newSegments = [
        ...prev.slice(0, insertAt),
        newSegment,
        ...prev.slice(insertAt)
      ]

      // Renumber segments
      return newSegments.map((seg, i) => ({ ...seg, id: i + 1 }))
    })
  }, [])

  // Assign an image to a segment
  const assignImage = useCallback(async (audioId, segmentId, imageId) => {
    try {
      await axios.post('/api/segments/assign-image', {
        audio_id: audioId,
        segment_id: segmentId,
        image_id: imageId
      })

      setAssignments(prev => {
        const newAssignments = { ...prev }
        if (imageId) {
          newAssignments[segmentId] = imageId
        } else {
          delete newAssignments[segmentId]
        }
        return newAssignments
      })
    } catch (err) {
      console.error('Failed to assign image:', err)
    }
  }, [])

  // Load assignments from server
  const loadAssignments = useCallback(async (audioId) => {
    try {
      const response = await axios.get(`/api/segments/assignments/${audioId}`)
      if (response.data.success) {
        setAssignments(response.data.assignments || {})
      }
    } catch (err) {
      console.error('Failed to load assignments:', err)
    }
  }, [])

  return {
    segments,
    setSegments,
    updateSegment,
    mergeSegments,
    splitSegment,
    deleteSegment,
    addSegment,
    assignImage,
    assignments,
    loadAssignments
  }
}
