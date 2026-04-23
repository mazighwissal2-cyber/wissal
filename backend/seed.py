"""
Seed script — inserts demo data
Run: python seed.py
"""
import uuid, time
from datetime import date, timedelta, time as dtime

# Wait for DB to be ready
time.sleep(5)

from database import SessionLocal, create_tables
from models import User, Doctor, Adherent, Dossier, DoctorAvailability, RendezVous, ResultatMedical
from auth import hash_password

create_tables()
db = SessionLocal()


def run():
    # Skip if already seeded
    if db.query(User).first():
        print("✅ DB already seeded, skipping.")
        return

    print("🌱 Seeding database...")

    # ── Admin ──────────────────────────────────────────────────────
    admin = User(name="Administrateur Principal", email="admin@mutuelle.ma",
                 password=hash_password("password123"), role="admin")
    db.add(admin)
    db.flush()

    # ── Doctors ────────────────────────────────────────────────────
    doctors_data = [
        ("Dr. Karim Benali",  "k.benali@mutuelle.ma",  "Médecine Générale", "0661234567"),
        ("Dr. Fatima Ouahbi", "f.ouahbi@mutuelle.ma",  "Cardiologie",       "0672345678"),
        ("Dr. Youssef Alami", "y.alami@mutuelle.ma",   "Orthopédie",        "0683456789"),
    ]
    doctors = []
    for name, email, spec, tel in doctors_data:
        u = User(name=name, email=email, password=hash_password("password123"), role="doctor")
        db.add(u); db.flush()
        d = Doctor(user_id=u.id, specialite=spec, telephone=tel)
        db.add(d); db.flush()
        doctors.append(d)

    # ── Availabilities (next 14 weekdays) ─────────────────────────
    for doctor in doctors:
        day_count = 0
        check_date = date.today() + timedelta(days=1)
        while day_count < 14:
            if check_date.weekday() < 5:  # Mon–Fri
                db.add(DoctorAvailability(
                    doctor_id=doctor.id, date=check_date,
                    heure_debut=dtime(8, 30), heure_fin=dtime(12, 30), duree_consultation=30
                ))
                db.add(DoctorAvailability(
                    doctor_id=doctor.id, date=check_date,
                    heure_debut=dtime(14, 0), heure_fin=dtime(17, 0), duree_consultation=30
                ))
                day_count += 1
            check_date += timedelta(days=1)

    # ── Adherents ──────────────────────────────────────────────────
    adherents_data = [
        ("Benkirane", "Mohammed", "AB123456", "0661234567", "m.benkirane@email.com"),
        ("Cherkaoui", "Aicha",    "CD789012", "0672345678", "a.cherkaoui@email.com"),
        ("El Fassi",  "Omar",     "EF345678", "0683456789", "o.elfassi@email.com"),
        ("Tazi",      "Sara",     "GH901234", "0694567890", "s.tazi@email.com"),
        ("Hassani",   "Khalid",   "IJ567890", "0605678901", "k.hassani@email.com"),
    ]
    adherents = []
    for i, (nom, prenom, cin, tel, email) in enumerate(adherents_data):
        a = Adherent(
            nom=nom, prenom=prenom, cin=cin, telephone=tel, email=email,
            date_naissance=date(1980 + i * 3, 6, 15),
            numero_adherent=f"ADH-{str(uuid.uuid4())[:6].upper()}"
        )
        db.add(a); db.flush()
        adherents.append(a)

    # ── Dossiers ───────────────────────────────────────────────────
    soins = ["Hospitalisation", "Chirurgie", "Radiologie", "Analyses Biologiques", "Dentaire"]
    dossiers = []
    for i, adherent in enumerate(adherents):
        for j in range(2):
            montant_reclame = 3000 + (i * 500) + (j * 1000)
            d = Dossier(
                adherent_id=adherent.id,
                numero_dossier=f"DOS-{date.today().year}-{str(uuid.uuid4())[:6].upper()}",
                type_soin=soins[(i + j) % len(soins)],
                montant_reclame=montant_reclame,
                montant_liquide=montant_reclame * 0.6,
                date_liquidation=date.today() - timedelta(days=20 + i * 5),
                statut="contre_visite_requise",
                motif_controle="Montant élevé nécessitant une vérification médicale.",
            )
            db.add(d); db.flush()
            dossiers.append(d)

    # ── Planned RDV (future) ───────────────────────────────────────
    future_date = date.today() + timedelta(days=2)
    while future_date.weekday() >= 5:
        future_date += timedelta(days=1)

    for i, dossier in enumerate(dossiers[:4]):
        doctor = doctors[i % len(doctors)]
        rdv = RendezVous(
            reference=f"RDV-{date.today().strftime('%Y%m%d')}-{str(uuid.uuid4())[:5].upper()}",
            dossier_id=dossier.id,
            doctor_id=doctor.id,
            date_rdv=future_date + timedelta(days=i),
            heure_rdv=dtime(9, 0),
            statut="planifie",
        )
        db.add(rdv); db.flush()

    # ── Completed RDV with results (past) ─────────────────────────
    decisions = ["remboursement_accorde", "remboursement_partiel", "remboursement_refuse"]
    for i, dossier in enumerate(dossiers[4:8]):
        doctor = doctors[i % len(doctors)]
        past_date = date.today() - timedelta(days=5 + i * 3)
        rdv = RendezVous(
            reference=f"RDV-{past_date.strftime('%Y%m%d')}-{str(uuid.uuid4())[:5].upper()}",
            dossier_id=dossier.id,
            doctor_id=doctor.id,
            date_rdv=past_date,
            heure_rdv=dtime(10, 30),
            statut="complete",
        )
        db.add(rdv); db.flush()

        resultat = ResultatMedical(
            rendez_vous_id=rdv.id,
            doctor_id=doctor.id,
            observations="Examen clinique réalisé. Patient coopératif. Dossier conforme aux actes déclarés.",
            decision=decisions[i % len(decisions)],
            montant_valide=2500 + i * 300,
            recommandations="Suivi recommandé dans 3 mois.",
        )
        db.add(resultat)

    db.commit()
    print("✅ Seeding terminé!")
    print("   Admin   : admin@mutuelle.ma / password123")
    print("   Médecin : k.benali@mutuelle.ma / password123")


if __name__ == "__main__":
    run()
    db.close()
