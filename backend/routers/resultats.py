"""
Résultats Médicaux Router
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from database import get_db
from models import ResultatMedical, RendezVous, Doctor, Dossier, User
from schemas import ResultatCreate, ResultatUpdate, ResultatResponse, PaginatedResponse
from auth import get_current_user, require_admin

router = APIRouter(prefix="/resultats", tags=["Résultats"])


@router.get("", response_model=PaginatedResponse)
def list_resultats(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(ResultatMedical).options(
        joinedload(ResultatMedical.rendez_vous).joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(ResultatMedical.doctor).joinedload(Doctor.user),
    )
    if current_user.role == "doctor" and current_user.doctor:
        q = q.filter(ResultatMedical.doctor_id == current_user.doctor.id)

    total = q.count()
    items = q.order_by(ResultatMedical.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
    last_page = max(1, (total + per_page - 1) // per_page)

    return PaginatedResponse(
        data=[ResultatResponse.model_validate(r).model_dump() for r in items],
        total=total, page=page, per_page=per_page, last_page=last_page,
        from_=(page - 1) * per_page + 1 if total else 0,
        to=min(page * per_page, total),
    )


@router.post("", response_model=ResultatResponse, status_code=201)
def create_resultat(
    payload: ResultatCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rdv = db.query(RendezVous).filter(RendezVous.id == payload.rendez_vous_id).first()
    if not rdv:
        raise HTTPException(404, detail="Rendez-vous introuvable.")

    if current_user.role == "doctor" and current_user.doctor:
        if current_user.doctor.id != rdv.doctor_id:
            raise HTTPException(403, detail="Ce rendez-vous ne vous est pas assigné.")

    if db.query(ResultatMedical).filter(ResultatMedical.rendez_vous_id == payload.rendez_vous_id).first():
        raise HTTPException(422, detail="Un résultat existe déjà pour ce rendez-vous.")

    resultat = ResultatMedical(**payload.model_dump(), doctor_id=rdv.doctor_id)
    db.add(resultat)
    rdv.statut = "complete"
    db.commit()
    db.refresh(resultat)

    full = db.query(ResultatMedical).options(
        joinedload(ResultatMedical.rendez_vous).joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(ResultatMedical.doctor).joinedload(Doctor.user),
    ).filter(ResultatMedical.id == resultat.id).first()

    return ResultatResponse.model_validate(full)


@router.get("/{resultat_id}", response_model=ResultatResponse)
def get_resultat(
    resultat_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(get_current_user),
):
    r = db.query(ResultatMedical).options(
        joinedload(ResultatMedical.rendez_vous).joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(ResultatMedical.doctor).joinedload(Doctor.user),
    ).filter(ResultatMedical.id == resultat_id).first()
    if not r:
        raise HTTPException(404, detail="Résultat introuvable.")
    return ResultatResponse.model_validate(r)


@router.put("/{resultat_id}", response_model=ResultatResponse)
def update_resultat(
    resultat_id: int,
    payload: ResultatUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = db.query(ResultatMedical).filter(ResultatMedical.id == resultat_id).first()
    if not r:
        raise HTTPException(404, detail="Résultat introuvable.")
    if current_user.role == "doctor" and current_user.doctor and current_user.doctor.id != r.doctor_id:
        raise HTTPException(403, detail="Non autorisé.")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(r, k, v)
    db.commit()
    db.refresh(r)
    return ResultatResponse.model_validate(r)
