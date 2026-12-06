from abc import ABC, abstractmethod
from typing import List
from backend.models import OnlineTrackOut


class BaseMusicProvider(ABC):
    """Abstract base class for all modular online music search providers."""

    name: str = "base"
    display_name: str = "Base Provider"
    is_primary: bool = True

    @abstractmethod
    async def search(self, query: str, limit: int = 8) -> List[OnlineTrackOut]:
        """Search for tracks asynchronously and return normalized OnlineTrackOut items."""
        raise NotImplementedError
