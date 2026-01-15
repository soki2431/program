import React from 'react'
import { useDrop } from 'react-dnd'

export default function ImageDropZone({ assignedImage, duration, onDrop, onRemove }) {
  const [{ isOver, canDrop }, drop] = useDrop({
    accept: 'image',
    drop: (item) => {
      onDrop(item.id)
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop()
    })
  })

  const isActive = isOver && canDrop

  if (assignedImage) {
    return (
      <div className="flex items-center gap-4">
        <div className="relative w-32 h-20 rounded-lg overflow-hidden bg-dark-800 flex-shrink-0">
          <img
            src={assignedImage.thumbnail_url}
            alt={assignedImage.filename}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 text-green-400 text-sm mb-1">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            {assignedImage.filename}
          </div>
          <div className="text-gray-500 text-sm">Duration: {duration.toFixed(1)}s</div>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}
            className="text-red-400 hover:text-red-300 text-sm mt-1 flex items-center gap-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Remove
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={drop}
      className={`
        border-2 border-dashed rounded-lg p-4 text-center transition-all
        ${isActive
          ? 'border-blue-500 bg-blue-500/10'
          : 'border-dark-500 hover:border-dark-400'
        }
      `}
    >
      <div className="flex items-center justify-center gap-3">
        <div className="w-16 h-16 rounded bg-dark-600 flex items-center justify-center">
          <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <div className="text-left">
          <p className="text-gray-400 text-sm">Drag image here</p>
          <p className="text-gray-500 text-xs">Duration: {duration.toFixed(1)}s</p>
        </div>
      </div>
    </div>
  )
}
