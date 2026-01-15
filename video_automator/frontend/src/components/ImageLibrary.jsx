import React, { useRef, useState } from 'react'
import { useDrag } from 'react-dnd'
import axios from 'axios'

export default function ImageLibrary({ images, setImages, assignments, segmentCount }) {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState(null)
  const fileInputRef = useRef(null)

  const handleFileInput = async (e) => {
    const files = Array.from(e.target.files)
    if (files.length === 0) return

    setError(null)
    setIsUploading(true)

    try {
      const formData = new FormData()
      files.forEach(file => formData.append('files', file))

      const response = await axios.post('/api/images/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (response.data.success) {
        setImages(prev => [...prev, ...response.data.images])
      }

      if (response.data.errors && response.data.errors.length > 0) {
        setError(response.data.errors.join(', '))
      }

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Upload failed')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleDelete = async (imageId) => {
    try {
      await axios.delete(`/api/images/delete/${imageId}`)
      setImages(prev => prev.filter(img => img.id !== imageId))
    } catch (err) {
      setError(err.response?.data?.error || 'Delete failed')
    }
  }

  // Count assigned and unassigned
  const assignedImageIds = new Set(Object.values(assignments))
  const assignedCount = Object.keys(assignments).length
  const unassignedCount = images.filter(img => !assignedImageIds.has(img.id)).length

  return (
    <div className="card p-4 h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">IMAGE LIBRARY</h2>
      </div>

      {/* Upload Button */}
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className="btn btn-primary w-full mb-4 flex items-center justify-center gap-2"
      >
        {isUploading ? (
          <>
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
            Uploading...
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload Images
          </>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileInput}
        className="hidden"
      />

      {error && (
        <div className="mb-4 p-2 bg-red-500/20 border border-red-500/50 rounded text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Image Grid */}
      <div className="grid grid-cols-3 gap-2 max-h-[400px] overflow-y-auto">
        {images.map((image) => (
          <DraggableImage
            key={image.id}
            image={image}
            isAssigned={assignedImageIds.has(image.id)}
            onDelete={() => handleDelete(image.id)}
          />
        ))}
      </div>

      {images.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-2 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p>No images uploaded</p>
          <p className="text-sm">Upload images to assign to segments</p>
        </div>
      )}

      {/* Stats */}
      {images.length > 0 && (
        <div className="mt-4 pt-4 border-t border-dark-500 text-sm text-gray-400 space-y-1">
          <div className="flex justify-between">
            <span>Total images:</span>
            <span>{images.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Segments:</span>
            <span>{segmentCount}</span>
          </div>
          <div className="flex justify-between">
            <span>Assigned:</span>
            <span className="text-green-400">{assignedCount} / {segmentCount}</span>
          </div>
          <div className="flex justify-between">
            <span>Unassigned images:</span>
            <span className="text-yellow-400">{unassignedCount}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function DraggableImage({ image, isAssigned, onDelete }) {
  const [{ isDragging }, drag] = useDrag({
    type: 'image',
    item: { id: image.id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging()
    })
  })

  return (
    <div
      ref={drag}
      className={`
        relative rounded-lg overflow-hidden cursor-move group
        ${isDragging ? 'opacity-50' : ''}
        ${isAssigned ? 'ring-2 ring-green-500' : ''}
      `}
    >
      <img
        src={image.thumbnail_url}
        alt={image.filename}
        className="w-full aspect-square object-cover"
        draggable={false}
      />

      {/* Assigned indicator */}
      {isAssigned && (
        <div className="absolute top-1 right-1 bg-green-500 rounded-full p-0.5">
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </div>
      )}

      {/* Delete button on hover */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <button
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
          className="p-2 bg-red-500 rounded-full hover:bg-red-600 transition-colors"
        >
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>

      {/* Filename tooltip */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1">
        <p className="text-xs text-white truncate">{image.filename}</p>
      </div>
    </div>
  )
}
