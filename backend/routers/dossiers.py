"""
Dossiers Router
"""
import uuid
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from database import get_db
from models import Dossier, Adherent, RendezVous
from schemas import DossierCreate, DossierUpdate, DossierResponse, PaginatedResponse, AdherentBrief
from auth import require_admin

router = APIRouter(prefix="/dossiers", tags=["Dossiers"])


@router.get("", response_model=PaginatedResponse)
def list_dossiers(
    search: str = Query(""),
    statut: str = Query(""),
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    adherent_id: int = Query(None),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    q = db.query(Dossier).options(joinedload(Dossier.adherent))

    if statut:
        q = q.filter(Dossier.statut == statut)
    if adherent_id:
        q = q.filter(Dossier.adherent_id == adherent_id)
    if search:
        like = f"%{search}%"
        q = q.filter(
            Dossier.numero_dossier.ilike(like)
            | Dossier.type_soin.ilike(like)
            | Dossier.adherent.has(
                Adherent.nom.ilike(like)
                | Adherent.prenom.ilike(like)
                | Adherent.cin.ilike(like)
            )
        )

    total = q.count()
    items = q.order_by(Dossier.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
    last_page = max(1, (total + per_page - 1) // per_page)

    result = []
    for d in items:
        rdv_count = db.query(func.count(RendezVous.id)).filter(RendezVous.dossier_id == d.id).scalar()
        r = DossierResponse.model_validate(d)
        r.rendez_vous_count = rdv_count
        result.append(r)

    return PaginatedResponse(
        data=[r.model_dump() for r in result],
        total=total, page=page, per_page=per_page, last_page=last_page,
        from_=(page - 1) * per_page + 1 if total else 0,
        to=min(page * per_page, total),
    )


@router.post("", response_model=DossierResponse, status_code=201)
def create_dossier(
    payload: DossierCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    if not db.query(Adherent).filter(Adherent.id == payload.adherent_id).first():
        raise HTTPException(404, detail="Adhérent introuvable.")

    num = f"DOS-{date.today().year}-{str(uuid.uuid4())[:6].upper()}"
    dossier = Dossier(**payload.model_dump(), numero_dossier=num)
    db.add(dossier)
    db.commit()
    db.refresh(dossier)
    db.refresh(dossier, ["adherent"])
    r = DossierResponse.model_validate(dossier)
    r.rendez_vous_count = 0
    return r


@router.get("/{dossier_id}", response_model=DossierResponse)
def get_dossier(
    dossier_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    d = db.query(Dossier).options(
        joinedload(Dossier.adherent),
        joinedload(Dossier.rendez_vous)
    ).filter(Dossier.id == dossier_id).first()
    if not d:
        raise HTTPException(404, detail="Dossier introuvable.")
    r = DossierResponse.model_validate(d)
    r.rendez_vous_count = len(d.rendez_vous)
    return r


@router.put("/{dossier_id}", response_model=DossierResponse)
def update_dossier(
    dossier_id: int,
    payload: DossierUpdate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    d = db.query(Dossier).options(joinedload(Dossier.adherent)).filter(Dossier.id == dossier_id).first()
    if not d:
        raise HTTPException(404, detail="Dossier introuvable.")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(d, k, v)
    db.commit()
    db.refresh(d)
    count = db.query(func.count(RendezVous.id)).filter(RendezVous.dossier_id == d.id).scalar()
    r = DossierResponse.model_validate(d)
    r.rendez_vous_count = count
    return r


@router.delete("/{dossier_id}")
def delete_dossier(
    dossier_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    d = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    if not d:
        raise HTTPException(404, detail="Dossier introuvable.")
    db.delete(d)
    db.commit()
    return {"message": "Dossier supprimé."}
