import React, { useState } from 'react'
import { useDrop } from 'react-dnd'
import ImageDropZone from './ImageDropZone'

export default function SegmentCard({
  segment,
  index,
  audioId,
  assignedImage,
  isSelected,
  isLast,
  onSelect,
  onMerge,
  onSplit,
  onDelete,
  onUpdateText,
  onAssignImage,
  onRemoveImage
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState(segment.text)
  const [showSplitModal, setShowSplitModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [splitTime, setSplitTime] = useState(
    ((segment.start + segment.end) / 2).toFixed(2)
  )

  const handleSaveText = () => {
    onUpdateText(editText)
    setIsEditing(false)
  }

  const handleCancelEdit = () => {
    setEditText(segment.text)
    setIsEditing(false)
  }

  const handleSplit = () => {
    const time = parseFloat(splitTime)
    if (time > segment.start && time < segment.end) {
      onSplit(time)
      setShowSplitModal(false)
    }
  }

  return (
    <div
      className={`
        card p-4 transition-all cursor-pointer
        ${isSelected ? 'ring-2 ring-blue-500' : 'hover:border-dark-400'}
      `}
      onClick={onSelect}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="font-medium text-white">SEGMENT {segment.id}</span>
        <span className="text-sm text-gray-400">
          [{segment.start.toFixed(1)}-{segment.end.toFixed(1)}s]
        </span>
      </div>

      <div className="border-b border-dark-500 mb-3"></div>

      {/* Text Content */}
      <div className="mb-4">
        {isEditing ? (
          <div onClick={(e) => e.stopPropagation()}>
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="input w-full h-20 resize-none"
              autoFocus
            />
            <div className="flex justify-end gap-2 mt-2">
              <button onClick={handleCancelEdit} className="btn btn-secondary text-sm">
                Cancel
              </button>
              <button onClick={handleSaveText} className="btn btn-primary text-sm">
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between">
            <p className="text-gray-300 leading-relaxed flex-1">
              "{segment.text || <span className="text-gray-500 italic">No text</span>}"
            </p>
            <button
              onClick={(e) => {
                e.stopPropagation()
                setIsEditing(true)
              }}
              className="ml-2 text-gray-500 hover:text-gray-300"
              title="Edit text"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Image Drop Zone */}
      <ImageDropZone
        assignedImage={assignedImage}
        duration={segment.duration}
        onDrop={onAssignImage}
        onRemove={onRemoveImage}
      />

      {/* Action Buttons */}
      <div className="flex items-center gap-2 mt-4" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={() => setShowSplitModal(true)}
          className="btn btn-secondary text-sm flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
          </svg>
          Split
        </button>

        {!isLast && (
          <button
            onClick={onMerge}
            className="btn btn-secondary text-sm flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            Merge
          </button>
        )}

        <button
          onClick={() => setShowDeleteModal(true)}
          className="btn btn-danger text-sm flex items-center gap-1"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          Delete
        </button>
      </div>

      {/* Split Modal */}
      {showSplitModal && (
        <div className="modal-overlay" onClick={() => setShowSplitModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-white mb-4">Split Segment</h3>
            <p className="text-gray-400 mb-4">
              Enter the time where you want to split this segment.
            </p>
            <div className="mb-4">
              <label className="block text-sm text-gray-400 mb-2">
                Split at time (seconds)
              </label>
              <input
                type="number"
                value={splitTime}
                onChange={(e) => setSplitTime(e.target.value)}
                min={segment.start + 0.1}
                max={segment.end - 0.1}
                step="0.1"
                className="input w-full"
              />
              <p className="text-xs text-gray-500 mt-1">
                Must be between {segment.start.toFixed(1)}s and {segment.end.toFixed(1)}s
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowSplitModal(false)} className="btn btn-secondary">
                Cancel
              </button>
              <button onClick={handleSplit} className="btn btn-primary">
                Split
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <DeleteModal
          segment={segment}
          onClose={() => setShowDeleteModal(false)}
          onDelete={onDelete}
        />
      )}
    </div>
  )
}

function DeleteModal({ segment, onClose, onDelete }) {
  const [behavior, setBehavior] = useState('extend_previous')

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-white mb-4">Delete Segment?</h3>
        <p className="text-gray-400 mb-2">
          This will remove Segment {segment.id} [{segment.start.toFixed(1)}-{segment.end.toFixed(1)}s]
        </p>
        <p className="text-gray-300 mb-4 text-sm italic">
          "{segment.text}"
        </p>

        <p className="text-gray-400 mb-3">What should happen during this time?</p>

        <div className="space-y-2 mb-6">
          <label className="flex items-center gap-3 p-3 rounded-lg bg-dark-800 cursor-pointer hover:bg-dark-600">
            <input
              type="radio"
              name="behavior"
              value="extend_previous"
              checked={behavior === 'extend_previous'}
              onChange={(e) => setBehavior(e.target.value)}
              className="text-blue-500"
            />
            <span className="text-gray-300">Extend previous image (Segment gets longer)</span>
          </label>

          <label className="flex items-center gap-3 p-3 rounded-lg bg-dark-800 cursor-pointer hover:bg-dark-600">
            <input
              type="radio"
              name="behavior"
              value="extend_next"
              checked={behavior === 'extend_next'}
              onChange={(e) => setBehavior(e.target.value)}
              className="text-blue-500"
            />
            <span className="text-gray-300">Extend next image (Next segment starts earlier)</span>
          </label>

          <label className="flex items-center gap-3 p-3 rounded-lg bg-dark-800 cursor-pointer hover:bg-dark-600">
            <input
              type="radio"
              name="behavior"
              value="black_screen"
              checked={behavior === 'black_screen'}
              onChange={(e) => setBehavior(e.target.value)}
              className="text-blue-500"
            />
            <span className="text-gray-300">Show black screen</span>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button onClick={() => { onDelete(behavior); onClose(); }} className="btn btn-danger">
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
