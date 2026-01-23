"""
B-Roll Clips Finder Service

Searches multiple free stock video APIs to find the best B-roll footage
for any topic. Supports Pexels and Pixabay APIs.
"""

import os
import requests
import hashlib
from typing import List, Dict, Optional, Any
from dataclasses import dataclass, asdict
from enum import Enum
import urllib.request
import threading
from pathlib import Path


class VideoOrientation(Enum):
    LANDSCAPE = "landscape"
    PORTRAIT = "portrait"
    SQUARE = "square"
    ALL = "all"


class VideoQuality(Enum):
    HD = "hd"
    SD = "sd"
    FULL_HD = "full_hd"
    UHD_4K = "4k"


@dataclass
class BRollClip:
    """Represents a B-roll video clip from any source"""
    id: str
    source: str  # 'pexels' or 'pixabay'
    title: str
    description: str
    duration: float  # seconds
    thumbnail_url: str
    preview_url: str  # Low-res preview video
    download_urls: Dict[str, str]  # quality -> url mapping
    width: int
    height: int
    fps: Optional[int]
    tags: List[str]
    author: str
    author_url: str
    source_url: str  # Link to original page

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class BRollFinder:
    """
    Service to find B-roll clips from multiple stock video sources.

    Supported sources:
    - Pexels (https://www.pexels.com/api/)
    - Pixabay (https://pixabay.com/api/)
    """

    PEXELS_API_URL = "https://api.pexels.com/videos/search"
    PIXABAY_API_URL = "https://pixabay.com/api/videos/"

    def __init__(
        self,
        pexels_api_key: Optional[str] = None,
        pixabay_api_key: Optional[str] = None,
        download_dir: str = "downloads/broll"
    ):
        self.pexels_api_key = pexels_api_key or os.environ.get("PEXELS_API_KEY", "")
        self.pixabay_api_key = pixabay_api_key or os.environ.get("PIXABAY_API_KEY", "")
        self.download_dir = Path(download_dir)
        self.download_dir.mkdir(parents=True, exist_ok=True)

        # Track download progress
        self.download_jobs: Dict[str, Dict] = {}

    def search(
        self,
        query: str,
        sources: List[str] = None,
        orientation: VideoOrientation = VideoOrientation.ALL,
        min_duration: Optional[int] = None,
        max_duration: Optional[int] = None,
        per_page: int = 20,
        page: int = 1
    ) -> Dict[str, Any]:
        """
        Search for B-roll clips across all configured sources.

        Args:
            query: Search query (topic, keywords)
            sources: List of sources to search ('pexels', 'pixabay'). None = all
            orientation: Video orientation filter
            min_duration: Minimum duration in seconds
            max_duration: Maximum duration in seconds
            per_page: Results per page
            page: Page number

        Returns:
            Dictionary with clips and metadata
        """
        if sources is None:
            sources = []
            if self.pexels_api_key:
                sources.append("pexels")
            if self.pixabay_api_key:
                sources.append("pixabay")

        all_clips: List[BRollClip] = []
        errors: List[Dict] = []

        # Search each source
        if "pexels" in sources and self.pexels_api_key:
            try:
                pexels_clips = self._search_pexels(
                    query, orientation, min_duration, max_duration, per_page, page
                )
                all_clips.extend(pexels_clips)
            except Exception as e:
                errors.append({"source": "pexels", "error": str(e)})

        if "pixabay" in sources and self.pixabay_api_key:
            try:
                pixabay_clips = self._search_pixabay(
                    query, orientation, min_duration, max_duration, per_page, page
                )
                all_clips.extend(pixabay_clips)
            except Exception as e:
                errors.append({"source": "pixabay", "error": str(e)})

        # Apply duration filters if not handled by API
        if min_duration:
            all_clips = [c for c in all_clips if c.duration >= min_duration]
        if max_duration:
            all_clips = [c for c in all_clips if c.duration <= max_duration]

        # Sort by relevance (interleave sources for variety)
        sorted_clips = self._interleave_clips(all_clips)

        return {
            "query": query,
            "total_results": len(sorted_clips),
            "page": page,
            "per_page": per_page,
            "clips": [clip.to_dict() for clip in sorted_clips],
            "sources_searched": sources,
            "errors": errors,
            "has_api_keys": {
                "pexels": bool(self.pexels_api_key),
                "pixabay": bool(self.pixabay_api_key)
            }
        }

    def _search_pexels(
        self,
        query: str,
        orientation: VideoOrientation,
        min_duration: Optional[int],
        max_duration: Optional[int],
        per_page: int,
        page: int
    ) -> List[BRollClip]:
        """Search Pexels Video API"""
        headers = {
            "Authorization": self.pexels_api_key
        }

        params = {
            "query": query,
            "per_page": min(per_page, 80),  # Pexels max is 80
            "page": page
        }

        if orientation != VideoOrientation.ALL:
            params["orientation"] = orientation.value

        response = requests.get(
            self.PEXELS_API_URL,
            headers=headers,
            params=params,
            timeout=15
        )
        response.raise_for_status()
        data = response.json()

        clips = []
        for video in data.get("videos", []):
            # Get video files organized by quality
            download_urls = {}
            preview_url = ""
            best_width = 0
            best_height = 0

            for vf in video.get("video_files", []):
                quality = vf.get("quality", "sd")
                width = vf.get("width", 0)
                height = vf.get("height", 0)

                # Map to our quality labels
                if width >= 3840:
                    quality_label = "4k"
                elif width >= 1920:
                    quality_label = "full_hd"
                elif width >= 1280:
                    quality_label = "hd"
                else:
                    quality_label = "sd"

                if quality_label not in download_urls:
                    download_urls[quality_label] = vf.get("link", "")

                if width > best_width:
                    best_width = width
                    best_height = height

            # Get preview (smallest file)
            video_pictures = video.get("video_pictures", [])
            thumbnail = video_pictures[0]["picture"] if video_pictures else ""

            # Use SD or smallest as preview
            preview_url = download_urls.get("sd", download_urls.get("hd", ""))

            clip = BRollClip(
                id=f"pexels_{video['id']}",
                source="pexels",
                title=query.title(),  # Pexels doesn't provide titles
                description="",
                duration=video.get("duration", 0),
                thumbnail_url=thumbnail,
                preview_url=preview_url,
                download_urls=download_urls,
                width=best_width,
                height=best_height,
                fps=None,
                tags=[query],
                author=video.get("user", {}).get("name", "Unknown"),
                author_url=video.get("user", {}).get("url", ""),
                source_url=video.get("url", "")
            )
            clips.append(clip)

        return clips

    def _search_pixabay(
        self,
        query: str,
        orientation: VideoOrientation,
        min_duration: Optional[int],
        max_duration: Optional[int],
        per_page: int,
        page: int
    ) -> List[BRollClip]:
        """Search Pixabay Video API"""
        params = {
            "key": self.pixabay_api_key,
            "q": query,
            "per_page": min(per_page, 200),  # Pixabay max is 200
            "page": page,
            "video_type": "all",
            "safesearch": "true"
        }

        # Pixabay uses different orientation values
        if orientation == VideoOrientation.LANDSCAPE:
            params["orientation"] = "horizontal"
        elif orientation == VideoOrientation.PORTRAIT:
            params["orientation"] = "vertical"

        if min_duration:
            params["min_duration"] = min_duration
        if max_duration:
            params["max_duration"] = max_duration

        response = requests.get(
            self.PIXABAY_API_URL,
            params=params,
            timeout=15
        )
        response.raise_for_status()
        data = response.json()

        clips = []
        for video in data.get("hits", []):
            videos_data = video.get("videos", {})

            download_urls = {}
            preview_url = ""
            best_width = 0
            best_height = 0

            # Map Pixabay quality tiers
            quality_map = {
                "large": "full_hd",
                "medium": "hd",
                "small": "sd",
                "tiny": "preview"
            }

            for quality, info in videos_data.items():
                if isinstance(info, dict) and "url" in info:
                    mapped_quality = quality_map.get(quality, quality)
                    download_urls[mapped_quality] = info["url"]

                    width = info.get("width", 0)
                    height = info.get("height", 0)

                    if width > best_width:
                        best_width = width
                        best_height = height

                    if quality == "tiny":
                        preview_url = info["url"]

            if not preview_url:
                preview_url = download_urls.get("sd", download_urls.get("hd", ""))

            clip = BRollClip(
                id=f"pixabay_{video['id']}",
                source="pixabay",
                title=video.get("tags", query).split(",")[0].strip().title(),
                description=video.get("tags", ""),
                duration=video.get("duration", 0),
                thumbnail_url=f"https://i.vimeocdn.com/video/{video['picture_id']}_640x360.jpg",
                preview_url=preview_url,
                download_urls=download_urls,
                width=best_width,
                height=best_height,
                fps=None,
                tags=video.get("tags", "").split(", "),
                author=video.get("user", "Unknown"),
                author_url=f"https://pixabay.com/users/{video.get('user', '')}-{video.get('user_id', '')}/",
                source_url=video.get("pageURL", "")
            )
            clips.append(clip)

        return clips

    def _interleave_clips(self, clips: List[BRollClip]) -> List[BRollClip]:
        """Interleave clips from different sources for variety"""
        by_source: Dict[str, List[BRollClip]] = {}
        for clip in clips:
            by_source.setdefault(clip.source, []).append(clip)

        result = []
        source_keys = list(by_source.keys())
        max_len = max(len(v) for v in by_source.values()) if by_source else 0

        for i in range(max_len):
            for source in source_keys:
                if i < len(by_source[source]):
                    result.append(by_source[source][i])

        return result

    def download_clip(
        self,
        clip_id: str,
        download_url: str,
        quality: str = "hd"
    ) -> Dict[str, Any]:
        """
        Start downloading a clip asynchronously.

        Args:
            clip_id: Unique clip identifier
            download_url: URL to download from
            quality: Quality label for filename

        Returns:
            Job information dict
        """
        job_id = hashlib.md5(f"{clip_id}_{quality}".encode()).hexdigest()[:12]

        # Check if already downloading
        if job_id in self.download_jobs:
            return self.download_jobs[job_id]

        # Create filename
        filename = f"{clip_id}_{quality}.mp4"
        filepath = self.download_dir / filename

        # Initialize job
        self.download_jobs[job_id] = {
            "job_id": job_id,
            "clip_id": clip_id,
            "quality": quality,
            "status": "downloading",
            "progress": 0,
            "filepath": str(filepath),
            "filename": filename,
            "error": None
        }

        # Start download in background
        thread = threading.Thread(
            target=self._download_worker,
            args=(job_id, download_url, filepath)
        )
        thread.daemon = True
        thread.start()

        return self.download_jobs[job_id]

    def _download_worker(self, job_id: str, url: str, filepath: Path):
        """Background worker for downloading files"""
        try:
            def progress_hook(block_num, block_size, total_size):
                if total_size > 0:
                    progress = min(100, int(block_num * block_size * 100 / total_size))
                    self.download_jobs[job_id]["progress"] = progress

            urllib.request.urlretrieve(url, filepath, progress_hook)

            self.download_jobs[job_id]["status"] = "completed"
            self.download_jobs[job_id]["progress"] = 100

        except Exception as e:
            self.download_jobs[job_id]["status"] = "failed"
            self.download_jobs[job_id]["error"] = str(e)

    def get_download_status(self, job_id: str) -> Optional[Dict[str, Any]]:
        """Get the status of a download job"""
        return self.download_jobs.get(job_id)

    def get_popular_topics(self) -> List[Dict[str, Any]]:
        """Get a list of popular B-roll topics for inspiration"""
        return [
            {"topic": "city skyline", "category": "Urban", "description": "City views, skyscrapers, urban landscapes"},
            {"topic": "ocean waves", "category": "Nature", "description": "Beach scenes, crashing waves, sea"},
            {"topic": "forest", "category": "Nature", "description": "Trees, woodland, nature paths"},
            {"topic": "technology", "category": "Tech", "description": "Computers, coding, digital"},
            {"topic": "business meeting", "category": "Business", "description": "Office, corporate, teamwork"},
            {"topic": "cooking food", "category": "Food", "description": "Kitchen, recipes, ingredients"},
            {"topic": "workout fitness", "category": "Health", "description": "Exercise, gym, sports"},
            {"topic": "clouds timelapse", "category": "Sky", "description": "Moving clouds, dramatic sky"},
            {"topic": "traffic cars", "category": "Transport", "description": "Roads, vehicles, driving"},
            {"topic": "coffee", "category": "Lifestyle", "description": "Coffee making, cafe, drinks"},
            {"topic": "money finance", "category": "Business", "description": "Currency, investments, banking"},
            {"topic": "space stars", "category": "Space", "description": "Galaxy, astronomy, universe"},
            {"topic": "rain drops", "category": "Weather", "description": "Rainfall, storm, water droplets"},
            {"topic": "fire flames", "category": "Elements", "description": "Burning fire, campfire, flames"},
            {"topic": "crowd people", "category": "People", "description": "Busy streets, gatherings, social"},
            {"topic": "drone aerial", "category": "Aerial", "description": "Bird's eye view, flying shots"},
            {"topic": "sunset sunrise", "category": "Time", "description": "Golden hour, dawn, dusk"},
            {"topic": "abstract motion", "category": "Abstract", "description": "Particles, shapes, backgrounds"},
            {"topic": "medical health", "category": "Health", "description": "Hospital, doctors, healthcare"},
            {"topic": "construction", "category": "Industry", "description": "Building, workers, machinery"}
        ]

    def get_clip_suggestions(self, topic: str) -> List[str]:
        """Get related search suggestions for a topic"""
        suggestions_map = {
            "city": ["city skyline night", "city traffic", "city aerial drone", "busy street"],
            "nature": ["forest path", "mountain view", "waterfall", "wildlife animals"],
            "business": ["office work", "handshake deal", "typing keyboard", "meeting room"],
            "technology": ["coding screen", "server room", "robot ai", "smartphone"],
            "food": ["cooking kitchen", "restaurant", "fresh ingredients", "plating dish"],
            "travel": ["airplane flying", "luggage airport", "tourist landmark", "road trip"],
            "health": ["doctor patient", "exercise workout", "meditation yoga", "healthy food"],
            "education": ["classroom", "books library", "writing notes", "graduation"],
        }

        # Find matching category
        topic_lower = topic.lower()
        for key, suggestions in suggestions_map.items():
            if key in topic_lower:
                return suggestions

        # Default suggestions based on common B-roll needs
        return [
            f"{topic} close up",
            f"{topic} wide shot",
            f"{topic} slow motion",
            f"{topic} timelapse"
        ]


# Create a singleton instance
_finder_instance: Optional[BRollFinder] = None


def get_broll_finder() -> BRollFinder:
    """Get or create the BRollFinder singleton"""
    global _finder_instance
    if _finder_instance is None:
        _finder_instance = BRollFinder(
            download_dir="downloads/broll"
        )
    return _finder_instance
