from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, Form, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from database import engine, Base, get_db
from models import User
from schemas import LoginResponse, UserResponse
from auth import hash_password, create_token, get_current_user
from zepiris import enroll_face, search_face, delete_face
from config import settings

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    Base.metadata.create_all(bind=engine)
    yield
    # Shutdown

app = FastAPI(title="KVGAI Auth", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
async def health():
    return {"status": "ok", "zepiris_url": settings.ZEPIRIS_URL}

@app.post("/register")
async def register(
    name: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    selfie: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. Check email not already in DB
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        if not existing_user.face_enrolled:
            # Clean up incomplete user registration attempt
            db.delete(existing_user)
            db.commit()
        else:
            raise HTTPException(status_code=409, detail="Email already registered")

    # 2. Hash password
    hashed_pwd = hash_password(password)

    # 3. Create user in DB
    new_user = User(
        name=name,
        email=email,
        password=hashed_pwd,
        face_enrolled=False
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    try:
        # 4. Read selfie bytes
        image_bytes = await selfie.read()
        if not image_bytes or len(image_bytes) < 1000:
            raise HTTPException(status_code=400, detail="Invalid or empty image uploaded")

        # 5. Call enroll_face
        zep_res = await enroll_face(new_user.id, image_bytes)

        # 6. Check ZepIris response
        # Check if ZepIris returned a direct error detail string (legacy/docker mock error)
        if "detail" in zep_res and isinstance(zep_res["detail"], str):
            raise HTTPException(status_code=400, detail=zep_res["detail"])

        # ZepIris /insert wraps 422 IQA failures inside a 'detail' dictionary
        if "detail" in zep_res and isinstance(zep_res["detail"], dict):
            iqa = zep_res["detail"].get("imageQualityAssessment", {})
        else:
            iqa = zep_res.get("imageQualityAssessment", {})
            
        if not iqa.get("passed", True):
            failed_checks = []
            if "nsfw" in iqa and not iqa["nsfw"].get("is_safe", True):
                failed_checks.append("nsfw")
            if "spoof" in iqa and not iqa["spoof"].get("is_live", True):
                failed_checks.append("liveness")
            if "blur" in iqa and not iqa["blur"].get("is_sharp", True):
                failed_checks.append("blur")
                
            detail = f"Image quality check failed: {', '.join(failed_checks) if failed_checks else 'low quality'}"
            raise HTTPException(status_code=422, detail=detail)

        # Support both refactored (nested userOperationResult) and docker mock (root status) formats
        uor = zep_res.get("userOperationResult", {})
        status = uor.get("status") if isinstance(uor, dict) else None
        if not status:
            status = zep_res.get("status")

        if status != "success":
            raise HTTPException(status_code=500, detail="Failed to enroll face in ZepIris")

        # 7. Update face_enrolled
        new_user.face_enrolled = True
        db.commit()

        # 8. Return success
        return {"message": "Registration successful", "user_id": new_user.id}

    except Exception as e:
        db.delete(new_user)
        db.commit()
        raise e

@app.post("/login", response_model=LoginResponse)
async def login(
    selfie: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. Read selfie bytes
    image_bytes = await selfie.read()
    if not image_bytes or len(image_bytes) < 1000:
        raise HTTPException(status_code=400, detail="Invalid or empty image uploaded")

    # 2. Call search_face
    zep_res = await search_face(image_bytes)

    # Check if ZepIris returned a direct error detail string (legacy/docker mock error)
    if "detail" in zep_res and isinstance(zep_res["detail"], str):
        raise HTTPException(status_code=400, detail=zep_res["detail"])

    # 3. Check imageQualityAssessment.passed
    iqa = zep_res.get("imageQualityAssessment", {})
    if not iqa.get("passed", True):
        failed_checks = []
        if "nsfw" in iqa and not iqa["nsfw"].get("is_safe", True):
            failed_checks.append("nsfw")
        if "spoof" in iqa and not iqa["spoof"].get("is_live", True):
            failed_checks.append("liveness")
        if "blur" in iqa and not iqa["blur"].get("is_sharp", True):
            failed_checks.append("blur")
            
        detail = f"Image quality check failed: {', '.join(failed_checks) if failed_checks else 'low quality'}"
        raise HTTPException(status_code=422, detail=detail)

    # 4. Check searchResult.matches
    # Support both refactored (nested searchResult) and docker mock (root matches) formats
    search_res = zep_res.get("searchResult", {})
    if isinstance(search_res, dict) and "matches" in search_res:
        matches = search_res.get("matches", [])
    else:
        matches = zep_res.get("matches", [])

    if not matches:
        raise HTTPException(status_code=401, detail="Face not recognized")

    best_match = matches[0]

    # 5. Check match score
    if best_match.get("score", 0) < settings.SIMILARITY_THRESHOLD:
        raise HTTPException(status_code=401, detail="Face not recognized")

    # 6. Look up user by id
    matched_id = best_match.get("id")
    user = db.query(User).filter(User.id == matched_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="Face not recognized")

    # 7. Create token
    token = create_token(user.id)

    # 8. Return LoginResponse
    return LoginResponse(
        token=token,
        user_id=user.id,
        name=user.name,
        email=user.email
    )

@app.get("/me", response_model=UserResponse)
async def me(
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return UserResponse(
        user_id=user.id,
        name=user.name,
        email=user.email,
        face_enrolled=user.face_enrolled
    )
