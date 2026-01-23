/**
 * B-Roll Finder Component
 *
 * A comprehensive UI for searching, browsing, and downloading
 * B-roll video clips from Pexels and Pixabay.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  useBRollSearch,
  useBRollDownload,
  useBRollTopics,
  useBRollConfig
} from '../hooks/useBRollSearch';

export default function BRollFinder({ onClipSelect, standalone = false }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClip, setSelectedClip] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [filters, setFilters] = useState({
    orientation: 'all',
    minDuration: '',
    maxDuration: '',
    sources: ['pexels', 'pixabay']
  });

  // Hooks
  const { clips, loading, error, searchMeta, searchClips, clearResults } = useBRollSearch();
  const { downloads, downloadClip, getDownloadUrl } = useBRollDownload();
  const { topics, fetchTopics, getSuggestions, suggestions } = useBRollTopics();
  const { apiStatus, checkStatus, configureKeys } = useBRollConfig();

  // API key state
  const [pexelsKey, setPexelsKey] = useState('');
  const [pixabayKey, setPixabayKey] = useState('');

  // Check API status on mount
  useEffect(() => {
    checkStatus();
    fetchTopics();
  }, [checkStatus, fetchTopics]);

  // Get suggestions as user types
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.length > 2) {
        getSuggestions(searchQuery);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, getSuggestions]);

  const handleSearch = useCallback((e) => {
    e?.preventDefault();
    if (searchQuery.trim()) {
      searchClips(searchQuery, {
        orientation: filters.orientation,
        minDuration: filters.minDuration ? parseInt(filters.minDuration) : undefined,
        maxDuration: filters.maxDuration ? parseInt(filters.maxDuration) : undefined,
        sources: filters.sources
      });
    }
  }, [searchQuery, filters, searchClips]);

  const handleTopicClick = (topic) => {
    setSearchQuery(topic);
    searchClips(topic, {
      orientation: filters.orientation,
      sources: filters.sources
    });
  };

  const handleClipClick = (clip) => {
    setSelectedClip(clip);
  };

  const handleSelectClip = (clip) => {
    if (onClipSelect) {
      onClipSelect(clip);
    }
    setSelectedClip(null);
  };

  const handleDownload = async (clip, quality) => {
    await downloadClip(clip, quality);
  };

  const handleSaveKeys = async () => {
    await configureKeys(pexelsKey, pixabayKey);
    setShowSettings(false);
    setPexelsKey('');
    setPixabayKey('');
  };

  const hasApiKeys = apiStatus.pexels?.configured || apiStatus.pixabay?.configured;

  return (
    <div className={`broll-finder ${standalone ? 'standalone' : ''}`}>
      {/* Header */}
      <div className="broll-header">
        <h2>B-Roll Clip Finder</h2>
        <p className="broll-subtitle">
          Find the perfect stock footage for any topic
        </p>
        <button
          className="settings-btn"
          onClick={() => setShowSettings(!showSettings)}
          title="API Settings"
        >
          <SettingsIcon />
        </button>
      </div>

      {/* API Settings Panel */}
      {showSettings && (
        <div className="settings-panel">
          <h3>API Configuration</h3>
          <p className="settings-info">
            Configure your free API keys to search stock video libraries.
          </p>

          <div className="api-status">
            <div className={`status-item ${apiStatus.pexels?.configured ? 'configured' : ''}`}>
              <span className="status-dot" />
              <span>Pexels: {apiStatus.pexels?.configured ? 'Connected' : 'Not configured'}</span>
            </div>
            <div className={`status-item ${apiStatus.pixabay?.configured ? 'configured' : ''}`}>
              <span className="status-dot" />
              <span>Pixabay: {apiStatus.pixabay?.configured ? 'Connected' : 'Not configured'}</span>
            </div>
          </div>

          <div className="api-input-group">
            <label>
              Pexels API Key
              <a href="https://www.pexels.com/api/" target="_blank" rel="noopener noreferrer">
                (Get free key)
              </a>
            </label>
            <input
              type="password"
              value={pexelsKey}
              onChange={(e) => setPexelsKey(e.target.value)}
              placeholder="Enter Pexels API key"
            />
          </div>

          <div className="api-input-group">
            <label>
              Pixabay API Key
              <a href="https://pixabay.com/api/docs/" target="_blank" rel="noopener noreferrer">
                (Get free key)
              </a>
            </label>
            <input
              type="password"
              value={pixabayKey}
              onChange={(e) => setPixabayKey(e.target.value)}
              placeholder="Enter Pixabay API key"
            />
          </div>

          <div className="settings-actions">
            <button onClick={() => setShowSettings(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleSaveKeys} className="btn-primary">
              Save Keys
            </button>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="search-form">
        <div className="search-input-wrapper">
          <SearchIcon />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for B-roll clips (e.g., 'city skyline', 'ocean waves')"
            className="search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="clear-btn"
              onClick={() => {
                setSearchQuery('');
                clearResults();
              }}
            >
              <CloseIcon />
            </button>
          )}
        </div>
        <button type="submit" disabled={loading || !searchQuery.trim()} className="search-btn">
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {/* Search Suggestions */}
      {suggestions.length > 0 && !clips.length && (
        <div className="suggestions">
          <span>Try:</span>
          {suggestions.map((suggestion, idx) => (
            <button
              key={idx}
              className="suggestion-chip"
              onClick={() => handleTopicClick(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="filters-bar">
        <select
          value={filters.orientation}
          onChange={(e) => setFilters({ ...filters, orientation: e.target.value })}
        >
          <option value="all">All Orientations</option>
          <option value="landscape">Landscape</option>
          <option value="portrait">Portrait</option>
          <option value="square">Square</option>
        </select>

        <input
          type="number"
          placeholder="Min duration (s)"
          value={filters.minDuration}
          onChange={(e) => setFilters({ ...filters, minDuration: e.target.value })}
          className="duration-input"
        />

        <input
          type="number"
          placeholder="Max duration (s)"
          value={filters.maxDuration}
          onChange={(e) => setFilters({ ...filters, maxDuration: e.target.value })}
          className="duration-input"
        />

        <div className="source-filters">
          <label className={`source-checkbox ${!apiStatus.pexels?.configured ? 'disabled' : ''}`}>
            <input
              type="checkbox"
              checked={filters.sources.includes('pexels')}
              disabled={!apiStatus.pexels?.configured}
              onChange={(e) => {
                if (e.target.checked) {
                  setFilters({ ...filters, sources: [...filters.sources, 'pexels'] });
                } else {
                  setFilters({ ...filters, sources: filters.sources.filter(s => s !== 'pexels') });
                }
              }}
            />
            Pexels
          </label>
          <label className={`source-checkbox ${!apiStatus.pixabay?.configured ? 'disabled' : ''}`}>
            <input
              type="checkbox"
              checked={filters.sources.includes('pixabay')}
              disabled={!apiStatus.pixabay?.configured}
              onChange={(e) => {
                if (e.target.checked) {
                  setFilters({ ...filters, sources: [...filters.sources, 'pixabay'] });
                } else {
                  setFilters({ ...filters, sources: filters.sources.filter(s => s !== 'pixabay') });
                }
              }}
            />
            Pixabay
          </label>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="error-message">
          <WarningIcon />
          <span>{error}</span>
        </div>
      )}

      {/* No API Keys Warning */}
      {!hasApiKeys && !showSettings && (
        <div className="api-warning">
          <WarningIcon />
          <div>
            <strong>No API keys configured</strong>
            <p>Click the settings icon to add your free Pexels or Pixabay API key.</p>
          </div>
        </div>
      )}

      {/* Popular Topics */}
      {!clips.length && !loading && hasApiKeys && (
        <div className="topics-section">
          <h3>Popular Topics</h3>
          <div className="topics-grid">
            {topics.slice(0, 12).map((item, idx) => (
              <button
                key={idx}
                className="topic-card"
                onClick={() => handleTopicClick(item.topic)}
              >
                <span className="topic-category">{item.category}</span>
                <span className="topic-name">{item.topic}</span>
                <span className="topic-desc">{item.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Results */}
      {clips.length > 0 && (
        <div className="results-section">
          <div className="results-header">
            <h3>
              {searchMeta.totalResults} results for "{searchMeta.query}"
            </h3>
            <span className="sources-used">
              Sources: {searchMeta.sourcesSearched.join(', ')}
            </span>
          </div>

          <div className="clips-grid">
            {clips.map((clip) => (
              <ClipCard
                key={clip.id}
                clip={clip}
                onClick={() => handleClipClick(clip)}
                onSelect={() => handleSelectClip(clip)}
                onDownload={handleDownload}
                downloadStatus={downloads[clip.id]}
              />
            ))}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="loading-state">
          <div className="spinner" />
          <span>Searching for clips...</span>
        </div>
      )}

      {/* Clip Preview Modal */}
      {selectedClip && (
        <ClipPreviewModal
          clip={selectedClip}
          onClose={() => setSelectedClip(null)}
          onSelect={() => handleSelectClip(selectedClip)}
          onDownload={handleDownload}
          downloadStatus={downloads[selectedClip.id]}
          getDownloadUrl={getDownloadUrl}
        />
      )}

      <style>{styles}</style>
    </div>
  );
}

// Clip Card Component
function ClipCard({ clip, onClick, onSelect, onDownload, downloadStatus }) {
  return (
    <div className="clip-card" onClick={onClick}>
      <div className="clip-thumbnail">
        <img src={clip.thumbnail_url} alt={clip.title} loading="lazy" />
        <div className="clip-duration">{formatDuration(clip.duration)}</div>
        <div className="clip-source">{clip.source}</div>
        <div className="clip-overlay">
          <button
            className="btn-preview"
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
          >
            <PlayIcon /> Preview
          </button>
        </div>
      </div>
      <div className="clip-info">
        <h4>{clip.title}</h4>
        <p className="clip-author">by {clip.author}</p>
        <div className="clip-meta">
          <span>{clip.width}x{clip.height}</span>
          <span>{Object.keys(clip.download_urls).join(', ')}</span>
        </div>
      </div>
    </div>
  );
}

// Clip Preview Modal
function ClipPreviewModal({ clip, onClose, onSelect, onDownload, downloadStatus, getDownloadUrl }) {
  const [selectedQuality, setSelectedQuality] = useState('hd');

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <CloseIcon />
        </button>

        <div className="preview-video">
          <video
            src={clip.preview_url}
            controls
            autoPlay
            loop
            muted
            playsInline
          />
        </div>

        <div className="preview-details">
          <h3>{clip.title}</h3>
          <p className="preview-author">
            by <a href={clip.author_url} target="_blank" rel="noopener noreferrer">{clip.author}</a>
            {' on '}
            <a href={clip.source_url} target="_blank" rel="noopener noreferrer">{clip.source}</a>
          </p>

          <div className="preview-meta">
            <span><strong>Duration:</strong> {formatDuration(clip.duration)}</span>
            <span><strong>Resolution:</strong> {clip.width}x{clip.height}</span>
          </div>

          {clip.tags.length > 0 && (
            <div className="preview-tags">
              {clip.tags.slice(0, 6).map((tag, idx) => (
                <span key={idx} className="tag">{tag}</span>
              ))}
            </div>
          )}

          <div className="quality-selector">
            <label>Download Quality:</label>
            <select
              value={selectedQuality}
              onChange={(e) => setSelectedQuality(e.target.value)}
            >
              {Object.keys(clip.download_urls).map((quality) => (
                <option key={quality} value={quality}>
                  {quality.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <div className="preview-actions">
            <button
              className="btn-primary"
              onClick={() => onDownload(clip, selectedQuality)}
              disabled={downloadStatus?.status === 'downloading'}
            >
              {downloadStatus?.status === 'downloading'
                ? `Downloading ${downloadStatus.progress}%`
                : downloadStatus?.status === 'completed'
                ? 'Downloaded!'
                : `Download ${selectedQuality.toUpperCase()}`}
            </button>

            {downloadStatus?.status === 'completed' && (
              <a
                href={getDownloadUrl(downloadStatus.job_id)}
                download
                className="btn-secondary"
              >
                Save File
              </a>
            )}

            {onSelect && (
              <button className="btn-secondary" onClick={onSelect}>
                Use This Clip
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper function
function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;
}

// Icons
function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

// Styles
const styles = `
  .broll-finder {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    padding: 24px;
    max-width: 1400px;
    margin: 0 auto;
  }

  .broll-finder.standalone {
    min-height: 100vh;
    background: #0f0f0f;
    color: #fff;
  }

  .broll-header {
    position: relative;
    margin-bottom: 24px;
  }

  .broll-header h2 {
    font-size: 28px;
    margin: 0;
    color: #fff;
  }

  .broll-subtitle {
    color: #888;
    margin: 8px 0 0;
  }

  .settings-btn {
    position: absolute;
    top: 0;
    right: 0;
    background: rgba(255,255,255,0.1);
    border: none;
    border-radius: 8px;
    padding: 10px;
    cursor: pointer;
    color: #fff;
    transition: background 0.2s;
  }

  .settings-btn:hover {
    background: rgba(255,255,255,0.2);
  }

  .settings-panel {
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 24px;
  }

  .settings-panel h3 {
    margin: 0 0 8px;
    color: #fff;
  }

  .settings-info {
    color: #888;
    margin: 0 0 16px;
    font-size: 14px;
  }

  .api-status {
    display: flex;
    gap: 24px;
    margin-bottom: 20px;
  }

  .status-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: #888;
  }

  .status-item.configured {
    color: #4ade80;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #666;
  }

  .status-item.configured .status-dot {
    background: #4ade80;
  }

  .api-input-group {
    margin-bottom: 16px;
  }

  .api-input-group label {
    display: block;
    font-size: 14px;
    color: #aaa;
    margin-bottom: 8px;
  }

  .api-input-group label a {
    color: #60a5fa;
    margin-left: 8px;
  }

  .api-input-group input {
    width: 100%;
    padding: 12px;
    background: #0f0f0f;
    border: 1px solid #333;
    border-radius: 8px;
    color: #fff;
    font-size: 14px;
  }

  .settings-actions {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
    margin-top: 20px;
  }

  .search-form {
    display: flex;
    gap: 12px;
    margin-bottom: 16px;
  }

  .search-input-wrapper {
    flex: 1;
    position: relative;
    display: flex;
    align-items: center;
  }

  .search-input-wrapper svg {
    position: absolute;
    left: 16px;
    color: #666;
  }

  .search-input {
    width: 100%;
    padding: 14px 40px 14px 48px;
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 12px;
    color: #fff;
    font-size: 16px;
    outline: none;
    transition: border-color 0.2s;
  }

  .search-input:focus {
    border-color: #666;
  }

  .search-input::placeholder {
    color: #666;
  }

  .clear-btn {
    position: absolute;
    right: 12px;
    background: none;
    border: none;
    color: #666;
    cursor: pointer;
    padding: 4px;
  }

  .clear-btn:hover {
    color: #fff;
  }

  .search-btn {
    padding: 14px 28px;
    background: #3b82f6;
    color: #fff;
    border: none;
    border-radius: 12px;
    font-size: 16px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s;
  }

  .search-btn:hover:not(:disabled) {
    background: #2563eb;
  }

  .search-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .suggestions {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
    color: #888;
    font-size: 14px;
    flex-wrap: wrap;
  }

  .suggestion-chip {
    padding: 6px 12px;
    background: rgba(59, 130, 246, 0.2);
    border: 1px solid rgba(59, 130, 246, 0.3);
    border-radius: 20px;
    color: #60a5fa;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s;
  }

  .suggestion-chip:hover {
    background: rgba(59, 130, 246, 0.3);
  }

  .filters-bar {
    display: flex;
    gap: 12px;
    margin-bottom: 24px;
    flex-wrap: wrap;
    align-items: center;
  }

  .filters-bar select,
  .filters-bar .duration-input {
    padding: 10px 14px;
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 8px;
    color: #fff;
    font-size: 14px;
    outline: none;
  }

  .duration-input {
    width: 130px;
  }

  .source-filters {
    display: flex;
    gap: 16px;
    margin-left: auto;
  }

  .source-checkbox {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: #aaa;
    cursor: pointer;
  }

  .source-checkbox.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .error-message,
  .api-warning {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.3);
    border-radius: 12px;
    margin-bottom: 24px;
    color: #f87171;
  }

  .api-warning {
    background: rgba(251, 191, 36, 0.1);
    border-color: rgba(251, 191, 36, 0.3);
    color: #fbbf24;
  }

  .api-warning strong {
    display: block;
    margin-bottom: 4px;
  }

  .api-warning p {
    margin: 0;
    font-size: 14px;
    opacity: 0.8;
  }

  .topics-section {
    margin-bottom: 32px;
  }

  .topics-section h3 {
    color: #fff;
    margin: 0 0 16px;
  }

  .topics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 12px;
  }

  .topic-card {
    display: flex;
    flex-direction: column;
    padding: 16px;
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    text-align: left;
  }

  .topic-card:hover {
    background: #222;
    border-color: #444;
    transform: translateY(-2px);
  }

  .topic-category {
    font-size: 11px;
    text-transform: uppercase;
    color: #3b82f6;
    font-weight: 600;
    letter-spacing: 0.5px;
  }

  .topic-name {
    font-size: 16px;
    color: #fff;
    margin: 6px 0;
  }

  .topic-desc {
    font-size: 12px;
    color: #666;
  }

  .results-section {
    margin-bottom: 32px;
  }

  .results-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .results-header h3 {
    color: #fff;
    margin: 0;
  }

  .sources-used {
    font-size: 13px;
    color: #666;
  }

  .clips-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 20px;
  }

  .clip-card {
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    transition: all 0.2s;
  }

  .clip-card:hover {
    border-color: #444;
    transform: translateY(-2px);
  }

  .clip-thumbnail {
    position: relative;
    aspect-ratio: 16/9;
    background: #000;
  }

  .clip-thumbnail img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .clip-duration {
    position: absolute;
    bottom: 8px;
    right: 8px;
    background: rgba(0,0,0,0.8);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
    color: #fff;
  }

  .clip-source {
    position: absolute;
    top: 8px;
    left: 8px;
    background: rgba(59, 130, 246, 0.9);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 11px;
    color: #fff;
    text-transform: uppercase;
    font-weight: 600;
  }

  .clip-overlay {
    position: absolute;
    inset: 0;
    background: rgba(0,0,0,0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.2s;
  }

  .clip-card:hover .clip-overlay {
    opacity: 1;
  }

  .btn-preview {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 24px;
    background: #fff;
    color: #000;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
  }

  .clip-info {
    padding: 16px;
  }

  .clip-info h4 {
    margin: 0 0 4px;
    color: #fff;
    font-size: 15px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .clip-author {
    margin: 0 0 8px;
    font-size: 13px;
    color: #888;
  }

  .clip-meta {
    display: flex;
    gap: 12px;
    font-size: 12px;
    color: #666;
  }

  .loading-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 48px;
    color: #888;
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid #333;
    border-top-color: #3b82f6;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 24px;
  }

  .modal-content {
    background: #1a1a1a;
    border-radius: 16px;
    max-width: 900px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
  }

  .modal-close {
    position: absolute;
    top: 16px;
    right: 16px;
    background: rgba(255,255,255,0.1);
    border: none;
    border-radius: 8px;
    padding: 8px;
    cursor: pointer;
    color: #fff;
    z-index: 10;
  }

  .preview-video {
    background: #000;
    aspect-ratio: 16/9;
  }

  .preview-video video {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .preview-details {
    padding: 24px;
  }

  .preview-details h3 {
    margin: 0 0 8px;
    color: #fff;
    font-size: 20px;
  }

  .preview-author {
    color: #888;
    margin: 0 0 16px;
    font-size: 14px;
  }

  .preview-author a {
    color: #60a5fa;
  }

  .preview-meta {
    display: flex;
    gap: 24px;
    margin-bottom: 16px;
    font-size: 14px;
    color: #aaa;
  }

  .preview-tags {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 20px;
  }

  .tag {
    padding: 4px 12px;
    background: rgba(255,255,255,0.1);
    border-radius: 16px;
    font-size: 12px;
    color: #aaa;
  }

  .quality-selector {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 20px;
    font-size: 14px;
    color: #aaa;
  }

  .quality-selector select {
    padding: 8px 16px;
    background: #0f0f0f;
    border: 1px solid #333;
    border-radius: 6px;
    color: #fff;
  }

  .preview-actions {
    display: flex;
    gap: 12px;
  }

  .btn-primary {
    padding: 12px 24px;
    background: #3b82f6;
    color: #fff;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s;
  }

  .btn-primary:hover:not(:disabled) {
    background: #2563eb;
  }

  .btn-primary:disabled {
    opacity: 0.7;
    cursor: not-allowed;
  }

  .btn-secondary {
    padding: 12px 24px;
    background: rgba(255,255,255,0.1);
    color: #fff;
    border: 1px solid #444;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    transition: all 0.2s;
  }

  .btn-secondary:hover {
    background: rgba(255,255,255,0.15);
    border-color: #555;
  }

  @media (max-width: 768px) {
    .broll-finder {
      padding: 16px;
    }

    .search-form {
      flex-direction: column;
    }

    .search-btn {
      width: 100%;
    }

    .filters-bar {
      flex-direction: column;
      align-items: stretch;
    }

    .source-filters {
      margin-left: 0;
    }

    .clips-grid {
      grid-template-columns: 1fr;
    }

    .preview-actions {
      flex-direction: column;
    }
  }
`;
