from fastapi import FastAPI

app = FastAPI(
    title="NetOps ERP Automation Service",
    description=(
        "Python-based network monitoring, billing "
        "reconciliation and enterprise automation."
    ),
    version="1.0.0",
)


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
    return {
        "application": "NetOps ERP",
        "service": "Python Automation",
        "version": "1.0.0",
        "status": "running",
    }