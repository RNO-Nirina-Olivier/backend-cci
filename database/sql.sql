-- Table Utilisateur
CREATE TABLE Utilisateur (
    id_user VARCHAR(50) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(200) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    telephone VARCHAR(20),
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO public.utilisateur(
    id_user, username, mot_de_passe, email, telephone)
VALUES (
    'Resp01', 
    'NIRINA OLIVIER', 
    '123456', 
    'nirinaolivier@gmail.com', 
    '0342470337'
);

-- Table Apprenti
CREATE TABLE Apprenti (
    id_apprenti VARCHAR(50) PRIMARY KEY,
    nom VARCHAR(50) NOT NULL,
    prenom VARCHAR(50) NOT NULL,
    date_naissance DATE NOT NULL,
    sexe CHAR(1) CHECK (sexe IN ('M', 'F')),
    adresse TEXT,
    telephone VARCHAR(20),
    email VARCHAR(100) UNIQUE NOT NULL,
    statut VARCHAR(20) DEFAULT 'actif',
    niveau_etude VARCHAR(50),
    situation_professionnelle VARCHAR(100),
    date_inscription DATE DEFAULT CURRENT_DATE
);

-- Table Formation
CREATE TABLE Formation (
    id_formation VARCHAR(50) PRIMARY KEY,
    metier VARCHAR(50) NOT NULL,
    type_formation VARCHAR(50) NOT NULL CHECK (type_formation IN ('thematique', 'modulaire', 'professionnel_dual')),
    description TEXT,
    date_debut DATE NOT NULL,
    date_fin DATE NOT NULL,
    lieu_theorique VARCHAR(100)
);

-- Table Matiere
CREATE TABLE Matiere (
    id_matiere VARCHAR(50) PRIMARY KEY,
    nom_matiere VARCHAR(100) NOT NULL,
    coefficient INT DEFAULT 1,
    description TEXT,
    id_formation VARCHAR(50) REFERENCES Formation(id_formation)

);

-- Table Inscription (pour test/concours)
CREATE TABLE Inscription (
    id_inscription VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_formation VARCHAR(50) REFERENCES Formation(id_formation),
    date_inscription DATE DEFAULT CURRENT_DATE,
    statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'admis', 'refuse', 'liste_attente')),
    UNIQUE(id_apprenti, id_formation)
);

-- Table Reinscription (admission finale)
CREATE TABLE Reinscription (
    id_reinscription VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti) ON DELETE CASCADE,
    id_formation VARCHAR(50) REFERENCES Formation(id_formation) ON DELETE CASCADE,
    id_inscription_originale VARCHAR(50) REFERENCES Inscription(id_inscription),
    date_reinscription DATE DEFAULT CURRENT_DATE,
    statut VARCHAR(20) DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'validee', 'refusee', 'annulee')),
    date_validation DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(id_apprenti, id_formation)
);

-- Table Presence
CREATE TABLE Presence (
    id_presence VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    date_cours DATE NOT NULL,
    heure_debut TIME NOT NULL,
    heure_fin TIME NOT NULL,
    matiere VARCHAR(100) NOT NULL,
    statut VARCHAR(20) DEFAULT 'absent',
    remarque TEXT,
    UNIQUE(id_apprenti, date_cours, matiere)
);

-- Table Suivi_pratique
CREATE TABLE Suivi_pratique (
    id_suivi VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_formation VARCHAR(50) REFERENCES Formation(id_formation),
    entreprise VARCHAR(100),
    adresse_entreprise VARCHAR(150),
    encadrant VARCHAR(100),
    date_debut DATE,
    date_fin DATE,
    evaluation TEXT
);

-- Table Note theorie
CREATE TABLE Note (
    id_note VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_matiere VARCHAR(50) REFERENCES Matiere(id_matiere),
    note_theorique NUMERIC(5,2) CHECK (note_theorique >= 0 AND note_theorique <= 20),
    moyenne NUMERIC(5,2),
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(id_apprenti, id_matiere)
);

-- Table pour les notes pratiques
CREATE TABLE NotePratique (
    id_note_pratique VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_formation VARCHAR(50) REFERENCES Formation(id_formation),
    note_pratique NUMERIC(5,2) CHECK (note_pratique >= 0 AND note_pratique <= 20),
    type_note VARCHAR(20) DEFAULT 'Stage',
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(id_apprenti, id_formation)
);

-- Table Certificat
CREATE TABLE Certificat (
    id_certificat VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_formation VARCHAR(50) REFERENCES Formation(id_formation),
    id_note VARCHAR(50) REFERENCES Note(id_note),
    id_note_pratique VARCHAR(50) REFERENCES NotePratique(id_note_pratique),
    date_delivrance DATE DEFAULT CURRENT_DATE,
    numero_certificat VARCHAR(50) UNIQUE NOT NULL,
    fichier_pdf VARCHAR(200)
);
-- Trigger pour mettre à jour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_reinscription_updated_at 
    BEFORE UPDATE ON Reinscription 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Fonction pour générer données rapport PDF
CREATE TABLE IF NOT EXISTS Rapports (
    id_rapport VARCHAR(50) PRIMARY KEY,
    id_apprenti VARCHAR(50) REFERENCES Apprenti(id_apprenti),
    id_formation VARCHAR(50) REFERENCES Formation(id_formation),
    type_rapport VARCHAR(20) DEFAULT 'formation_complet',
    numero_rapport VARCHAR(100) UNIQUE NOT NULL,
    donnees_rapport JSONB NOT NULL,
    fichier_pdf BYTEA,
    chemin_fichier VARCHAR(255),
    statut VARCHAR(20) DEFAULT 'generé' CHECK (statut IN ('generé', 'en_cours', 'erreur', 'supprimé')),
    date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_mise_a_jour TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cree_par VARCHAR(50) REFERENCES Utilisateur(id_user)
);

-- Trigger pour mettre à jour date_mise_a_jour
CREATE OR REPLACE FUNCTION update_rapports_date_mise_a_jour()
RETURNS TRIGGER AS $$
BEGIN
    NEW.date_mise_a_jour = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_rapports_date_mise_a_jour 
    BEFORE UPDATE ON Rapports 
    FOR EACH ROW 
    EXECUTE FUNCTION update_rapports_date_mise_a_jour();

-- Fonction pour générer rapport COMPLET avec TOUTES les informations
CREATE OR REPLACE FUNCTION generer_rapport_apprenti_complet(p_id_apprenti VARCHAR, p_id_formation VARCHAR)
RETURNS TABLE (
    -- Informations APPRENTI (12 colonnes)
    id_apprenti VARCHAR(50),
    nom_apprenti VARCHAR(50),
    prenom_apprenti VARCHAR(50),
    date_naissance_apprenti DATE,
    sexe_apprenti CHAR(1),
    adresse_apprenti TEXT,
    email_apprenti VARCHAR(100),
    telephone_apprenti VARCHAR(20),
    statut_apprenti VARCHAR(20),
    niveau_etude_apprenti VARCHAR(50),
    situation_professionnelle_apprenti VARCHAR(100),
    date_inscription_apprenti DATE,
    
    -- INSCRIPTION (3 colonnes)
    id_inscription VARCHAR(50),
    date_inscription_test DATE,
    statut_inscription VARCHAR(20),
    
    -- REINSCRIPTION (4 colonnes)
    id_reinscription VARCHAR(50),
    date_reinscription DATE,
    statut_reinscription VARCHAR(20),
    date_validation_reinscription DATE,
    
    -- FORMATION (8 colonnes)
    id_formation VARCHAR(50),
    metier_formation VARCHAR(50),
    type_formation VARCHAR(50),
    description_formation TEXT,
    date_debut_formation DATE,
    date_fin_formation DATE,
    lieu_theorique_formation VARCHAR(100),
    duree_formation INTEGER,
    
    -- MATIERES (4 colonnes)
    matieres JSONB,
    total_matieres INTEGER,
    matieres_notees INTEGER,
    total_coefficient INTEGER,
    
    -- NOTES THÉORIQUES (4 colonnes)
    notes_theoriques JSONB,
    moyenne_theorique_ponderee NUMERIC(5,2),
    note_minimale_theorique NUMERIC(5,2),
    note_maximale_theorique NUMERIC(5,2),
    
    -- NOTES PRATIQUES (5 colonnes)
    id_note_pratique VARCHAR(50),
    note_pratique NUMERIC(5,2),
    type_note_pratique VARCHAR(20),
    date_note_pratique TIMESTAMP,
    statut_note_pratique VARCHAR(20),
    
    -- SUIVI PRATIQUE (11 colonnes)
    id_suivi_pratique VARCHAR(50),
    entreprise_stage VARCHAR(100),
    adresse_entreprise_stage VARCHAR(150),
    encadrant_stage VARCHAR(100),
    tuteur_stage VARCHAR(100),
    date_debut_stage DATE,
    date_fin_stage DATE,
    evaluation_stage TEXT,
    lieu_pratique VARCHAR(150),
    duree_stage INTEGER,
    statut_stage VARCHAR(20),
    
    -- PRÉSENCE (7 colonnes)
    total_seances INTEGER,
    seances_presentes INTEGER,
    seances_absentes INTEGER,
    seances_retard INTEGER,
    taux_presence NUMERIC(5,2),
    date_debut_cours DATE,
    date_fin_cours DATE,
    
    -- CERTIFICAT (5 colonnes)
    id_certificat VARCHAR(50),
    numero_certificat VARCHAR(50),
    date_delivrance_certificat DATE,
    fichier_pdf_certificat VARCHAR(200),
    statut_certificat VARCHAR(20),
    
    -- RÉSULTATS GÉNÉRAUX (5 colonnes)
    moyenne_theorique_seule NUMERIC(5,2),
    moyenne_pratique_seule NUMERIC(5,2),
    moyenne_generale NUMERIC(5,2),
    mention_generale VARCHAR(20),
    decision_finale VARCHAR(20),
    
    -- STATISTIQUES (5 colonnes)
    pourcentage_completion NUMERIC(5,1),
    taux_reussite_theorique NUMERIC(5,1),
    taux_reussite_pratique NUMERIC(5,1),
    classement_apprenti INTEGER,
    total_apprentis_formation BIGINT,
    
    -- MÉTADONNÉES (4 colonnes)
    date_creation_rapport TIMESTAMP WITHOUT TIME ZONE,
    numero_rapport VARCHAR(100),
    statut_rapport VARCHAR(20),
    type_calcul_moyenne VARCHAR(100)
) 
AS $$
DECLARE
    v_formation_type VARCHAR(50);
    v_matieres JSONB;
    v_notes_theoriques JSONB;
    v_total_matieres INTEGER := 0;
    v_matieres_notees INTEGER := 0;
    v_total_coefficient INTEGER := 0;
    v_moyenne_theorique NUMERIC(5,2) := 0;
    v_note_minimale NUMERIC(5,2) := 0;
    v_note_maximale NUMERIC(5,2) := 0;
    v_moyenne_pratique NUMERIC(5,2) := 0;
    v_moyenne_generale NUMERIC(5,2) := 0;
    v_taux_reussite_pratique NUMERIC(5,1);
    v_total_apprentis BIGINT := 0;
    v_classement INTEGER := 0;
    v_mention_generale VARCHAR(20);
    v_decision_finale VARCHAR(20);
    v_statut_certificat VARCHAR(20);
    
    -- Pour éviter les erreurs
    v_note_pratique_id VARCHAR(50) := 'Non applicable';
    v_note_pratique_val NUMERIC(5,2) := 0;
    v_note_pratique_type VARCHAR(20) := 'Non applicable';
    v_note_pratique_date TIMESTAMP := NULL;
    v_note_pratique_statut VARCHAR(20) := 'Non applicable';
    
    v_suivi_id VARCHAR(50) := 'Non applicable';
    v_suivi_entreprise VARCHAR(100) := 'Non applicable';
    v_suivi_adresse VARCHAR(150) := 'Non applicable';
    v_suivi_encadrant VARCHAR(100) := 'Non applicable';
    v_suivi_date_debut DATE := NULL;
    v_suivi_date_fin DATE := NULL;
    v_suivi_evaluation TEXT := 'Non applicable';
    v_suivi_duree INTEGER := 0;
    v_suivi_statut VARCHAR(20) := 'Non applicable';
    
    -- Variables de présence
    v_total_seances INTEGER := 0;
    v_seances_presentes INTEGER := 0;
    v_seances_absentes INTEGER := 0;
    v_seances_retard INTEGER := 0;
    v_taux_presence NUMERIC(5,2) := 0;
    v_date_debut_cours DATE;
    v_date_fin_cours DATE;
    
    -- Date de création fixe
    v_date_creation TIMESTAMP WITHOUT TIME ZONE;
BEGIN
    -- Initialiser la date SANS time zone
    v_date_creation := timezone('UTC', now())::timestamp without time zone;

    -- 1. Récupérer le type de formation
    SELECT f.type_formation INTO v_formation_type 
    FROM Formation f WHERE f.id_formation = p_id_formation;

    -- 2. Matières de base
    SELECT 
        COALESCE(jsonb_agg(jsonb_build_object(
            'id_matiere', m.id_matiere,
            'nom_matiere', m.nom_matiere,
            'coefficient', m.coefficient
        )), '[]'::jsonb),
        COUNT(*),
        0,  -- matieres_notees initial
        COALESCE(SUM(coefficient), 0)
    INTO v_matieres, v_total_matieres, v_matieres_notees, v_total_coefficient
    FROM Matiere m
    WHERE m.id_formation = p_id_formation;

    -- 3. Notes théoriques
    IF EXISTS (SELECT 1 FROM Note n2 JOIN Matiere m2 ON n2.id_matiere = m2.id_matiere 
               WHERE n2.id_apprenti = p_id_apprenti AND m2.id_formation = p_id_formation) THEN
        SELECT 
            COALESCE(jsonb_agg(jsonb_build_object(
                'id_matiere', m3.id_matiere,
                'nom_matiere', m3.nom_matiere,
                'note_theorique', n3.note_theorique
            )), '[]'::jsonb),
            COUNT(*),
            COALESCE(AVG(n3.note_theorique), 0)::NUMERIC(5,2),
            COALESCE(MIN(n3.note_theorique), 0)::NUMERIC(5,2),
            COALESCE(MAX(n3.note_theorique), 0)::NUMERIC(5,2)
        INTO v_notes_theoriques, v_matieres_notees, v_moyenne_theorique, v_note_minimale, v_note_maximale
        FROM Note n3
        JOIN Matiere m3 ON n3.id_matiere = m3.id_matiere
        WHERE n3.id_apprenti = p_id_apprenti 
            AND m3.id_formation = p_id_formation;
    ELSE
        v_notes_theoriques := '[]'::jsonb;
    END IF;

    -- 4. Note pratique (seulement pour professionnel_dual)
    IF v_formation_type = 'professionnel_dual' THEN
        SELECT 
            np.id_note_pratique,
            np.note_pratique::NUMERIC(5,2),
            np.type_note::VARCHAR(20),
            np.date_creation::timestamp,
            CASE 
                WHEN np.note_pratique >= 10 THEN 'Validé'::VARCHAR(20)
                ELSE 'Non validé'::VARCHAR(20)
            END
        INTO v_note_pratique_id, v_note_pratique_val, v_note_pratique_type, 
             v_note_pratique_date, v_note_pratique_statut
        FROM NotePratique np
        WHERE np.id_apprenti = p_id_apprenti 
            AND np.id_formation = p_id_formation
        LIMIT 1;
        
        IF v_note_pratique_id IS NULL THEN
            v_note_pratique_id := 'N/A';
            v_note_pratique_val := 0;
            v_note_pratique_type := 'Stage'::VARCHAR(20);
            v_note_pratique_statut := 'Non évalué'::VARCHAR(20);
        ELSE
            v_moyenne_pratique := v_note_pratique_val;
        END IF;
    END IF;

    -- 5. Suivi pratique (seulement pour professionnel_dual)
    IF v_formation_type = 'professionnel_dual' THEN
        SELECT 
            sp.id_suivi::VARCHAR(50),
            sp.entreprise::VARCHAR(100),
            sp.adresse_entreprise::VARCHAR(150),
            sp.encadrant::VARCHAR(100),
            sp.date_debut,
            sp.date_fin,
            sp.evaluation,
            COALESCE(sp.date_fin - sp.date_debut, 0),
            CASE 
                WHEN sp.date_fin <= CURRENT_DATE THEN 'Terminé'::VARCHAR(20)
                WHEN sp.date_debut <= CURRENT_DATE THEN 'En cours'::VARCHAR(20)
                ELSE 'Planifié'::VARCHAR(20)
            END
        INTO v_suivi_id, v_suivi_entreprise, v_suivi_adresse, v_suivi_encadrant,
             v_suivi_date_debut, v_suivi_date_fin, v_suivi_evaluation,
             v_suivi_duree, v_suivi_statut
        FROM Suivi_pratique sp
        WHERE sp.id_apprenti = p_id_apprenti 
            AND sp.id_formation = p_id_formation
        LIMIT 1;
        
        IF v_suivi_id IS NULL THEN
            v_suivi_id := 'N/A'::VARCHAR(50);
            v_suivi_entreprise := 'Non défini'::VARCHAR(100);
            v_suivi_adresse := 'Non défini'::VARCHAR(150);
            v_suivi_encadrant := 'Non défini'::VARCHAR(100);
            v_suivi_evaluation := 'Non évalué';
            v_suivi_statut := 'Non planifié'::VARCHAR(20);
        END IF;
    END IF;

    -- 6. Présence
    SELECT 
        COUNT(*),
        SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END),
        SUM(CASE WHEN p.statut = 'absent' THEN 1 ELSE 0 END),
        SUM(CASE WHEN p.statut = 'retard' THEN 1 ELSE 0 END),
        CASE 
            WHEN COUNT(*) > 0 THEN 
                (SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(*))::NUMERIC(5,2)
            ELSE 0::NUMERIC(5,2)
        END,
        MIN(p.date_cours),
        MAX(p.date_cours)
    INTO v_total_seances, v_seances_presentes, v_seances_absentes, v_seances_retard,
         v_taux_presence, v_date_debut_cours, v_date_fin_cours
    FROM Presence p
    WHERE p.id_apprenti = p_id_apprenti;

    -- 7. Calculs simples
    -- Taux réussite pratique
    IF v_formation_type = 'professionnel_dual' AND v_moyenne_pratique IS NOT NULL THEN
        IF v_moyenne_pratique >= 10 THEN
            v_taux_reussite_pratique := 100.0::NUMERIC(5,1);
        ELSE
            v_taux_reussite_pratique := 0.0::NUMERIC(5,1);
        END IF;
    ELSE
        v_taux_reussite_pratique := NULL::NUMERIC(5,1);
    END IF;

    -- Moyenne générale
    IF v_formation_type = 'professionnel_dual' THEN
        v_moyenne_generale := ((COALESCE(v_moyenne_theorique, 0) + COALESCE(v_moyenne_pratique, 0)) / 2)::NUMERIC(5,2);
    ELSE
        v_moyenne_generale := COALESCE(v_moyenne_theorique, 0)::NUMERIC(5,2);
    END IF;

    -- Mention
    v_mention_generale := CASE 
        WHEN v_moyenne_generale >= 16 THEN 'Très Bien'::VARCHAR(20)
        WHEN v_moyenne_generale >= 14 THEN 'Bien'::VARCHAR(20)
        WHEN v_moyenne_generale >= 12 THEN 'Assez Bien'::VARCHAR(20)
        WHEN v_moyenne_generale >= 10 THEN 'Passable'::VARCHAR(20)
        ELSE 'Ajourné'::VARCHAR(20)
    END;

    -- Décision
    IF EXISTS (SELECT 1 FROM Certificat cert WHERE cert.id_apprenti = p_id_apprenti AND cert.id_formation = p_id_formation) THEN
        v_decision_finale := 'Certifié'::VARCHAR(20);
    ELSIF EXISTS (SELECT 1 FROM Reinscription reins WHERE reins.id_apprenti = p_id_apprenti AND reins.id_formation = p_id_formation AND reins.statut = 'validee') THEN
        v_decision_finale := CASE 
            WHEN v_moyenne_generale >= 10 THEN 'Admis'::VARCHAR(20)
            ELSE 'Redouble'::VARCHAR(20)
        END;
    ELSE
        v_decision_finale := 'En cours'::VARCHAR(20);
    END IF;

    -- Statut certificat
    v_statut_certificat := CASE 
        WHEN EXISTS (SELECT 1 FROM Certificat cert2 WHERE cert2.id_apprenti = p_id_apprenti AND cert2.id_formation = p_id_formation) THEN 'Délivré'::VARCHAR(20)
        WHEN EXISTS (SELECT 1 FROM Reinscription reins2 WHERE reins2.id_apprenti = p_id_apprenti AND reins2.id_formation = p_id_formation AND reins2.statut = 'validee') THEN 'En attente'::VARCHAR(20)
        ELSE 'Non éligible'::VARCHAR(20)
    END;

    -- Classement et total apprentis
    SELECT COUNT(*)::BIGINT INTO v_total_apprentis
    FROM Reinscription reins3 
    WHERE reins3.id_formation = p_id_formation AND reins3.statut = 'validee';

    -- 8. RETURN QUERY avec toutes les colonnes dans l'ordre EXACT et conversions explicites
    RETURN QUERY 
    SELECT 
        -- APPRENTI (12)
        a.id_apprenti::VARCHAR(50),
        a.nom::VARCHAR(50),
        a.prenom::VARCHAR(50),
        a.date_naissance,
        a.sexe::CHAR(1),
        a.adresse,
        a.email::VARCHAR(100),
        a.telephone::VARCHAR(20),
        a.statut::VARCHAR(20),
        a.niveau_etude::VARCHAR(50),
        a.situation_professionnelle::VARCHAR(100),
        a.date_inscription,
        
        -- INSCRIPTION (3)
        COALESCE(i.id_inscription, 'N/A')::VARCHAR(50),
        COALESCE(i.date_inscription, CURRENT_DATE),
        COALESCE(i.statut, 'Non inscrit')::VARCHAR(20),
        
        -- REINSCRIPTION (4)
        COALESCE(r.id_reinscription, 'N/A')::VARCHAR(50),
        COALESCE(r.date_reinscription, CURRENT_DATE),
        COALESCE(r.statut, 'Non réinscrit')::VARCHAR(20),
        r.date_validation,
        
        -- FORMATION (8)
        f.id_formation::VARCHAR(50),
        f.metier::VARCHAR(50),
        f.type_formation::VARCHAR(50),
        f.description,
        f.date_debut,
        f.date_fin,
        f.lieu_theorique::VARCHAR(100),
        CASE 
            WHEN f.date_fin IS NOT NULL AND f.date_debut IS NOT NULL 
            THEN (f.date_fin - f.date_debut)::INTEGER
            ELSE 0 
        END,
        
        -- MATIERES (4)
        COALESCE(v_matieres, '[]'::jsonb),
        COALESCE(v_total_matieres, 0)::INTEGER,
        COALESCE(v_matieres_notees, 0)::INTEGER,
        COALESCE(v_total_coefficient, 0)::INTEGER,
        
        -- NOTES THÉORIQUES (4)
        COALESCE(v_notes_theoriques, '[]'::jsonb),
        ROUND(COALESCE(v_moyenne_theorique, 0), 2)::NUMERIC(5,2),
        ROUND(COALESCE(v_note_minimale, 0), 2)::NUMERIC(5,2),
        ROUND(COALESCE(v_note_maximale, 0), 2)::NUMERIC(5,2),
        
        -- NOTES PRATIQUES (5)
        v_note_pratique_id::VARCHAR(50),
        v_note_pratique_val::NUMERIC(5,2),
        v_note_pratique_type::VARCHAR(20),
        v_note_pratique_date,
        v_note_pratique_statut::VARCHAR(20),
        
        -- SUIVI PRATIQUE (11)
        v_suivi_id::VARCHAR(50),
        v_suivi_entreprise::VARCHAR(100),
        v_suivi_adresse::VARCHAR(150),
        v_suivi_encadrant::VARCHAR(100),
        v_suivi_encadrant::VARCHAR(100),  -- tuteur_stage
        v_suivi_date_debut,
        v_suivi_date_fin,
        v_suivi_evaluation,
        COALESCE(v_suivi_adresse, f.lieu_theorique)::VARCHAR(150),
        v_suivi_duree::INTEGER,
        v_suivi_statut::VARCHAR(20),
        
        -- PRÉSENCE (7)
        v_total_seances::INTEGER,
        v_seances_presentes::INTEGER,
        v_seances_absentes::INTEGER,
        v_seances_retard::INTEGER,
        ROUND(v_taux_presence, 2)::NUMERIC(5,2),
        COALESCE(v_date_debut_cours, f.date_debut),
        COALESCE(v_date_fin_cours, f.date_fin),
        
        -- CERTIFICAT (5)
        COALESCE(c.id_certificat, 'N/A')::VARCHAR(50),
        COALESCE(c.numero_certificat, 'N/A')::VARCHAR(50),
        c.date_delivrance,
        c.fichier_pdf::VARCHAR(200),
        v_statut_certificat::VARCHAR(20),
        
        -- RÉSULTATS (5)
        ROUND(COALESCE(v_moyenne_theorique, 0), 2)::NUMERIC(5,2),
        CASE WHEN v_formation_type = 'professionnel_dual' THEN ROUND(v_moyenne_pratique, 2)::NUMERIC(5,2) ELSE NULL::NUMERIC(5,2) END,
        ROUND(v_moyenne_generale, 2)::NUMERIC(5,2),
        v_mention_generale::VARCHAR(20),
        v_decision_finale::VARCHAR(20),
        
        -- STATISTIQUES (5)
        CASE 
            WHEN v_total_matieres > 0 THEN ROUND((v_matieres_notees * 100.0 / v_total_matieres), 1)::NUMERIC(5,1)
            ELSE 0.0::NUMERIC(5,1) 
        END,
        CASE 
            WHEN v_matieres_notees > 0 AND v_moyenne_theorique >= 10 THEN 100.0::NUMERIC(5,1)
            WHEN v_matieres_notees > 0 THEN 0.0::NUMERIC(5,1)
            ELSE 0.0::NUMERIC(5,1)
        END,
        v_taux_reussite_pratique::NUMERIC(5,1),
        v_classement::INTEGER,
        v_total_apprentis::BIGINT,
        
        -- MÉTADONNÉES (4) - TRÈS IMPORTANT: conversions explicites
        v_date_creation,
        ('RPT-' || p_id_apprenti || '-' || p_id_formation || '-' || TO_CHAR(v_date_creation, 'YYYYMMDDHH24MISS'))::VARCHAR(100),
        'Complet'::VARCHAR(20),  -- Conversion explicite ici!
        CASE 
            WHEN v_formation_type = 'professionnel_dual' THEN 'Moyenne générale = (Théorique + Pratique) / 2'::VARCHAR(100)
            ELSE 'Moyenne générale = Moyenne théorique'::VARCHAR(100)
        END
        
    FROM Apprenti a
    CROSS JOIN Formation f
    LEFT JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND i.id_formation = p_id_formation
    LEFT JOIN Reinscription r ON a.id_apprenti = r.id_apprenti AND r.id_formation = p_id_formation
    LEFT JOIN Certificat c ON a.id_apprenti = c.id_apprenti AND c.id_formation = p_id_formation
    WHERE a.id_apprenti = p_id_apprenti
      AND f.id_formation = p_id_formation;
END;
$$ LANGUAGE plpgsql;
-- Index pour améliorer les performances
CREATE INDEX idx_inscription_apprenti ON Inscription(id_apprenti);
CREATE INDEX idx_inscription_formation ON Inscription(id_formation);
CREATE INDEX idx_reinscription_apprenti ON Reinscription(id_apprenti);
CREATE INDEX idx_reinscription_formation ON Reinscription(id_formation);
CREATE INDEX idx_reinscription_statut ON Reinscription(statut);
CREATE INDEX idx_note_apprenti ON Note(id_apprenti);
CREATE INDEX idx_note_matiere ON Note(id_matiere);
CREATE INDEX idx_presence_apprenti ON Presence(id_apprenti);
CREATE INDEX idx_presence_date ON Presence(date_cours);
