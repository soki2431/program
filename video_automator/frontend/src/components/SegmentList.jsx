import React from 'react'
import SegmentCard from './SegmentCard'

export default function SegmentList({
  audioId,
  segments,
  assignments,
  images,
  onMerge,
  onSplit,
  onDelete,
  onUpdateText,
  onAssignImage,
  selectedSegmentId,
  onSegmentSelect
}) {
  // Get image info by ID
  const getImageById = (imageId) => {
    return images.find(img => img.id === imageId)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">SCRIPT SEGMENTS</h2>
        <span className="text-sm text-gray-400">
          {segments.length} segments
        </span>
      </div>

      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
        {segments.map((segment, index) => (
          <SegmentCard
            key={segment.id}
            segment={segment}
            index={index}
            audioId={audioId}
            assignedImage={getImageById(assignments[segment.id])}
            isSelected={segment.id === selectedSegmentId}
            isLast={index === segments.length - 1}
            onSelect={() => onSegmentSelect(segment.id)}
            onMerge={() => onMerge(segment.id)}
            onSplit={(splitTime) => onSplit(segment.id, splitTime)}
            onDelete={(behavior) => onDelete(segment.id, behavior)}
            onUpdateText={(text) => onUpdateText(segment.id, text)}
            onAssignImage={(imageId) => onAssignImage(audioId, segment.id, imageId)}
            onRemoveImage={() => onAssignImage(audioId, segment.id, null)}
          />
        ))}
      </div>
    </div>
  )
}
