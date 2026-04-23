"""
Rendez-Vous Router — with anti double-booking
"""
import uuid
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import RendezVous, Dossier, Doctor, DoctorAvailability, User
from schemas import RendezVousCreate, RendezVousUpdate, RendezVousResponse, PaginatedResponse
from auth import get_current_user, require_admin

router = APIRouter(prefix="/rendez-vous", tags=["Rendez-vous"])


def _load_rdv(db, rdv_id):
    return db.query(RendezVous).options(
        joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(RendezVous.doctor).joinedload(Doctor.user),
        joinedload(RendezVous.resultat),
    ).filter(RendezVous.id == rdv_id).first()


@router.get("", response_model=PaginatedResponse)
def list_rdv(
    search: str = Query(""),
    statut: str = Query(""),
    doctor_id: int = Query(None),
    dossier_id: int = Query(None),
    date_from: date = Query(None),
    date_to: date = Query(None),
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(RendezVous).options(
        joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(RendezVous.doctor).joinedload(Doctor.user),
        joinedload(RendezVous.resultat),
    )

    # Doctors only see their own appointments
    if current_user.role == "doctor" and current_user.doctor:
        q = q.filter(RendezVous.doctor_id == current_user.doctor.id)

    if statut:     q = q.filter(RendezVous.statut == statut)
    if doctor_id:  q = q.filter(RendezVous.doctor_id == doctor_id)
    if dossier_id: q = q.filter(RendezVous.dossier_id == dossier_id)
    if date_from:  q = q.filter(RendezVous.date_rdv >= date_from)
    if date_to:    q = q.filter(RendezVous.date_rdv <= date_to)

    if search:
        like = f"%{search}%"
        q = q.filter(
            RendezVous.reference.ilike(like)
            | RendezVous.dossier.has(
                Dossier.adherent.has(
                    (Dossier.adherent.property.mapper.class_.nom.ilike(like))
                    | (Dossier.adherent.property.mapper.class_.prenom.ilike(like))
                )
            )
        )

    total = q.count()
    items = q.order_by(RendezVous.date_rdv, RendezVous.heure_rdv).offset((page - 1) * per_page).limit(per_page).all()
    last_page = max(1, (total + per_page - 1) // per_page)

    return PaginatedResponse(
        data=[RendezVousResponse.model_validate(r).model_dump() for r in items],
        total=total, page=page, per_page=per_page, last_page=last_page,
        from_=(page - 1) * per_page + 1 if total else 0,
        to=min(page * per_page, total),
    )


@router.post("", response_model=RendezVousResponse, status_code=201)
def create_rdv(
    payload: RendezVousCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    # Check double booking
    conflict = db.query(RendezVous).filter(
        RendezVous.doctor_id == payload.doctor_id,
        RendezVous.date_rdv == payload.date_rdv,
        RendezVous.heure_rdv == payload.heure_rdv,
        RendezVous.statut.in_(["planifie", "complete"]),
    ).first()
    if conflict:
        raise HTTPException(422, detail="Ce médecin a déjà un rendez-vous à cette heure.")

    # Check doctor availability
    avail = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == payload.doctor_id,
        DoctorAvailability.date == payload.date_rdv,
        DoctorAvailability.heure_debut <= payload.heure_rdv,
        DoctorAvailability.heure_fin > payload.heure_rdv,
        DoctorAvailability.is_active == True,
    ).first()
    if not avail:
        raise HTTPException(422, detail="Le médecin n'est pas disponible à ce créneau.")

    ref = f"RDV-{date.today().strftime('%Y%m%d')}-{str(uuid.uuid4())[:5].upper()}"
    rdv = RendezVous(**payload.model_dump(), reference=ref)
    db.add(rdv)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(422, detail="Conflit de rendez-vous détecté.")
    db.refresh(rdv)
    return RendezVousResponse.model_validate(_load_rdv(db, rdv.id))


@router.get("/{rdv_id}", response_model=RendezVousResponse)
def get_rdv(
    rdv_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(get_current_user),
):
    rdv = _load_rdv(db, rdv_id)
    if not rdv:
        raise HTTPException(404, detail="Rendez-vous introuvable.")
    return RendezVousResponse.model_validate(rdv)


@router.put("/{rdv_id}", response_model=RendezVousResponse)
def update_rdv(
    rdv_id: int,
    payload: RendezVousUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()
    if not rdv:
        raise HTTPException(404, detail="Rendez-vous introuvable.")

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(rdv, k, v)
    db.commit()
    return RendezVousResponse.model_validate(_load_rdv(db, rdv_id))


@router.delete("/{rdv_id}")
def delete_rdv(
    rdv_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    rdv = db.query(RendezVous).filter(RendezVous.id == rdv_id).first()
    if not rdv:
        raise HTTPException(404, detail="Rendez-vous introuvable.")
    db.delete(rdv)
    db.commit()
    return {"message": "Rendez-vous supprimé."}
