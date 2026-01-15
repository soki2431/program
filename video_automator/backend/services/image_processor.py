"""Image processing utilities."""

from PIL import Image
import os


class ImageProcessor:
    """Utility class for processing images."""

    @staticmethod
    def resize_for_canvas(image_path: str, canvas_width: int, canvas_height: int,
                          overscale: float = 1.0) -> Image.Image:
        """
        Resize image to fill canvas completely (crop to fill).

        Args:
            image_path: Path to the image file.
            canvas_width: Target canvas width.
            canvas_height: Target canvas height.
            overscale: Scale factor for motion room (default 1.0 = no extra).

        Returns:
            Processed PIL Image.
        """
        img = Image.open(image_path).convert('RGB')
        return ImageProcessor._fit_to_canvas(img, canvas_width, canvas_height, overscale)

    @staticmethod
    def _fit_to_canvas(img: Image.Image, canvas_width: int, canvas_height: int,
                       overscale: float = 1.0) -> Image.Image:
        """Fit image to canvas dimensions."""
        img_aspect = img.width / img.height
        canvas_aspect = canvas_width / canvas_height

        if img_aspect > canvas_aspect:
            # Image is wider — fit to height, crop sides
            new_height = int(canvas_height * overscale)
            new_width = int(new_height * img_aspect)
        else:
            # Image is taller — fit to width, crop top/bottom
            new_width = int(canvas_width * overscale)
            new_height = int(new_width / img_aspect)

        img_resized = img.resize((new_width, new_height), Image.LANCZOS)

        # Center crop to canvas size
        target_w = int(canvas_width * overscale)
        target_h = int(canvas_height * overscale)

        left = (new_width - target_w) // 2
        top = (new_height - target_h) // 2
        right = left + target_w
        bottom = top + target_h

        return img_resized.crop((left, top, right, bottom))

    @staticmethod
    def create_thumbnail(image_path: str, size: tuple = (200, 200)) -> Image.Image:
        """
        Create a thumbnail from an image.

        Args:
            image_path: Path to the image file.
            size: Thumbnail size tuple (width, height).

        Returns:
            Thumbnail PIL Image.
        """
        img = Image.open(image_path).convert('RGB')
        img.thumbnail(size, Image.LANCZOS)
        return img

    @staticmethod
    def get_dimensions(image_path: str) -> tuple:
        """
        Get image dimensions.

        Args:
            image_path: Path to the image file.

        Returns:
            Tuple of (width, height).
        """
        with Image.open(image_path) as img:
            return img.size

    @staticmethod
    def validate_image(image_path: str) -> bool:
        """
        Validate that a file is a valid image.

        Args:
            image_path: Path to the image file.

        Returns:
            True if valid image, False otherwise.
        """
        try:
            with Image.open(image_path) as img:
                img.verify()
            return True
        except Exception:
            return False
