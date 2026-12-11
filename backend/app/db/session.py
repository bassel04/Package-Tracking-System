"""Compatibility exports; all features use the canonical async session."""
from app.database import engine, get_db, async_session_maker
SessionLocal = async_session_maker
__all__ = ['engine', 'get_db', 'SessionLocal']
