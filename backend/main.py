"""
MutuelleControl — FastAPI Backend
Gestion des contre-visites médicales
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import create_tables
from routers import auth, adherents, dossiers, doctors, rendez_vous, resultats, dashboard

app = FastAPI(
    title="MutuelleControl API",
    description="API de gestion des contre-visites médicales",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:80", "http://localhost"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Create tables on startup ──────────────────────────────────────
@app.on_event("startup")
def startup():
    create_tables()


# ── Routers ───────────────────────────────────────────────────────
PREFIX = "/api/v1"

app.include_router(auth.router,        prefix=PREFIX)
app.include_router(adherents.router,   prefix=PREFIX)
app.include_router(dossiers.router,    prefix=PREFIX)
app.include_router(doctors.router,     prefix=PREFIX)
app.include_router(rendez_vous.router, prefix=PREFIX)
app.include_router(resultats.router,   prefix=PREFIX)
app.include_router(dashboard.router,   prefix=PREFIX)


@app.get("/")
def root():
    return {"message": "MutuelleControl API", "docs": "/api/docs"}
