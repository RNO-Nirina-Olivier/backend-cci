const pool = require("../config/database");

class SuiviPratique {
  // Récupérer tous les suivis avec détails complets
  static async findAll() {
    try {
      console.log("🔍 DEBUG - Début de findAll()");

      const query = `
        SELECT 
          s.*,
          a.id_apprenti,
          a.nom as apprenti_nom,
          a.prenom as apprenti_prenom,
          a.email as apprenti_email,
          a.telephone as apprenti_telephone,
          -- Utiliser les IDs d'inscription et réinscription comme numéros
          i.id_inscription,
          r.id_reinscription,
          f.id_formation,
          f.metier as formation_metier,
          f.description as formation_description,
          f.type_formation as formation_type,
          -- Informations de l'inscription
          i.date_inscription,
          i.statut as statut_inscription,
          -- Informations de la réinscription
          r.date_reinscription,
          r.statut as statut_reinscription
        FROM suivi_pratique s
        JOIN apprenti a ON s.id_apprenti = a.id_apprenti
        JOIN formation f ON s.id_formation = f.id_formation
        LEFT JOIN inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
        LEFT JOIN reinscription r ON a.id_apprenti = r.id_apprenti AND f.id_formation = r.id_formation
        ORDER BY s.date_debut DESC
      `;

      console.log("🔍 DEBUG - Exécution requête findAll");
      const result = await pool.query(query);
      console.log("🔍 DEBUG - Résultat:", result.rows.length, "suivis trouvés");

      return result.rows;
    } catch (error) {
      console.error("❌ ERREUR dans findAll():", error.message);
      throw error;
    }
  }

  // Récupérer les données pour le formulaire
  static async getDonneesFormulaire() {
    try {
      console.log("🔍 DEBUG - Début de getDonneesFormulaire()");

      // Récupérer les apprentis avec leurs inscriptions aux formations professionnel_dual
      const apprentisQuery = `
        SELECT DISTINCT
          a.id_apprenti, 
          a.nom, 
          a.prenom, 
          a.email,
          a.telephone,
          -- Utiliser les IDs comme numéros d'inscription et réinscription
          i.id_inscription,
          r.id_reinscription,
          -- Informations d'inscription
          i.statut as statut_inscription,
          i.date_inscription,
          -- Informations de réinscription
          r.statut as statut_reinscription,
          r.date_reinscription,
          -- Formation associée
          f.id_formation,
          f.metier as formation_metier,
          f.type_formation
        FROM apprenti a
        JOIN inscription i ON a.id_apprenti = i.id_apprenti
        JOIN formation f ON i.id_formation = f.id_formation
        LEFT JOIN reinscription r ON a.id_apprenti = r.id_apprenti AND f.id_formation = r.id_formation
        WHERE f.type_formation = 'professionnel_dual'
          AND i.statut = 'admis'  -- Seulement les apprentis admis
        ORDER BY a.nom, a.prenom
      `;

      console.log("🔍 DEBUG - Exécution requête apprentis");
      const apprentisResult = await pool.query(apprentisQuery);
      console.log(
        "🔍 DEBUG - Apprentis PROFESSIONNEL_DUAL trouvés:",
        apprentisResult.rows.length
      );

      // Récupérer UNIQUEMENT les formations de type "professionnel_dual"
      const formationsQuery = `
        SELECT 
          f.id_formation,
          f.metier,
          f.description,
          f.type_formation,
          f.date_debut,
          f.date_fin,
          f.lieu_theorique,
          -- Compter le nombre d'apprentis inscrits et admis
          (SELECT COUNT(*) 
           FROM inscription i 
           WHERE i.id_formation = f.id_formation 
           AND i.statut = 'admis') as nombre_apprentis_admis
        FROM formation f
        WHERE f.type_formation = 'professionnel_dual'
          AND f.date_fin >= CURRENT_DATE  -- Formations encore actives
        ORDER BY f.metier
      `;

      console.log("🔍 DEBUG - Exécution requête formations");
      const formationsResult = await pool.query(formationsQuery);
      console.log(
        "🔍 DEBUG - Formations PROFESSIONNEL_DUAL trouvées:",
        formationsResult.rows.length
      );

      return {
        apprentis: apprentisResult.rows,
        formations: formationsResult.rows,
      };
    } catch (error) {
      console.error("❌ ERREUR dans getDonneesFormulaire():", error.message);
      throw error;
    }
  }

  // Créer un nouveau suivi avec validation complète
  static async create(suivi) {
    try {
      console.log("🔍 DEBUG - Début de create()");

      const {
        id_suivi,
        id_apprenti,
        id_formation,
        entreprise,
        adresse_entreprise,
        encadrant,
        date_debut,
        date_fin,
        evaluation,
      } = suivi;

      // 1. Vérifications de base
      if (!id_apprenti || !id_formation || !entreprise || !date_debut || !date_fin) {
        throw new Error("Données manquantes requises");
      }

      // 2. Vérifier que l'apprenti existe
      const checkApprentiQuery = `SELECT * FROM apprenti WHERE id_apprenti = $1`;
      const apprentiCheck = await pool.query(checkApprentiQuery, [id_apprenti]);
      if (apprentiCheck.rows.length === 0) {
        throw new Error("Apprenti non trouvé");
      }

      // 3. Vérifier que la formation existe et est de type "professionnel_dual"
      const checkFormationQuery = `SELECT * FROM formation WHERE id_formation = $1`;
      const formationCheck = await pool.query(checkFormationQuery, [id_formation]);
      if (formationCheck.rows.length === 0) {
        throw new Error("Formation non trouvée");
      }
      if (formationCheck.rows[0].type_formation !== "professionnel_dual") {
        throw new Error("Le suivi pratique est uniquement disponible pour les formations de type 'professionnel dual'");
      }

      // 4. Vérifier que l'apprenti est bien inscrit et admis à cette formation
      const checkInscriptionQuery = `
        SELECT * FROM inscription 
        WHERE id_apprenti = $1 AND id_formation = $2 AND statut = 'admis'
      `;
      const inscriptionCheck = await pool.query(checkInscriptionQuery, [id_apprenti, id_formation]);
      if (inscriptionCheck.rows.length === 0) {
        throw new Error("L'apprenti n'est pas inscrit à cette formation ou n'est pas admis");
      }

      // 5. Vérifier qu'il n'y a pas déjà un suivi en cours pour cet apprenti
      const checkSuiviEnCoursQuery = `
        SELECT * FROM suivi_pratique 
        WHERE id_apprenti = $1 AND date_fin >= CURRENT_DATE
      `;
      const suiviEnCoursCheck = await pool.query(checkSuiviEnCoursQuery, [id_apprenti]);
      if (suiviEnCoursCheck.rows.length > 0) {
        const suiviEnCours = suiviEnCoursCheck.rows[0];
        throw new Error(`L'apprenti a déjà un suivi en cours jusqu'au ${new Date(suiviEnCours.date_fin).toLocaleDateString('fr-FR')}`);
      }

      // 6. Vérifier les dates
      if (new Date(date_debut) >= new Date(date_fin)) {
        throw new Error("La date de début doit être antérieure à la date de fin");
      }

      const query = `
        INSERT INTO suivi_pratique 
          (id_suivi, id_apprenti, id_formation, entreprise, adresse_entreprise, encadrant, date_debut, date_fin, evaluation) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
        RETURNING *
      `;
      const values = [
        id_suivi,
        id_apprenti,
        id_formation,
        entreprise,
        adresse_entreprise,
        encadrant,
        date_debut,
        date_fin,
        evaluation,
      ];

      console.log("🔍 DEBUG - Exécution INSERT");
      const result = await pool.query(query, values);
      console.log("🔍 DEBUG - Suivi créé avec succès");

      return result.rows[0];
    } catch (error) {
      console.error("❌ ERREUR dans create():", error.message);
      throw error;
    }
  }

  // Récupérer un suivi par ID
  static async findById(id) {
    try {
      const query = `
        SELECT 
          s.*,
          a.nom as apprenti_nom,
          a.prenom as apprenti_prenom,
          a.email as apprenti_email,
          a.telephone as apprenti_telephone,
          -- Utiliser les IDs comme numéros
          i.id_inscription,
          r.id_reinscription,
          f.metier as formation_metier,
          f.description as formation_description,
          f.type_formation as formation_type,
          f.date_debut as formation_date_debut,
          f.date_fin as formation_date_fin,
          f.lieu_theorique as formation_lieu,
          i.statut as statut_inscription,
          r.statut as statut_reinscription
        FROM suivi_pratique s
        JOIN apprenti a ON s.id_apprenti = a.id_apprenti
        JOIN formation f ON s.id_formation = f.id_formation
        LEFT JOIN inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
        LEFT JOIN reinscription r ON a.id_apprenti = r.id_apprenti AND f.id_formation = r.id_formation
        WHERE s.id_suivi = $1
      `;
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      console.error("Erreur findById:", error);
      throw error;
    }
  }

  // Mettre à jour un suivi
  static async update(id, updates) {
    try {
      const fields = Object.keys(updates);
      const values = Object.values(updates);

      if (fields.length === 0) {
        throw new Error("Aucun champ à mettre à jour");
      }

      // Ne pas permettre la modification de l'ID, de l'apprenti ou de la formation
      const forbiddenFields = ['id_suivi', 'id_apprenti', 'id_formation'];
      forbiddenFields.forEach(field => {
        if (fields.includes(field)) {
          throw new Error(`Impossible de modifier le champ ${field}`);
        }
      });

      const setClause = fields
        .map((field, index) => `${field} = $${index + 1}`)
        .join(", ");

      const query = `
        UPDATE suivi_pratique 
        SET ${setClause} 
        WHERE id_suivi = $${fields.length + 1} 
        RETURNING *
      `;
      const result = await pool.query(query, [...values, id]);
      return result.rows[0];
    } catch (error) {
      console.error("Erreur update:", error);
      throw error;
    }
  }

  // Supprimer un suivi
  static async delete(id) {
    try {
      const query = `DELETE FROM suivi_pratique WHERE id_suivi = $1 RETURNING id_suivi`;
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      console.error("Erreur delete:", error);
      throw error;
    }
  }

  // Récupérer les suivis d'un apprenti
  static async findByApprenti(id_apprenti) {
    try {
      const query = `
        SELECT 
          s.*,
          f.metier as formation_metier,
          f.description as formation_description,
          f.type_formation as formation_type,
          i.statut as statut_inscription,
          i.id_inscription
        FROM suivi_pratique s
        JOIN formation f ON s.id_formation = f.id_formation
        LEFT JOIN inscription i ON s.id_apprenti = i.id_apprenti AND s.id_formation = i.id_formation
        WHERE s.id_apprenti = $1
        ORDER BY s.date_debut DESC
      `;
      const result = await pool.query(query, [id_apprenti]);
      return result.rows;
    } catch (error) {
      console.error("Erreur findByApprenti:", error);
      throw error;
    }
  }

  // Récupérer les suivis d'une formation
  static async findByFormation(id_formation) {
    try {
      const query = `
        SELECT 
          s.*,
          a.nom as apprenti_nom,
          a.prenom as apprenti_prenom,
          a.email as apprenti_email,
          i.id_inscription,
          r.id_reinscription,
          i.statut as statut_inscription,
          r.statut as statut_reinscription
        FROM suivi_pratique s
        JOIN apprenti a ON s.id_apprenti = a.id_apprenti
        LEFT JOIN inscription i ON a.id_apprenti = i.id_apprenti AND s.id_formation = i.id_formation
        LEFT JOIN reinscription r ON a.id_apprenti = r.id_apprenti AND s.id_formation = r.id_formation
        WHERE s.id_formation = $1
        ORDER BY a.nom, a.prenom
      `;
      const result = await pool.query(query, [id_formation]);
      return result.rows;
    } catch (error) {
      console.error("Erreur findByFormation:", error);
      throw error;
    }
  }

  // Vérifier si un apprenti a un suivi en cours
  static async checkSuiviEnCours(id_apprenti) {
    try {
      const query = `
        SELECT COUNT(*) as count
        FROM suivi_pratique
        WHERE id_apprenti = $1 AND date_fin >= CURRENT_DATE
      `;
      const result = await pool.query(query, [id_apprenti]);
      return parseInt(result.rows[0].count) > 0;
    } catch (error) {
      console.error("Erreur checkSuiviEnCours:", error);
      throw error;
    }
  }

  // Vérifier si une formation est éligible
  static async checkFormationEligible(id_formation) {
    try {
      const query = `
        SELECT 
          type_formation,
          metier,
          date_debut,
          date_fin
        FROM formation 
        WHERE id_formation = $1
      `;
      const result = await pool.query(query, [id_formation]);
      
      if (result.rows.length === 0) {
        return { 
          isEligible: false,
          message: "Formation non trouvée"
        };
      }

      const formation = result.rows[0];
      const isEligible = formation.type_formation === 'professionnel_dual';
      
      return {
        isEligible,
        type_formation: formation.type_formation,
        metier: formation.metier,
        date_debut: formation.date_debut,
        date_fin: formation.date_fin,
        message: isEligible ? "Formation éligible" : "Formation non éligible - type requis: professionnel_dual"
      };
    } catch (error) {
      console.error("Erreur checkFormationEligible:", error);
      throw error;
    }
  }

  // Vérifier si un apprenti est éligible pour un suivi
  static async checkApprentiEligible(id_apprenti, id_formation) {
    try {
      const query = `
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          i.statut as statut_inscription,
          r.statut as statut_reinscription,
          f.type_formation,
          i.id_inscription,
          r.id_reinscription,
          -- Vérifier s'il a déjà un suivi en cours
          EXISTS (
            SELECT 1 FROM suivi_pratique sp 
            WHERE sp.id_apprenti = a.id_apprenti 
            AND sp.date_fin >= CURRENT_DATE
          ) as has_suivi_en_cours
        FROM apprenti a
        JOIN inscription i ON a.id_apprenti = i.id_apprenti
        JOIN formation f ON i.id_formation = f.id_formation
        LEFT JOIN reinscription r ON a.id_apprenti = r.id_apprenti AND f.id_formation = r.id_formation
        WHERE a.id_apprenti = $1 AND f.id_formation = $2
      `;
      const result = await pool.query(query, [id_apprenti, id_formation]);
      
      if (result.rows.length === 0) {
        return {
          isEligible: false,
          message: "L'apprenti n'est pas inscrit à cette formation"
        };
      }

      const data = result.rows[0];
      const isInscrit = data.statut_inscription === 'admis';
      const isFormationEligible = data.type_formation === 'professionnel_dual';
      const hasSuiviEnCours = data.has_suivi_en_cours;
      
      let message = "";
      if (!isInscrit) message = "L'apprenti n'est pas admis à cette formation";
      else if (!isFormationEligible) message = "La formation n'est pas de type professionnel_dual";
      else if (hasSuiviEnCours) message = "L'apprenti a déjà un suivi en cours";
      else message = "Apprenti éligible";

      return {
        isEligible: isInscrit && isFormationEligible && !hasSuiviEnCours,
        nom: data.nom,
        prenom: data.prenom,
        statut_inscription: data.statut_inscription,
        statut_reinscription: data.statut_reinscription,
        type_formation: data.type_formation,
        id_inscription: data.id_inscription,
        id_reinscription: data.id_reinscription,
        has_suivi_en_cours: data.has_suivi_en_cours,
        message
      };
    } catch (error) {
      console.error("Erreur checkApprentiEligible:", error);
      throw error;
    }
  }

  // Générer un nouvel ID de suivi
  static async generateSuiviId() {
    try {
      const query = `
        SELECT id_suivi 
        FROM suivi_pratique 
        ORDER BY id_suivi DESC 
        LIMIT 1
      `;
      const result = await pool.query(query);
      
      if (result.rows.length === 0) {
        return "SUIVI-001";
      }

      const lastId = result.rows[0].id_suivi;
      const lastNumber = parseInt(lastId.split('-')[1]) || 0;
      const newNumber = lastNumber + 1;
      
      return `SUIVI-${newNumber.toString().padStart(3, '0')}`;
    } catch (error) {
      console.error("Erreur generateSuiviId:", error);
      // Fallback en cas d'erreur
      const timestamp = Date.now();
      return `SUIVI-${timestamp}`;
    }
  }

  // Statistiques des suivis
  static async getStats() {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_suivis,
          COUNT(CASE WHEN date_fin >= CURRENT_DATE THEN 1 END) as suivis_en_cours,
          COUNT(CASE WHEN date_fin < CURRENT_DATE THEN 1 END) as suivis_termines,
          COUNT(DISTINCT entreprise) as entreprises_uniques,
          COUNT(DISTINCT id_apprenti) as apprentis_uniques,
          COUNT(DISTINCT id_formation) as formations_uniques
        FROM suivi_pratique
      `;
      const result = await pool.query(query);
      return result.rows[0];
    } catch (error) {
      console.error("Erreur getStats:", error);
      throw error;
    }
  }
}

module.exports = SuiviPratique;