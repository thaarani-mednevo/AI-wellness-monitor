from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Health Monitor"
    DATABASE_URL: str = "sqlite:///./health.db"
    SECRET_KEY: str = "SUPERSECRET_KEY_123"

settings = Settings()