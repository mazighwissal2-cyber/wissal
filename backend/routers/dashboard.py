"""
Dashboard Router — Statistics
"""
from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, extract

from database import get_db
from models import RendezVous, ResultatMedical, Adherent, Doctor, Dossier, User
from auth import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    is_doctor = current_user.role == "doctor" and current_user.doctor

    # Base query
    rdv_q = db.query(RendezVous)
    if is_doctor:
        rdv_q = rdv_q.filter(RendezVous.doctor_id == current_user.doctor.id)

    total     = rdv_q.count()
    planifies = rdv_q.filter(RendezVous.statut == "planifie").count()
    completes = rdv_q.filter(RendezVous.statut == "complete").count()
    annules   = rdv_q.filter(RendezVous.statut == "annule").count()
    absents   = rdv_q.filter(RendezVous.statut == "absent").count()

    # Upcoming 7 days
    upcoming = db.query(RendezVous).filter(
        RendezVous.date_rdv >= date.today(),
        RendezVous.date_rdv <= date.today() + timedelta(days=7),
        RendezVous.statut == "planifie",
        *([RendezVous.doctor_id == current_user.doctor.id] if is_doctor else [])
    ).count()

    # Today's appointments
    today_rdvs = db.query(RendezVous).options(
        joinedload(RendezVous.dossier).joinedload(Dossier.adherent),
        joinedload(RendezVous.doctor).joinedload(Doctor.user),
    ).filter(
        RendezVous.date_rdv == date.today(),
        RendezVous.statut == "planifie",
        *([RendezVous.doctor_id == current_user.doctor.id] if is_doctor else [])
    ).order_by(RendezVous.heure_rdv).all()

    # Per month (last 6 months)
    per_month = db.query(
        func.date_format(RendezVous.date_rdv, "%Y-%m").label("month"),
        func.count(RendezVous.id).label("total"),
    ).filter(
        RendezVous.date_rdv >= date.today() - timedelta(days=180),
        *([RendezVous.doctor_id == current_user.doctor.id] if is_doctor else [])
    ).group_by("month").order_by("month").all()

    # Decisions distribution
    decisions = db.query(
        ResultatMedical.decision,
        func.count(ResultatMedical.id).label("total"),
    ).group_by(ResultatMedical.decision).all()

    def fmt_rdv(r):
        return {
            "id": r.id,
            "reference": r.reference,
            "heure_rdv": str(r.heure_rdv)[:5],
            "statut": r.statut,
            "dossier": {
                "adherent": {
                    "nom": r.dossier.adherent.nom if r.dossier and r.dossier.adherent else "",
                    "prenom": r.dossier.adherent.prenom if r.dossier and r.dossier.adherent else "",
                }
            } if r.dossier else None,
            "doctor": {"user": {"name": r.doctor.user.name}} if r.doctor and r.doctor.user else None,
        }

    result = {
        "rdv": {
            "total": total,
            "planifies": planifies,
            "completes": completes,
            "annules": annules,
            "absents": absents,
            "upcoming": upcoming,
            "today": [fmt_rdv(r) for r in today_rdvs],
            "per_month": [{"month": m, "total": t} for m, t in per_month],
        },
        "decisions": [{"decision": d, "total": t} for d, t in decisions],
    }

    # Admin-only extras
    if current_user.role == "admin":
        recent = db.query(Dossier).options(joinedload(Dossier.adherent)).order_by(Dossier.created_at.desc()).limit(5).all()
        dossiers_by_statut = db.query(
            Dossier.statut, func.count(Dossier.id)
        ).group_by(Dossier.statut).all()

        result.update({
            "total_adherents": db.query(func.count(Adherent.id)).scalar(),
            "total_doctors":   db.query(func.count(Doctor.id)).filter(Doctor.is_active == True).scalar(),
            "total_dossiers":  db.query(func.count(Dossier.id)).scalar(),
            "dossiers_par_statut": [{"statut": s, "total": t} for s, t in dossiers_by_statut],
            "recent_dossiers": [
                {
                    "id": d.id,
                    "numero_dossier": d.numero_dossier,
                    "type_soin": d.type_soin,
                    "montant_reclame": float(d.montant_reclame),
                    "statut": d.statut,
                    "adherent": {
                        "nom": d.adherent.nom,
                        "prenom": d.adherent.prenom,
                    } if d.adherent else None,
                }
                for d in recent
            ],
        })

    return result
