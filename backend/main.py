"""
main.py — FastAPI entry point
==============================
Run with: uvicorn main:app --reload
Auto docs at http://localhost:8000/docs
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import Base, engine
from routes import plans, progress, targets, users

from dotenv import load_dotenv
load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Fitness App API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(targets.router)
app.include_router(plans.router, prefix="/plans")
app.include_router(progress.router, prefix="/progress")


@app.get("/")
def root():
    return {"status": "ok"}
