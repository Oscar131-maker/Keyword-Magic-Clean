from sqlalchemy import Column, String, Integer, DateTime
from datetime import datetime
from backend.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, index=True)
    status = Column(String, default="pending")
    progress = Column(Integer, default=0)
    message = Column(String, default="")
    error = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
