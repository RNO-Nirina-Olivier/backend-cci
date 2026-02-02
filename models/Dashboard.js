const pool = require("../config/database");

class Dashboard {
  // Statistiques générales - CORRIGÉ
  static async getStatistics() {
    const query = `
      SELECT 
        (SELECT COUNT(*) FROM Apprenti WHERE statut = 'actif') as total_apprentis,
        (SELECT COUNT(*) FROM Formation) as total_formations,
        (SELECT COUNT(*) FROM Formation WHERE date_debut <= CURRENT_DATE AND date_fin >= CURRENT_DATE) as formations_cours,
        (SELECT COUNT(*) FROM Inscription WHERE statut = 'en_attente') as inscriptions_attente,
        (SELECT COUNT(*) FROM Reinscription WHERE statut = 'validee' AND date_reinscription >= CURRENT_DATE - INTERVAL '30 days') as reinscriptions_validees,
        COALESCE(
          (SELECT ROUND(AVG(CASE WHEN statut = 'present' THEN 1 ELSE 0 END) * 100, 2) 
           FROM Presence), 
          0
        ) as taux_presence;
    `;

    try {
      const result = await pool.query(query);
      return result.rows[0];
    } catch (error) {
      throw error;
    }
  }

  // Évolution des inscriptions - CORRIGÉ
  static async getInscriptionEvolution(mois = 6) {
    const query = `
      SELECT 
        TO_CHAR(DATE_TRUNC('month', date_inscription), 'YYYY-MM') as mois,
        COUNT(*) as nombre_inscriptions
      FROM Inscription
      WHERE date_inscription >= CURRENT_DATE - INTERVAL '${mois} months'
      GROUP BY DATE_TRUNC('month', date_inscription)
      ORDER BY mois;
    `;

    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Répartition par type de formation - CORRIGÉ
  static async getFormationRepartition() {
    const query = `
      SELECT 
        f.type_formation,
        COUNT(DISTINCT i.id_apprenti) as nombre_apprentis,
        COUNT(DISTINCT f.id_formation) as nombre_formations
      FROM Formation f
      LEFT JOIN Inscription i ON f.id_formation = i.id_formation
      WHERE i.statut = 'admis' OR i.statut IS NULL
      GROUP BY f.type_formation;
    `;

    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Calendrier des formations à venir - CORRIGÉ
  static async getUpcomingFormations(limit = 5) {
    const query = `
      SELECT 
        f.id_formation,
        f.metier,
        f.type_formation,
        TO_CHAR(f.date_debut, 'DD/MM/YYYY') as date_debut,
        TO_CHAR(f.date_fin, 'DD/MM/YYYY') as date_fin,
        f.lieu_theorique,
        COUNT(i.id_apprenti) as nombre_inscrits
      FROM Formation f
      LEFT JOIN Inscription i ON f.id_formation = i.id_formation AND i.statut = 'admis'
      WHERE f.date_debut >= CURRENT_DATE
      GROUP BY f.id_formation, f.metier, f.type_formation, f.date_debut, f.date_fin, f.lieu_theorique
      ORDER BY f.date_debut
      LIMIT $1;
    `;

    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Dernières inscriptions - CORRIGÉ
  static async getRecentInscriptions(limit = 10) {
    const query = `
      SELECT 
        i.id_inscription,
        a.nom,
        a.prenom,
        f.metier,
        TO_CHAR(i.date_inscription, 'DD/MM/YYYY') as date_inscription,
        i.statut,
        a.email
      FROM Inscription i
      JOIN Apprenti a ON i.id_apprenti = a.id_apprenti
      JOIN Formation f ON i.id_formation = f.id_formation
      ORDER BY i.date_inscription DESC
      LIMIT $1;
    `;

    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Notes moyennes par formation - CORRIGÉ
  static async getAverageScores() {
    const query = `
      SELECT 
        f.metier,
        f.type_formation,
        ROUND(AVG(COALESCE(n.note_theorique, 0)), 2) as moyenne_theorique,
        ROUND(AVG(COALESCE(np.note_pratique, 0)), 2) as moyenne_pratique,
        ROUND(
          (AVG(COALESCE(n.note_theorique, 0)) * 0.6 + AVG(COALESCE(np.note_pratique, 0)) * 0.4), 
          2
        ) as moyenne_generale
      FROM Formation f
      LEFT JOIN Inscription i ON f.id_formation = i.id_formation AND i.statut = 'admis'
      LEFT JOIN Apprenti ap ON i.id_apprenti = ap.id_apprenti
      LEFT JOIN Note n ON ap.id_apprenti = n.id_apprenti
      LEFT JOIN NotePratique np ON ap.id_apprenti = np.id_apprenti AND f.id_formation = np.id_formation
      GROUP BY f.metier, f.type_formation, f.id_formation
      ORDER BY moyenne_generale DESC
      LIMIT 10;
    `;

    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Taux de présence par formation - CORRIGÉ
  static async getAttendanceRate() {
    const query = `
      SELECT 
        f.metier,
        COUNT(p.id_presence) as total_seances,
        SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END) as presences,
        ROUND(
          (SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END) * 100.0 / 
          NULLIF(COUNT(p.id_presence), 0)), 
          2
        ) as taux_presence
      FROM Formation f
      JOIN Inscription i ON f.id_formation = i.id_formation
      JOIN Apprenti a ON i.id_apprenti = a.id_apprenti
      JOIN Presence p ON a.id_apprenti = p.id_apprenti
      WHERE i.statut = 'admis'
      GROUP BY f.metier, f.id_formation
      HAVING COUNT(p.id_presence) > 0
      ORDER BY taux_presence DESC
      LIMIT 10;
    `;

    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }

  // Alertes et notifications - CORRIGÉ
  static async getAlerts() {
    const query = `
      -- Certificats à expirer dans 30 jours
      SELECT 
        'certificat_expiration' as type_alerte,
        COUNT(*) as count,
        'Certificats expirant bientôt' as message
      FROM Certificat
      WHERE date_delivrance <= CURRENT_DATE - INTERVAL '335 days'
      
      UNION ALL
      
      -- Formations sans formateur assigné
      SELECT 
        'formation_sans_formateur' as type_alerte,
        COUNT(*) as count,
        'Formations sans encadrant' as message
      FROM Suivi_pratique
      WHERE encadrant IS NULL OR encadrant = ''
      
      UNION ALL
      
      -- Notes manquantes
      SELECT 
        'notes_manquantes' as type_alerte,
        COUNT(DISTINCT i.id_apprenti) as count,
        'Notes théoriques manquantes' as message
      FROM Inscription i
      LEFT JOIN Note n ON i.id_apprenti = n.id_apprenti
      WHERE i.statut = 'admis' AND n.id_note IS NULL
      
      UNION ALL
      
      -- Présences non saisies
      SELECT 
        'presences_manquantes' as type_alerte,
        COUNT(*) as count,
        'Présences à saisir' as message
      FROM (
        SELECT DISTINCT a.id_apprenti
        FROM Inscription i
        JOIN Apprenti a ON i.id_apprenti = a.id_apprenti
        WHERE i.statut = 'admis'
      ) apprentis
      WHERE NOT EXISTS (
        SELECT 1 FROM Presence p 
        WHERE p.id_apprenti = apprentis.id_apprenti 
        AND p.date_cours >= CURRENT_DATE - INTERVAL '2 days'
      );
    `;

    try {
      const result = await pool.query(query);
      return result.rows.filter((row) => row.count > 0);
    } catch (error) {
      throw error;
    }
  }

  // Dashboard complet
  static async getFullDashboard() {
    try {
      const [
        statistics,
        inscriptionEvolution,
        formationRepartition,
        upcomingFormations,
        recentInscriptions,
        averageScores,
        attendanceRate,
        alerts,
      ] = await Promise.all([
        this.getStatistics(),
        this.getInscriptionEvolution(),
        this.getFormationRepartition(),
        this.getUpcomingFormations(),
        this.getRecentInscriptions(),
        this.getAverageScores(),
        this.getAttendanceRate(),
        this.getAlerts(),
      ]);

      return {
        statistics,
        charts: {
          inscriptionEvolution,
          formationRepartition,
          averageScores,
          attendanceRate,
        },
        lists: {
          upcomingFormations,
          recentInscriptions,
        },
        alerts,
      };
    } catch (error) {
      throw error;
    }
  }
  static async getAttendanceRateByWeek(weeks = 8) {
    const query = `
    SELECT 
      TO_CHAR(DATE_TRUNC('week', p.date_cours), 'YYYY-MM-DD') as semaine,
      COUNT(p.id_presence) as total_seances,
      SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END) as presences,
      ROUND(
        (SUM(CASE WHEN p.statut = 'present' THEN 1 ELSE 0 END) * 100.0 / 
         NULLIF(COUNT(p.id_presence), 0)), 2
      ) as taux_presence
    FROM Presence p
    JOIN Apprenti a ON p.id_apprenti = a.id_apprenti
    JOIN Inscription i ON a.id_apprenti = i.id_apprenti
    JOIN Formation f ON i.id_formation = f.id_formation
    WHERE i.statut = 'admis'
    AND p.date_cours >= CURRENT_DATE - INTERVAL '${weeks} weeks'
    GROUP BY DATE_TRUNC('week', p.date_cours)
    ORDER BY semaine DESC
    LIMIT $1;
  `;

    try {
      const result = await pool.query(query, [weeks]);
      return result.rows;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Dashboard;
