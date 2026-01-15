import { useState, useCallback } from 'react'

const MAX_HISTORY = 50

export function useUndoRedo(currentState) {
  const [history, setHistory] = useState([])
  const [historyIndex, setHistoryIndex] = useState(-1)

  // Push current state to history before making a change
  const pushState = useCallback((state) => {
    setHistory(prev => {
      // Remove any redo history after current index
      const newHistory = prev.slice(0, historyIndex + 1)

      // Add new state
      newHistory.push(JSON.parse(JSON.stringify(state)))

      // Limit history size
      if (newHistory.length > MAX_HISTORY) {
        newHistory.shift()
        return newHistory
      }

      return newHistory
    })

    setHistoryIndex(prev => Math.min(prev + 1, MAX_HISTORY - 1))
  }, [historyIndex])

  // Undo - return previous state
  const undo = useCallback(() => {
    if (historyIndex < 0) return null

    const previousState = history[historyIndex]
    setHistoryIndex(prev => prev - 1)

    return JSON.parse(JSON.stringify(previousState))
  }, [history, historyIndex])

  // Redo - return next state
  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return null

    const nextState = history[historyIndex + 1]
    setHistoryIndex(prev => prev + 1)

    return JSON.parse(JSON.stringify(nextState))
  }, [history, historyIndex])

  // Check if undo/redo is available
  const canUndo = historyIndex >= 0
  const canRedo = historyIndex < history.length - 1

  // Clear history
  const clearHistory = useCallback(() => {
    setHistory([])
    setHistoryIndex(-1)
  }, [])

  return {
    pushState,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory
  }
}
