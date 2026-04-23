"""
Pydantic Schemas — Request & Response validation
"""
from datetime import date, time, datetime
from typing import Optional, List
from decimal import Decimal
from pydantic import BaseModel, EmailStr, field_validator


# ══════════════════════════════════════════════════════════════════
# AUTH
# ══════════════════════════════════════════════════════════════════

class LoginRequest(BaseModel):
    email: str
    password: str

class DoctorBrief(BaseModel):
    id: int
    specialite: str
    model_config = {"from_attributes": True}

class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str
    doctor: Optional[DoctorBrief] = None
    model_config = {"from_attributes": True}

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# ══════════════════════════════════════════════════════════════════
# ADHERENTS
# ══════════════════════════════════════════════════════════════════

class AdherentCreate(BaseModel):
    nom: str
    prenom: str
    cin: str
    telephone: Optional[str] = None
    email: Optional[EmailStr] = None
    date_naissance: Optional[date] = None
    adresse: Optional[str] = None
    numero_adherent: Optional[str] = None

class AdherentUpdate(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    cin: Optional[str] = None
    telephone: Optional[str] = None
    email: Optional[EmailStr] = None
    date_naissance: Optional[date] = None
    adresse: Optional[str] = None

class AdherentResponse(BaseModel):
    id: int
    nom: str
    prenom: str
    cin: str
    telephone: Optional[str]
    email: Optional[str]
    date_naissance: Optional[date]
    adresse: Optional[str]
    numero_adherent: str
    created_at: datetime
    dossiers_count: Optional[int] = 0
    model_config = {"from_attributes": True}


# ══════════════════════════════════════════════════════════════════
# DOSSIERS
# ══════════════════════════════════════════════════════════════════

class DossierCreate(BaseModel):
    adherent_id: int
    type_soin: str
    montant_reclame: Decimal
    montant_liquide: Decimal
    date_liquidation: date
    statut: Optional[str] = "contre_visite_requise"
    motif_controle: Optional[str] = None
    notes: Optional[str] = None

class DossierUpdate(BaseModel):
    type_soin: Optional[str] = None
    montant_reclame: Optional[Decimal] = None
    montant_liquide: Optional[Decimal] = None
    date_liquidation: Optional[date] = None
    statut: Optional[str] = None
    motif_controle: Optional[str] = None
    notes: Optional[str] = None

class AdherentBrief(BaseModel):
    id: int
    nom: str
    prenom: str
    cin: str
    model_config = {"from_attributes": True}

class DossierResponse(BaseModel):
    id: int
    numero_dossier: str
    adherent_id: int
    adherent: Optional[AdherentBrief] = None
    type_soin: str
    montant_reclame: Decimal
    montant_liquide: Decimal
    date_liquidation: date
    statut: str
    motif_controle: Optional[str]
    notes: Optional[str]
    created_at: datetime
    rendez_vous_count: Optional[int] = 0
    model_config = {"from_attributes": True}


# ══════════════════════════════════════════════════════════════════
# DOCTORS
# ══════════════════════════════════════════════════════════════════

class DoctorCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    specialite: str
    telephone: Optional[str] = None
    cabinet_adresse: Optional[str] = None

class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    specialite: Optional[str] = None
    telephone: Optional[str] = None
    cabinet_adresse: Optional[str] = None
    is_active: Optional[bool] = None

class UserBrief(BaseModel):
    id: int
    name: str
    email: str
    model_config = {"from_attributes": True}

class DoctorResponse(BaseModel):
    id: int
    user_id: int
    user: Optional[UserBrief] = None
    specialite: str
    telephone: Optional[str]
    cabinet_adresse: Optional[str]
    is_active: bool
    rendez_vous_count: Optional[int] = 0
    model_config = {"from_attributes": True}


# ══════════════════════════════════════════════════════════════════
# AVAILABILITIES
# ══════════════════════════════════════════════════════════════════

class AvailabilityCreate(BaseModel):
    date: date
    heure_debut: time
    heure_fin: time
    duree_consultation: Optional[int] = 30

class AvailabilityResponse(BaseModel):
    id: int
    doctor_id: int
    date: date
    heure_debut: time
    heure_fin: time
    duree_consultation: int
    is_active: bool
    model_config = {"from_attributes": True}

class TimeSlot(BaseModel):
    time: str
    available: bool


# ══════════════════════════════════════════════════════════════════
# RENDEZ-VOUS
# ══════════════════════════════════════════════════════════════════

class RendezVousCreate(BaseModel):
    dossier_id: int
    doctor_id: int
    date_rdv: date
    heure_rdv: time
    notes_rdv: Optional[str] = None

class RendezVousUpdate(BaseModel):
    statut: Optional[str] = None
    notes_rdv: Optional[str] = None
    date_rdv: Optional[date] = None
    heure_rdv: Optional[time] = None

class ResultatBrief(BaseModel):
    id: int
    decision: str
    montant_valide: Optional[Decimal]
    model_config = {"from_attributes": True}

class DoctorNameBrief(BaseModel):
    id: int
    user: Optional[UserBrief] = None
    specialite: str
    model_config = {"from_attributes": True}

class DossierBrief(BaseModel):
    id: int
    numero_dossier: str
    adherent: Optional[AdherentBrief] = None
    model_config = {"from_attributes": True}

class RendezVousResponse(BaseModel):
    id: int
    reference: str
    dossier_id: int
    doctor_id: int
    date_rdv: date
    heure_rdv: time
    statut: str
    notes_rdv: Optional[str]
    created_at: datetime
    dossier: Optional[DossierBrief] = None
    doctor: Optional[DoctorNameBrief] = None
    resultat: Optional[ResultatBrief] = None
    model_config = {"from_attributes": True}


# ══════════════════════════════════════════════════════════════════
# RESULTATS
# ══════════════════════════════════════════════════════════════════

class ResultatCreate(BaseModel):
    rendez_vous_id: int
    observations: str
    decision: str
    montant_valide: Optional[Decimal] = None
    recommandations: Optional[str] = None

class ResultatUpdate(BaseModel):
    observations: Optional[str] = None
    decision: Optional[str] = None
    montant_valide: Optional[Decimal] = None
    recommandations: Optional[str] = None

class RendezVousBrief(BaseModel):
    id: int
    reference: str
    dossier: Optional[DossierBrief] = None
    model_config = {"from_attributes": True}

class ResultatResponse(BaseModel):
    id: int
    rendez_vous_id: int
    doctor_id: int
    observations: str
    decision: str
    montant_valide: Optional[Decimal]
    recommandations: Optional[str]
    date_resultat: datetime
    rendez_vous: Optional[RendezVousBrief] = None
    doctor: Optional[DoctorNameBrief] = None
    model_config = {"from_attributes": True}


# ══════════════════════════════════════════════════════════════════
# PAGINATION
# ══════════════════════════════════════════════════════════════════

class PaginatedResponse(BaseModel):
    data: list
    total: int
    page: int
    per_page: int
    last_page: int
    from_: Optional[int] = None
    to: Optional[int] = None
