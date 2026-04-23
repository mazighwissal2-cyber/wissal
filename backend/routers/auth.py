"""
Auth Router — login / logout / me
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import LoginRequest, TokenResponse, UserResponse, DoctorBrief
from auth import verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not verify_password(payload.password, user.password):
        raise HTTPException(status_code=401, detail="Identifiants incorrects.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Compte désactivé.")

    token = create_access_token({"sub": str(user.id), "role": user.role})

    doctor_brief = None
    if user.doctor:
        doctor_brief = DoctorBrief(id=user.doctor.id, specialite=user.doctor.specialite)

    return TokenResponse(
        access_token=token,
        token_type="Bearer",
        user=UserResponse(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            doctor=doctor_brief,
        ),
    )


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    doctor_brief = None
    if current_user.doctor:
        doctor_brief = DoctorBrief(
            id=current_user.doctor.id,
            specialite=current_user.doctor.specialite
        )
    return UserResponse(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
        role=current_user.role,
        doctor=doctor_brief,
    )


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    # JWT is stateless — client just discards the token
    return {"message": "Déconnexion réussie."}
