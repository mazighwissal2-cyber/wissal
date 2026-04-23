"""
Doctors & Availabilities Router
"""
from datetime import date, datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from database import get_db
from models import Doctor, User, DoctorAvailability, RendezVous
from schemas import (
    DoctorCreate, DoctorUpdate, DoctorResponse,
    AvailabilityCreate, AvailabilityResponse,
    TimeSlot, PaginatedResponse, UserBrief
)
from auth import require_admin, get_current_user, hash_password

router = APIRouter(prefix="/doctors", tags=["Médecins"])


# ── Doctors CRUD ──────────────────────────────────────────────────

@router.get("", response_model=PaginatedResponse)
def list_doctors(
    search: str = Query(""),
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    q = db.query(Doctor).options(joinedload(Doctor.user))
    if search:
        like = f"%{search}%"
        q = q.filter(
            Doctor.specialite.ilike(like)
            | Doctor.user.has(User.name.ilike(like) | User.email.ilike(like))
        )

    total = q.count()
    items = q.order_by(Doctor.id.desc()).offset((page - 1) * per_page).limit(per_page).all()
    last_page = max(1, (total + per_page - 1) // per_page)

    result = []
    for d in items:
        count = db.query(func.count(RendezVous.id)).filter(RendezVous.doctor_id == d.id).scalar()
        r = DoctorResponse.model_validate(d)
        r.rendez_vous_count = count
        result.append(r)

    return PaginatedResponse(
        data=[r.model_dump() for r in result],
        total=total, page=page, per_page=per_page, last_page=last_page,
        from_=(page - 1) * per_page + 1 if total else 0,
        to=min(page * per_page, total),
    )


@router.post("", response_model=DoctorResponse, status_code=201)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    if db.query(User).filter(User.email == payload.email).first():
        raise HTTPException(400, detail="Email déjà utilisé.")

    user = User(
        name=payload.name,
        email=payload.email,
        password=hash_password(payload.password),
        role="doctor",
    )
    db.add(user)
    db.flush()

    doctor = Doctor(
        user_id=user.id,
        specialite=payload.specialite,
        telephone=payload.telephone,
        cabinet_adresse=payload.cabinet_adresse,
    )
    db.add(doctor)
    db.commit()
    db.refresh(doctor)
    db.refresh(doctor, ["user"])
    r = DoctorResponse.model_validate(doctor)
    r.rendez_vous_count = 0
    return r


@router.get("/{doctor_id}", response_model=DoctorResponse)
def get_doctor(
    doctor_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    d = db.query(Doctor).options(joinedload(Doctor.user)).filter(Doctor.id == doctor_id).first()
    if not d:
        raise HTTPException(404, detail="Médecin introuvable.")
    count = db.query(func.count(RendezVous.id)).filter(RendezVous.doctor_id == d.id).scalar()
    r = DoctorResponse.model_validate(d)
    r.rendez_vous_count = count
    return r


@router.put("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: int,
    payload: DoctorUpdate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    d = db.query(Doctor).options(joinedload(Doctor.user)).filter(Doctor.id == doctor_id).first()
    if not d:
        raise HTTPException(404, detail="Médecin introuvable.")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data:  d.user.name = data.pop("name")
    if "email" in data: d.user.email = data.pop("email")
    for k, v in data.items():
        setattr(d, k, v)

    db.commit()
    db.refresh(d)
    count = db.query(func.count(RendezVous.id)).filter(RendezVous.doctor_id == d.id).scalar()
    r = DoctorResponse.model_validate(d)
    r.rendez_vous_count = count
    return r


# ── Available time slots ──────────────────────────────────────────

@router.get("/{doctor_id}/slots")
def get_slots(
    doctor_id: int,
    date: date = Query(...),
    db: Session = Depends(get_db),
    _: object = Depends(get_current_user),
):
    avail = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == doctor_id,
        DoctorAvailability.date == date,
        DoctorAvailability.is_active == True,
    ).first()

    if not avail:
        return {"slots": [], "message": "Aucune disponibilité ce jour."}

    # Already booked times
    booked = db.query(RendezVous.heure_rdv).filter(
        RendezVous.doctor_id == doctor_id,
        RendezVous.date_rdv == date,
        RendezVous.statut.in_(["planifie", "complete"]),
    ).all()
    booked_times = {str(b[0])[:5] for b in booked}

    # Generate slots
    slots = []
    current = datetime.combine(date, avail.heure_debut)
    end     = datetime.combine(date, avail.heure_fin)
    step    = timedelta(minutes=avail.duree_consultation)

    while current < end:
        t = current.strftime("%H:%M")
        slots.append(TimeSlot(time=t, available=t not in booked_times))
        current += step

    return {"slots": [s.model_dump() for s in slots], "availability": AvailabilityResponse.model_validate(avail).model_dump()}


# ── Availabilities CRUD ───────────────────────────────────────────

@router.get("/{doctor_id}/availabilities")
def list_availabilities(
    doctor_id: int,
    upcoming: bool = Query(False),
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    q = db.query(DoctorAvailability).filter(DoctorAvailability.doctor_id == doctor_id)
    if upcoming:
        q = q.filter(DoctorAvailability.date >= date.today())
    items = q.order_by(DoctorAvailability.date, DoctorAvailability.heure_debut).all()
    return [AvailabilityResponse.model_validate(a).model_dump() for a in items]


@router.post("/{doctor_id}/availabilities", status_code=201)
def add_availability(
    doctor_id: int,
    payload: AvailabilityCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    if not db.query(Doctor).filter(Doctor.id == doctor_id).first():
        raise HTTPException(404, detail="Médecin introuvable.")

    # Check overlap
    existing = db.query(DoctorAvailability).filter(
        DoctorAvailability.doctor_id == doctor_id,
        DoctorAvailability.date == payload.date,
    ).all()

    for e in existing:
        if not (payload.heure_fin <= e.heure_debut or payload.heure_debut >= e.heure_fin):
            raise HTTPException(422, detail="Chevauchement avec une disponibilité existante.")

    avail = DoctorAvailability(doctor_id=doctor_id, **payload.model_dump())
    db.add(avail)
    db.commit()
    db.refresh(avail)
    return AvailabilityResponse.model_validate(avail).model_dump()


@router.delete("/{doctor_id}/availabilities/{avail_id}")
def delete_availability(
    doctor_id: int,
    avail_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    avail = db.query(DoctorAvailability).filter(
        DoctorAvailability.id == avail_id,
        DoctorAvailability.doctor_id == doctor_id,
    ).first()
    if not avail:
        raise HTTPException(404, detail="Disponibilité introuvable.")

    has_rdv = db.query(RendezVous).filter(
        RendezVous.doctor_id == doctor_id,
        RendezVous.date_rdv == avail.date,
        RendezVous.statut == "planifie",
    ).first()
    if has_rdv:
        raise HTTPException(422, detail="Des rendez-vous planifiés existent sur ce créneau.")

    db.delete(avail)
    db.commit()
    return {"message": "Disponibilité supprimée."}
