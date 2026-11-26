"""Wiki.js sidecar integration for Lenses Studio."""

from lenses.wikijs.proxy import proxy_wikijs_request, wikijs_enabled
from lenses.wikijs.sidecar import sidecar_health, wikijs_port

__all__ = ["proxy_wikijs_request", "sidecar_health", "wikijs_enabled", "wikijs_port"]
