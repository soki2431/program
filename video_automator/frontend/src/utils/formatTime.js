/**
 * Format seconds to MM:SS format
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string
 */
export function formatTime(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) {
    return '0:00'
  }

  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

/**
 * Format seconds to MM:SS.ms format with milliseconds
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string with milliseconds
 */
export function formatTimeWithMs(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) {
    return '0:00.0'
  }

  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 10)
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`
}

/**
 * Format seconds to human readable duration (e.g., "1m 30s")
 * @param {number} seconds - Time in seconds
 * @returns {string} Human readable duration
 */
export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || isNaN(seconds)) {
    return '0s'
  }

  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)

  if (mins === 0) {
    return `${secs}s`
  }

  if (secs === 0) {
    return `${mins}m`
  }

  return `${mins}m ${secs}s`
}

/**
 * Parse time string (MM:SS or MM:SS.ms) to seconds
 * @param {string} timeStr - Time string to parse
 * @returns {number} Time in seconds
 */
export function parseTime(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') {
    return 0
  }

  const parts = timeStr.split(':')
  if (parts.length !== 2) {
    return parseFloat(timeStr) || 0
  }

  const mins = parseInt(parts[0], 10) || 0
  const secs = parseFloat(parts[1]) || 0

  return mins * 60 + secs
}

/**
 * Format bytes to human readable size
 * @param {number} bytes - Size in bytes
 * @returns {string} Human readable size
 */
export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || isNaN(bytes)) {
    return '0 B'
  }

  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIndex = 0

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }

  return `${size.toFixed(unitIndex > 0 ? 1 : 0)} ${units[unitIndex]}`
}
