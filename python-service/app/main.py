from fastapi import FastAPI
from fastapi.responses import JSONResponse
from app.revenueguard import router as revenueguard_router

from app.services.health import (
    check_database,
    check_redis,
)

app = FastAPI(
    title="NetOps ERP Automation Service",
    description=(
        "Network monitoring, billing reconciliation "
        "and enterprise automation."
    ),
    version="1.0.0",
)
app.include_router(revenueguard_router)

@app.get("/", tags=["General"])
def root():
    return {
        "application": "NetOps ERP",
        "service": "Python Automation",
        "version": "1.0.0",
        "documentation": "/docs",
    }


@app.get("/health", tags=["System"])
def health_check():

    database = check_database()
    redis = check_redis()

    healthy = database and redis

    return JSONResponse(
        status_code=200 if healthy else 503,
        content={
            "application": "NetOps ERP",
            "service": "Python Automation",
            "version": "1.0.0",
            "status": "healthy" if healthy else "degraded",
            "services": {
                "database": (
                    "connected" if database
                    else "disconnected"
                ),
                "redis": (
                    "connected" if redis
                    else "disconnected"
                ),
            },
        },
    )