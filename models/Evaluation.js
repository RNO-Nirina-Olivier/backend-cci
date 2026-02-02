const pool = require("../config/database");

const Evaluation = {
  async getStatistiquesGenerales() {
    try {
      console.log("🔍 getStatistiquesGenerales - Version corrigée");

      const query = `
        SELECT 
          COUNT(DISTINCT a.id_apprenti) as total_apprentis,
          ROUND(AVG(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as moyenne_globale,
          ROUND(MAX(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as meilleure_moyenne,
          ROUND(MIN(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as plus_basse_moyenne,
          ROUND(
            (COUNT(DISTINCT CASE 
              WHEN (
                CASE 
                  WHEN f.type_formation = 'professionnel_dual' THEN 
                    CASE 
                      WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                        (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                      WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                      WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                      ELSE 0
                    END
                  ELSE 
                    COALESCE(n.moyenne_theorique, 0)
                END
              ) >= 10 THEN a.id_apprenti 
            END) * 100.0 / 
            NULLIF(COUNT(DISTINCT a.id_apprenti), 0)), 1
          ) as taux_reussite
        FROM 
          Apprenti a
        INNER JOIN Inscription i ON a.id_apprenti = i.id_apprenti 
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        LEFT JOIN (
          SELECT 
            n.id_apprenti, 
            AVG(n.note_theorique) as moyenne_theorique,
            COUNT(n.id_matiere) as matieres_notees
          FROM Note n
          WHERE n.note_theorique IS NOT NULL AND n.note_theorique BETWEEN 0 AND 20
          GROUP BY n.id_apprenti
        ) n ON a.id_apprenti = n.id_apprenti
        LEFT JOIN NotePratique np ON a.id_apprenti = np.id_apprenti AND np.note_pratique BETWEEN 0 AND 20
        WHERE i.statut = 'admis'
      `;

      console.log("📝 Requête statistiques corrigée");
      const result = await pool.query(query);
      console.log("✅ Résultat:", result.rows[0]);

      if (!result.rows[0] || result.rows[0].total_apprentis === 0) {
        return {
          total_apprentis: 0,
          moyenne_globale: 0,
          meilleure_moyenne: 0,
          plus_basse_moyenne: 0,
          taux_reussite: 0,
        };
      }

      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur getStatistiquesGenerales:", error);
      return {
        total_apprentis: 0,
        moyenne_globale: 0,
        meilleure_moyenne: 0,
        plus_basse_moyenne: 0,
        taux_reussite: 0,
      };
    }
  },

  async getEvaluationsApprentis(orderBy = "DESC") {
    try {
      console.log("🔍 getEvaluationsApprentis - Version corrigée");

      const validOrders = ["ASC", "DESC"];
      const order = validOrders.includes(orderBy.toUpperCase())
        ? orderBy.toUpperCase()
        : "DESC";

      const query = `
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          a.email,
          f.id_formation,
          f.metier as formation_metier,
          f.type_formation,
          ROUND(COALESCE(n.moyenne_theorique, 0), 2) as moyenne_theorique,
          ROUND(COALESCE(np.note_pratique, 0), 2) as note_pratique,
          CASE 
            WHEN f.type_formation = 'professionnel_dual' THEN
              CASE 
                WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                  ROUND((COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2, 2)
                WHEN n.moyenne_theorique IS NOT NULL THEN
                  ROUND(COALESCE(n.moyenne_theorique, 0), 2)
                WHEN np.note_pratique IS NOT NULL THEN
                  ROUND(COALESCE(np.note_pratique, 0), 2)
                ELSE 0
              END
            ELSE
              ROUND(COALESCE(n.moyenne_theorique, 0), 2)
          END as moyenne_generale,
          CASE 
            WHEN f.type_formation = 'professionnel_dual' THEN
              CASE 
                WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                  CASE 
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 16 THEN 'Très Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 14 THEN 'Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 12 THEN 'Assez Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                WHEN n.moyenne_theorique IS NOT NULL THEN
                  CASE 
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 16 THEN 'Très Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 14 THEN 'Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 12 THEN 'Assez Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                WHEN np.note_pratique IS NOT NULL THEN
                  CASE 
                    WHEN COALESCE(np.note_pratique, 0) >= 16 THEN 'Très Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 14 THEN 'Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 12 THEN 'Assez Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                ELSE 'Non évalué'
              END
            ELSE
              CASE 
                WHEN COALESCE(n.moyenne_theorique, 0) >= 16 THEN 'Très Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 14 THEN 'Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 12 THEN 'Assez Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 10 THEN 'Passable'
                ELSE 'Insuffisant'
              END
          END as mention,
          COALESCE(n.matieres_notees, 0) as matieres_notees,
          (SELECT COUNT(*) FROM Matiere m WHERE m.id_formation = f.id_formation) as total_matieres,
          ROUND(COALESCE(n.note_minimale, 0), 1) as note_minimale,
          ROUND(COALESCE(n.note_maximale, 0), 1) as note_maximale,
          CASE 
            WHEN COALESCE(n.matieres_notees, 0) = 0 THEN 0
            ELSE ROUND((COALESCE(n.matieres_notees, 0) * 100.0 / 
                   NULLIF((SELECT COUNT(*) FROM Matiere m WHERE m.id_formation = f.id_formation), 0)), 1)
          END as pourcentage_completion
        FROM 
          Apprenti a
        INNER JOIN Inscription i ON a.id_apprenti = i.id_apprenti
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        LEFT JOIN (
          SELECT 
            n.id_apprenti,
            AVG(n.note_theorique) as moyenne_theorique,
            COUNT(n.id_matiere) as matieres_notees,
            MIN(n.note_theorique) as note_minimale,
            MAX(n.note_theorique) as note_maximale
          FROM Note n
          WHERE n.note_theorique IS NOT NULL AND n.note_theorique BETWEEN 0 AND 20
          GROUP BY n.id_apprenti
        ) n ON a.id_apprenti = n.id_apprenti
        LEFT JOIN NotePratique np ON a.id_apprenti = np.id_apprenti AND np.note_pratique BETWEEN 0 AND 20
        WHERE i.statut = 'admis'
        ORDER BY 
          moyenne_generale ${order}
      `;

      console.log("📝 Requête évaluations corrigée");
      const result = await pool.query(query);
      console.log("✅ Résultat:", result.rows.length, "lignes");

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getEvaluationsApprentis:", error);
      throw error;
    }
  },

  async getStatistiquesParFormation(id_formation) {
    try {
      const query = `
        SELECT 
          COUNT(DISTINCT a.id_apprenti) as total_apprentis,
          f.type_formation,
          ROUND(AVG(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as moyenne_globale,
          ROUND(MAX(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as meilleure_moyenne,
          ROUND(MIN(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as plus_basse_moyenne,
          ROUND(
            (COUNT(DISTINCT CASE 
              WHEN (
                CASE 
                  WHEN f.type_formation = 'professionnel_dual' THEN 
                    CASE 
                      WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                        (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                      WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                      WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                      ELSE 0
                    END
                  ELSE 
                    COALESCE(n.moyenne_theorique, 0)
                END
              ) >= 10 THEN a.id_apprenti 
            END) * 100.0 / 
            NULLIF(COUNT(DISTINCT a.id_apprenti), 0)), 1
          ) as taux_reussite,
          f.metier as formation_metier,
          ROUND(AVG(COALESCE(n.moyenne_theorique, 0)), 2) as moyenne_theorique_only,
          ROUND(AVG(COALESCE(np.note_pratique, 0)), 2) as moyenne_pratique_only
        FROM 
          Apprenti a
        INNER JOIN Inscription i ON a.id_apprenti = i.id_apprenti
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        LEFT JOIN (
          SELECT 
            id_apprenti, 
            AVG(note_theorique) as moyenne_theorique
          FROM Note 
          WHERE note_theorique IS NOT NULL AND note_theorique BETWEEN 0 AND 20
          GROUP BY id_apprenti
        ) n ON a.id_apprenti = n.id_apprenti
        LEFT JOIN NotePratique np ON a.id_apprenti = np.id_apprenti AND np.note_pratique BETWEEN 0 AND 20
        WHERE 
          f.id_formation = $1 AND i.statut = 'admis'
        GROUP BY 
          f.metier, f.type_formation
      `;

      const result = await pool.query(query, [id_formation]);
      return result.rows[0] || null;
    } catch (error) {
      console.error("❌ Erreur getStatistiquesParFormation:", error);
      throw error;
    }
  },

  async getClassementApprentis() {
    try {
      const query = `
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          a.email,
          f.metier as formation_metier,
          f.type_formation,
          ROUND(COALESCE(n.moyenne_theorique, 0), 2) as moyenne_theorique,
          ROUND(COALESCE(np.note_pratique, 0), 2) as note_pratique,
          CASE 
            WHEN f.type_formation = 'professionnel_dual' THEN
              CASE 
                WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                  ROUND((COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2, 2)
                WHEN n.moyenne_theorique IS NOT NULL THEN
                  ROUND(COALESCE(n.moyenne_theorique, 0), 2)
                WHEN np.note_pratique IS NOT NULL THEN
                  ROUND(COALESCE(np.note_pratique, 0), 2)
                ELSE 0
              END
            ELSE
              ROUND(COALESCE(n.moyenne_theorique, 0), 2)
          END as moyenne_generale,
          CASE 
            WHEN f.type_formation = 'professionnel_dual' THEN
              CASE 
                WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                  CASE 
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 16 THEN 'Très Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 14 THEN 'Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 12 THEN 'Assez Bien'
                    WHEN (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                WHEN n.moyenne_theorique IS NOT NULL THEN
                  CASE 
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 16 THEN 'Très Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 14 THEN 'Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 12 THEN 'Assez Bien'
                    WHEN COALESCE(n.moyenne_theorique, 0) >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                WHEN np.note_pratique IS NOT NULL THEN
                  CASE 
                    WHEN COALESCE(np.note_pratique, 0) >= 16 THEN 'Très Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 14 THEN 'Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 12 THEN 'Assez Bien'
                    WHEN COALESCE(np.note_pratique, 0) >= 10 THEN 'Passable'
                    ELSE 'Insuffisant'
                  END
                ELSE 'Non évalué'
              END
            ELSE
              CASE 
                WHEN COALESCE(n.moyenne_theorique, 0) >= 16 THEN 'Très Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 14 THEN 'Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 12 THEN 'Assez Bien'
                WHEN COALESCE(n.moyenne_theorique, 0) >= 10 THEN 'Passable'
                ELSE 'Insuffisant'
              END
          END as mention,
          RANK() OVER (ORDER BY 
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE
                COALESCE(n.moyenne_theorique, 0)
            END DESC
          ) as classement
        FROM 
          Apprenti a
        INNER JOIN Inscription i ON a.id_apprenti = i.id_apprenti
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        LEFT JOIN (
          SELECT 
            id_apprenti, 
            AVG(note_theorique) as moyenne_theorique
          FROM Note 
          WHERE note_theorique IS NOT NULL AND note_theorique BETWEEN 0 AND 20
          GROUP BY id_apprenti
        ) n ON a.id_apprenti = n.id_apprenti
        LEFT JOIN NotePratique np ON a.id_apprenti = np.id_apprenti AND np.note_pratique BETWEEN 0 AND 20
        WHERE i.statut = 'admis'
        ORDER BY 
          moyenne_generale DESC
      `;

      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getClassementApprentis:", error);
      throw error;
    }
  },

  async getStatistiquesParTypeFormation() {
    try {
      const query = `
        SELECT 
          f.type_formation,
          COUNT(DISTINCT a.id_apprenti) as total_apprentis,
          ROUND(AVG(
            CASE 
              WHEN f.type_formation = 'professionnel_dual' THEN 
                CASE 
                  WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                    (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                  WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                  WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                  ELSE 0
                END
              ELSE 
                COALESCE(n.moyenne_theorique, 0)
            END
          ), 2) as moyenne_globale,
          ROUND(
            (COUNT(DISTINCT CASE 
              WHEN (
                CASE 
                  WHEN f.type_formation = 'professionnel_dual' THEN 
                    CASE 
                      WHEN n.moyenne_theorique IS NOT NULL AND np.note_pratique IS NOT NULL THEN
                        (COALESCE(n.moyenne_theorique, 0) + COALESCE(np.note_pratique, 0)) / 2
                      WHEN n.moyenne_theorique IS NOT NULL THEN COALESCE(n.moyenne_theorique, 0)
                      WHEN np.note_pratique IS NOT NULL THEN COALESCE(np.note_pratique, 0)
                      ELSE 0
                    END
                  ELSE 
                    COALESCE(n.moyenne_theorique, 0)
                END
              ) >= 10 THEN a.id_apprenti 
            END) * 100.0 / 
            NULLIF(COUNT(DISTINCT a.id_apprenti), 0)), 1
          ) as taux_reussite
        FROM 
          Apprenti a
        INNER JOIN Inscription i ON a.id_apprenti = i.id_apprenti
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        LEFT JOIN (
          SELECT 
            id_apprenti, 
            AVG(note_theorique) as moyenne_theorique
          FROM Note 
          WHERE note_theorique IS NOT NULL AND note_theorique BETWEEN 0 AND 20
          GROUP BY id_apprenti
        ) n ON a.id_apprenti = n.id_apprenti
        LEFT JOIN NotePratique np ON a.id_apprenti = np.id_apprenti AND np.note_pratique BETWEEN 0 AND 20
        WHERE f.type_formation IS NOT NULL AND i.statut = 'admis'
        GROUP BY 
          f.type_formation
        ORDER BY 
          f.type_formation
      `;

      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getStatistiquesParTypeFormation:", error);
      throw error;
    }
  },

  // Méthode de debug pour vérifier les données
  async debugDatabase() {
    try {
      console.log("🔍 Debug database");

      // 1. Compter les apprentis
      const countApprentis = await pool.query(
        "SELECT COUNT(*) as count FROM Apprenti"
      );

      // 2. Compter les inscriptions avec statut 'admis'
      const countInscriptions = await pool.query(
        "SELECT COUNT(*) as count FROM Inscription WHERE statut = 'admis'"
      );

      // 3. Vérifier les notes théoriques
      const countNotesTheoriques = await pool.query(
        "SELECT COUNT(*) as count FROM Note WHERE note_theorique IS NOT NULL"
      );

      // 4. Vérifier les notes pratiques
      const countNotesPratiques = await pool.query(
        "SELECT COUNT(*) as count FROM NotePratique WHERE note_pratique IS NOT NULL"
      );

      // 5. Exemple d'apprenti avec données
      const exempleApprenti = await pool.query(`
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          i.statut,
          f.type_formation,
          (SELECT COUNT(*) FROM Note n WHERE n.id_apprenti = a.id_apprenti) as nb_notes_theoriques,
          (SELECT note_pratique FROM NotePratique np WHERE np.id_apprenti = a.id_apprenti LIMIT 1) as note_pratique
        FROM Apprenti a
        LEFT JOIN Inscription i ON a.id_apprenti = i.id_apprenti
        LEFT JOIN Formation f ON i.id_formation = f.id_formation
        WHERE i.statut = 'admis'
        LIMIT 5
      `);

      return {
        count_apprentis: countApprentis.rows[0].count,
        count_inscriptions_admis: countInscriptions.rows[0].count,
        count_notes_theoriques: countNotesTheoriques.rows[0].count,
        count_notes_pratiques: countNotesPratiques.rows[0].count,
        exemple_apprentis: exempleApprenti.rows,
      };
    } catch (error) {
      console.error("❌ Erreur debugDatabase:", error);
      throw error;
    }
  }
};

module.exports = Evaluation;