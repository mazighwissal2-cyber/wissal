"""
Adherents Router
"""
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import Adherent, Dossier
from schemas import AdherentCreate, AdherentUpdate, AdherentResponse, PaginatedResponse
from auth import require_admin

router = APIRouter(prefix="/adherents", tags=["Adhérents"])


def _paginate(query, page, per_page):
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    last_page = max(1, (total + per_page - 1) // per_page)
    return total, items, last_page


@router.get("", response_model=PaginatedResponse)
def list_adherents(
    search: str = Query(""),
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    q = db.query(Adherent)
    if search:
        like = f"%{search}%"
        q = q.filter(
            Adherent.nom.ilike(like)
            | Adherent.prenom.ilike(like)
            | Adherent.cin.ilike(like)
            | Adherent.numero_adherent.ilike(like)
            | Adherent.email.ilike(like)
        )

    total, items, last_page = _paginate(q.order_by(Adherent.created_at.desc()), page, per_page)

    # Attach dossier count
    result = []
    for a in items:
        count = db.query(func.count(Dossier.id)).filter(Dossier.adherent_id == a.id).scalar()
        r = AdherentResponse.model_validate(a)
        r.dossiers_count = count
        result.append(r)

    return PaginatedResponse(
        data=[r.model_dump() for r in result],
        total=total, page=page, per_page=per_page, last_page=last_page,
        from_=(page - 1) * per_page + 1 if total else 0,
        to=min(page * per_page, total),
    )


@router.post("", response_model=AdherentResponse, status_code=201)
def create_adherent(
    payload: AdherentCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    if db.query(Adherent).filter(Adherent.cin == payload.cin).first():
        raise HTTPException(400, detail="CIN déjà utilisé.")

    num = payload.numero_adherent or f"ADH-{str(uuid.uuid4())[:6].upper()}"

    adherent = Adherent(**payload.model_dump(exclude={"numero_adherent"}), numero_adherent=num)
    db.add(adherent)
    db.commit()
    db.refresh(adherent)
    r = AdherentResponse.model_validate(adherent)
    r.dossiers_count = 0
    return r


@router.get("/{adherent_id}", response_model=AdherentResponse)
def get_adherent(
    adherent_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    a = db.query(Adherent).filter(Adherent.id == adherent_id).first()
    if not a:
        raise HTTPException(404, detail="Adhérent introuvable.")
    count = db.query(func.count(Dossier.id)).filter(Dossier.adherent_id == a.id).scalar()
    r = AdherentResponse.model_validate(a)
    r.dossiers_count = count
    return r


@router.put("/{adherent_id}", response_model=AdherentResponse)
def update_adherent(
    adherent_id: int,
    payload: AdherentUpdate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    a = db.query(Adherent).filter(Adherent.id == adherent_id).first()
    if not a:
        raise HTTPException(404, detail="Adhérent introuvable.")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(a, k, v)
    db.commit()
    db.refresh(a)
    count = db.query(func.count(Dossier.id)).filter(Dossier.adherent_id == a.id).scalar()
    r = AdherentResponse.model_validate(a)
    r.dossiers_count = count
    return r


@router.delete("/{adherent_id}")
def delete_adherent(
    adherent_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    a = db.query(Adherent).filter(Adherent.id == adherent_id).first()
    if not a:
        raise HTTPException(404, detail="Adhérent introuvable.")
    db.delete(a)
    db.commit()
    return {"message": "Adhérent supprimé."}
