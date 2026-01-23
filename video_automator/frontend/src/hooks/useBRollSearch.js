/**
 * Custom hook for B-Roll clip search functionality
 * Handles searching, filtering, and downloading B-roll clips
 */

import { useState, useCallback } from 'react';
import axios from 'axios';

const API_BASE = '/api/broll';

export function useBRollSearch() {
  const [clips, setClips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchMeta, setSearchMeta] = useState({
    query: '',
    totalResults: 0,
    page: 1,
    perPage: 20,
    sourcesSearched: [],
    hasApiKeys: { pexels: false, pixabay: false }
  });

  /**
   * Search for B-roll clips
   */
  const searchClips = useCallback(async (query, options = {}) => {
    if (!query.trim()) {
      setError('Please enter a search query');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        q: query.trim(),
        per_page: options.perPage || 20,
        page: options.page || 1
      });

      if (options.sources) {
        params.append('sources', options.sources.join(','));
      }
      if (options.orientation) {
        params.append('orientation', options.orientation);
      }
      if (options.minDuration) {
        params.append('min_duration', options.minDuration);
      }
      if (options.maxDuration) {
        params.append('max_duration', options.maxDuration);
      }

      const response = await axios.get(`${API_BASE}/search?${params}`);
      const data = response.data;

      setClips(data.clips || []);
      setSearchMeta({
        query: data.query,
        totalResults: data.total_results,
        page: data.page,
        perPage: data.per_page,
        sourcesSearched: data.sources_searched || [],
        hasApiKeys: data.has_api_keys || { pexels: false, pixabay: false },
        errors: data.errors || []
      });

      if (data.clips?.length === 0) {
        setError('No clips found. Try different keywords or check your API keys.');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError(err.response?.data?.error || 'Failed to search for clips');
      setClips([]);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Load more results (next page)
   */
  const loadMore = useCallback(async () => {
    if (!searchMeta.query || loading) return;

    await searchClips(searchMeta.query, {
      page: searchMeta.page + 1,
      perPage: searchMeta.perPage
    });
  }, [searchMeta, loading, searchClips]);

  /**
   * Clear search results
   */
  const clearResults = useCallback(() => {
    setClips([]);
    setError(null);
    setSearchMeta({
      query: '',
      totalResults: 0,
      page: 1,
      perPage: 20,
      sourcesSearched: [],
      hasApiKeys: { pexels: false, pixabay: false }
    });
  }, []);

  return {
    clips,
    loading,
    error,
    searchMeta,
    searchClips,
    loadMore,
    clearResults
  };
}

/**
 * Hook for managing B-roll downloads
 */
export function useBRollDownload() {
  const [downloads, setDownloads] = useState({});
  const [activeDownloads, setActiveDownloads] = useState(0);

  /**
   * Start downloading a clip
   */
  const downloadClip = useCallback(async (clip, quality = 'hd') => {
    const downloadUrl = clip.download_urls[quality] ||
                       clip.download_urls.hd ||
                       Object.values(clip.download_urls)[0];

    if (!downloadUrl) {
      console.error('No download URL available');
      return null;
    }

    try {
      const response = await axios.post(`${API_BASE}/download`, {
        clip_id: clip.id,
        download_url: downloadUrl,
        quality
      });

      const job = response.data;

      setDownloads(prev => ({
        ...prev,
        [job.job_id]: { ...job, clip }
      }));
      setActiveDownloads(prev => prev + 1);

      // Start polling for progress
      pollDownloadStatus(job.job_id);

      return job;
    } catch (err) {
      console.error('Download error:', err);
      return null;
    }
  }, []);

  /**
   * Poll download status
   */
  const pollDownloadStatus = useCallback(async (jobId) => {
    const poll = async () => {
      try {
        const response = await axios.get(`${API_BASE}/download/status/${jobId}`);
        const job = response.data;

        setDownloads(prev => ({
          ...prev,
          [jobId]: { ...prev[jobId], ...job }
        }));

        if (job.status === 'downloading') {
          setTimeout(poll, 1000);
        } else if (job.status === 'completed' || job.status === 'failed') {
          setActiveDownloads(prev => Math.max(0, prev - 1));
        }
      } catch (err) {
        console.error('Status poll error:', err);
        setActiveDownloads(prev => Math.max(0, prev - 1));
      }
    };

    poll();
  }, []);

  /**
   * Get download URL for completed job
   */
  const getDownloadUrl = useCallback((jobId) => {
    return `${API_BASE}/download/file/${jobId}`;
  }, []);

  /**
   * Clear download history
   */
  const clearDownloads = useCallback(() => {
    setDownloads({});
    setActiveDownloads(0);
  }, []);

  return {
    downloads,
    activeDownloads,
    downloadClip,
    getDownloadUrl,
    clearDownloads
  };
}

/**
 * Hook for B-roll topics and suggestions
 */
export function useBRollTopics() {
  const [topics, setTopics] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);

  /**
   * Fetch popular topics
   */
  const fetchTopics = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/topics`);
      setTopics(response.data.topics || []);
    } catch (err) {
      console.error('Failed to fetch topics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Get suggestions for a topic
   */
  const getSuggestions = useCallback(async (topic) => {
    if (!topic.trim()) {
      setSuggestions([]);
      return;
    }

    try {
      const response = await axios.get(`${API_BASE}/suggestions?topic=${encodeURIComponent(topic)}`);
      setSuggestions(response.data.suggestions || []);
    } catch (err) {
      console.error('Failed to get suggestions:', err);
      setSuggestions([]);
    }
  }, []);

  return {
    topics,
    suggestions,
    loading,
    fetchTopics,
    getSuggestions
  };
}

/**
 * Hook for API key configuration
 */
export function useBRollConfig() {
  const [apiStatus, setApiStatus] = useState({
    pexels: { configured: false },
    pixabay: { configured: false }
  });
  const [loading, setLoading] = useState(false);

  /**
   * Check API key status
   */
  const checkStatus = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/api-status`);
      setApiStatus(response.data);
    } catch (err) {
      console.error('Failed to check API status:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Configure API keys
   */
  const configureKeys = useCallback(async (pexelsKey, pixabayKey) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/config`, {
        pexels_api_key: pexelsKey || undefined,
        pixabay_api_key: pixabayKey || undefined
      });

      setApiStatus(prev => ({
        ...prev,
        pexels: { ...prev.pexels, configured: response.data.pexels_configured },
        pixabay: { ...prev.pixabay, configured: response.data.pixabay_configured }
      }));

      return response.data;
    } catch (err) {
      console.error('Failed to configure keys:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    apiStatus,
    loading,
    checkStatus,
    configureKeys
  };
}
