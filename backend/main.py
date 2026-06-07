import os
import json
import uuid
import shutil
from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from typing import List
import logging

from backend.database import engine, Base, get_db
from backend.models import Job
from backend.services import run_pipeline_background
from backend.auth import get_current_user, create_access_token

# Initialize Database
try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"Warning: Could not create tables. {e}")

app = FastAPI(title="Keyword Magic Clean API v2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("backend/jobs", exist_ok=True)
os.makedirs("backend/uploads", exist_ok=True)
os.makedirs("backend/outputs", exist_ok=True)

@app.post("/api/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    expected_user = os.environ.get("APP_USER")
    expected_password = os.environ.get("APP_PASSWORD")
    
    if not expected_user or not expected_password:
        raise HTTPException(status_code=500, detail="Credenciales de servidor no configuradas.")
        
    if form_data.username != expected_user or form_data.password != expected_password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    access_token = create_access_token(data={"sub": expected_user})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/api/process")
async def process_keywords(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    business_name: str = Form(""),
    website: str = Form(""),
    value_proposition: str = Form(""),
    services_offered: str = Form(""),
    services_not_offered: str = Form(""),
    buyer_persona: str = Form(""),
    competitors: str = Form(""),
    exclusion_terms: str = Form(""),
    aditional_instruccions: str = Form(""),
    test_mode: bool = Form(False),
    test_size: int = Form(50),
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user)
):
    job_id = str(uuid.uuid4())
    file_extension = os.path.splitext(file.filename)[1]
    file_path = f"backend/uploads/{job_id}{file_extension}"
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    context = {
        "business_name": business_name,
        "website": website,
        "value_proposition": value_proposition,
        "services_offered": services_offered,
        "services_not_offered": services_not_offered,
        "buyer_persona": buyer_persona,
        "competitors": competitors,
        "exclusion_terms": exclusion_terms,
        "aditional_instruccions": aditional_instruccions
    }
    
    # Initialize job in DB
    job_name = f"Job_{file.filename}_{job_id[:4]}"
    new_job = Job(
        id=job_id,
        name=job_name,
        status="pending",
        progress=0,
        message="Recibido. Esperando ejecución..."
    )
    db.add(new_job)
    db.commit()
        
    background_tasks.add_task(run_pipeline_background, job_id, file_path, context, test_mode, test_size)
    return JSONResponse({"job_id": job_id, "status": "pending", "name": job_name})

@app.get("/api/jobs")
async def list_jobs(db: Session = Depends(get_db), current_user: str = Depends(get_current_user)):
    jobs = db.query(Job).order_by(Job.created_at.desc()).all()
    return [{"id": j.id, "name": j.name, "status": j.status, "progress": j.progress, "message": j.message, "created_at": j.created_at.isoformat()} for j in jobs]

@app.get("/api/status/{job_id}")
async def get_job_status(job_id: str, db: Session = Depends(get_db), current_user: str = Depends(get_current_user)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return JSONResponse({"error": "Job not found"}, status_code=404)
    return {
        "job_id": job.id,
        "name": job.name,
        "status": job.status,
        "progress": job.progress,
        "message": job.message,
        "error": job.error
    }

@app.put("/api/jobs/{job_id}")
async def rename_job(job_id: str, new_name: str = Form(...), db: Session = Depends(get_db), current_user: str = Depends(get_current_user)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return JSONResponse({"error": "Job not found"}, status_code=404)
    job.name = new_name
    db.commit()
    return {"message": "Renombrado exitosamente", "name": job.name}

@app.delete("/api/jobs/{job_id}")
async def delete_job(job_id: str, db: Session = Depends(get_db), current_user: str = Depends(get_current_user)):
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return JSONResponse({"error": "Job not found"}, status_code=404)
        
    db.delete(job)
    db.commit()
    
    # Try to clean up files
    for path in [f"backend/outputs/{job_id}_cleaned.xlsx", f"backend/uploads/{job_id}.xlsx", f"backend/uploads/{job_id}.csv"]:
        if os.path.exists(path):
            try:
                os.remove(path)
            except:
                pass
                
    return {"message": "Job eliminado exitosamente"}

@app.get("/api/download/{job_id}")
async def download_result(job_id: str, current_user: str = Depends(get_current_user)):
    output_path = f"backend/outputs/{job_id}_cleaned.xlsx"
    if not os.path.exists(output_path):
        return JSONResponse({"error": "Archivo no encontrado o proceso incompleto"}, status_code=404)
        
    return FileResponse(
        output_path, 
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"Keyword_Magic_Cleaned_{job_id[-8:]}.xlsx"
    )

# Serve frontend static files in production
frontend_dist = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")
if os.path.isdir(frontend_dist):
    from fastapi.staticfiles import StaticFiles
    
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        file_path = os.path.join(frontend_dist, full_path)
        if full_path and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(frontend_dist, "index.html"))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
