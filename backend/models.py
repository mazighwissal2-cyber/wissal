"""
SQLAlchemy ORM Models
"""
from datetime import datetime, date, time
from sqlalchemy import (
    Column, Integer, String, Text, Enum, Boolean,
    Date, Time, DateTime, ForeignKey, Numeric,
    UniqueConstraint
)
from sqlalchemy.orm import relationship, declarative_base

Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id         = Column(Integer, primary_key=True, index=True)
    name       = Column(String(150), nullable=False)
    email      = Column(String(150), unique=True, nullable=False, index=True)
    password   = Column(String(255), nullable=False)
    role       = Column(Enum("admin", "doctor"), nullable=False, default="admin")
    is_active  = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    doctor = relationship("Doctor", back_populates="user", uselist=False)


class Doctor(Base):
    __tablename__ = "doctors"

    id              = Column(Integer, primary_key=True, index=True)
    user_id         = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    specialite      = Column(String(100), nullable=False)
    telephone       = Column(String(20), nullable=True)
    cabinet_adresse = Column(String(255), nullable=True)
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime, default=datetime.utcnow)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user           = relationship("User", back_populates="doctor")
    availabilities = relationship("DoctorAvailability", back_populates="doctor", cascade="all, delete")
    rendez_vous    = relationship("RendezVous", back_populates="doctor")
    resultats      = relationship("ResultatMedical", back_populates="doctor")


class Adherent(Base):
    __tablename__ = "adherents"

    id               = Column(Integer, primary_key=True, index=True)
    nom              = Column(String(100), nullable=False)
    prenom           = Column(String(100), nullable=False)
    cin              = Column(String(20), unique=True, nullable=False)
    telephone        = Column(String(20), nullable=True)
    email            = Column(String(150), nullable=True)
    date_naissance   = Column(Date, nullable=True)
    adresse          = Column(String(255), nullable=True)
    numero_adherent  = Column(String(50), unique=True, nullable=False)
    created_at       = Column(DateTime, default=datetime.utcnow)
    updated_at       = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    dossiers = relationship("Dossier", back_populates="adherent")


class Dossier(Base):
    __tablename__ = "dossiers"

    id               = Column(Integer, primary_key=True, index=True)
    numero_dossier   = Column(String(50), unique=True, nullable=False)
    adherent_id      = Column(Integer, ForeignKey("adherents.id", ondelete="CASCADE"), nullable=False)
    type_soin        = Column(String(150), nullable=False)
    montant_reclame  = Column(Numeric(10, 2), nullable=False)
    montant_liquide  = Column(Numeric(10, 2), default=0)
    date_liquidation = Column(Date, nullable=False)
    statut           = Column(
        Enum("en_attente", "selectionne", "contre_visite_requise", "clos"),
        default="en_attente"
    )
    motif_controle   = Column(Text, nullable=True)
    notes            = Column(Text, nullable=True)
    created_at       = Column(DateTime, default=datetime.utcnow)
    updated_at       = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    adherent    = relationship("Adherent", back_populates="dossiers")
    rendez_vous = relationship("RendezVous", back_populates="dossier")


class DoctorAvailability(Base):
    __tablename__ = "doctor_availabilities"
    __table_args__ = (
        UniqueConstraint("doctor_id", "date", "heure_debut", name="uq_avail"),
    )

    id                  = Column(Integer, primary_key=True, index=True)
    doctor_id           = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False)
    date                = Column(Date, nullable=False)
    heure_debut         = Column(Time, nullable=False)
    heure_fin           = Column(Time, nullable=False)
    duree_consultation  = Column(Integer, default=30)  # minutes
    is_active           = Column(Boolean, default=True)
    created_at          = Column(DateTime, default=datetime.utcnow)

    doctor = relationship("Doctor", back_populates="availabilities")


class RendezVous(Base):
    __tablename__ = "rendez_vous"
    __table_args__ = (
        # Anti double-booking
        UniqueConstraint("doctor_id", "date_rdv", "heure_rdv", name="uq_no_double_booking"),
    )

    id         = Column(Integer, primary_key=True, index=True)
    reference  = Column(String(30), unique=True, nullable=False)
    dossier_id = Column(Integer, ForeignKey("dossiers.id", ondelete="CASCADE"), nullable=False)
    doctor_id  = Column(Integer, ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False)
    date_rdv   = Column(Date, nullable=False)
    heure_rdv  = Column(Time, nullable=False)
    statut     = Column(
        Enum("planifie", "complete", "annule", "absent"),
        default="planifie"
    )
    notes_rdv  = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    dossier  = relationship("Dossier", back_populates="rendez_vous")
    doctor   = relationship("Doctor", back_populates="rendez_vous")
    resultat = relationship("ResultatMedical", back_populates="rendez_vous", uselist=False)


class ResultatMedical(Base):
    __tablename__ = "resultats_medicaux"

    id              = Column(Integer, primary_key=True, index=True)
    rendez_vous_id  = Column(Integer, ForeignKey("rendez_vous.id", ondelete="CASCADE"), unique=True, nullable=False)
    doctor_id       = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    observations    = Column(Text, nullable=False)
    decision        = Column(
        Enum(
            "remboursement_accorde",
            "remboursement_partiel",
            "remboursement_refuse",
            "expertise_complementaire"
        ),
        nullable=False
    )
    montant_valide  = Column(Numeric(10, 2), nullable=True)
    recommandations = Column(Text, nullable=True)
    date_resultat   = Column(DateTime, default=datetime.utcnow)
    created_at      = Column(DateTime, default=datetime.utcnow)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    rendez_vous = relationship("RendezVous", back_populates="resultat")
    doctor      = relationship("Doctor", back_populates="resultats")
