const pool = require("../config/database");

class Presence {
  // Obtenir toutes les présences avec les informations de formation
async getAllPresences() {
  try {
    const query = `
      SELECT 
        p.id_presence,
        p.id_apprenti,
        p.date_cours,
        p.heure_debut,
        p.heure_fin,
        p.matiere,
        p.statut,
        p.remarque,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        a.email as apprenti_email,
        reins.id_formation,
        f.metier as formation_nom,
        f.type_formation,
        ins.id_inscription as num_inscription,
        reins.id_reinscription as num_reinscription
      FROM Presence p
      INNER JOIN Apprenti a ON p.id_apprenti = a.id_apprenti
      LEFT JOIN Reinscription reins ON a.id_apprenti = reins.id_apprenti
      LEFT JOIN Inscription ins ON a.id_apprenti = ins.id_apprenti AND ins.id_formation = reins.id_formation
      LEFT JOIN Formation f ON reins.id_formation = f.id_formation
      WHERE reins.statut = 'validee'
      ORDER BY p.date_cours DESC, p.heure_debut DESC
    `;

    const result = await pool.query(query);
    return result.rows;
  } catch (error) {
    console.error("❌ Erreur getAllPresences:", error);
    throw new Error(
      `Erreur lors de la récupération des présences: ${error.message}`
    );
  }
}

  // Obtenir les présences pour un cours spécifique avec formation
  async getPresencesForCours(date_cours, matiere, id_formation) {
    try {
      console.log(`🔍 Recherche présences pour: ${date_cours} - ${matiere} - ${id_formation}`);

      const query = `
        SELECT 
          p.id_presence,
          p.id_apprenti,
          p.date_cours,
          p.heure_debut,
          p.heure_fin,
          p.matiere,
          p.statut,
          p.remarque,
          a.nom as apprenti_nom,
          a.prenom as apprenti_prenom,
          a.email as apprenti_email,
          r.id_formation,
          f.metier as formation_nom,
          ins.id_inscription as num_inscription,
          reins.id_reinscription as num_reinscription
        FROM Presence p
        INNER JOIN Apprenti a ON p.id_apprenti = a.id_apprenti
        INNER JOIN Reinscription reins ON a.id_apprenti = reins.id_apprenti
        LEFT JOIN Inscription ins ON a.id_apprenti = ins.id_apprenti AND ins.id_formation = reins.id_formation
        INNER JOIN Formation f ON reins.id_formation = f.id_formation
        WHERE p.date_cours = $1 
          AND p.matiere = $2 
          AND reins.id_formation = $3
          AND reins.statut = 'validee'
        ORDER BY a.nom, a.prenom
      `;

      const result = await pool.query(query, [date_cours, matiere, id_formation]);
      console.log(`👥 ${result.rows.length} présences trouvées`);

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getPresencesForCours:", error);
      throw new Error(
        `Erreur lors de la récupération des présences pour le cours: ${error.message}`
      );
    }
  }

  // Obtenir les apprentis disponibles pour une formation spécifique
  async getApprentisForFormation(id_formation) {
    try {
      const query = `
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          a.email,
          a.telephone,
          a.statut,
          a.date_naissance,
          a.sexe,
          a.adresse,
          a.niveau_etude,
          a.situation_professionnelle,
          ins.id_inscription as num_inscription,
          reins.id_reinscription as num_reinscription,
          f.metier as formation_nom,
          f.type_formation
        FROM Apprenti a
        INNER JOIN Reinscription reins ON a.id_apprenti = reins.id_apprenti
        LEFT JOIN Inscription ins ON a.id_apprenti = ins.id_apprenti AND ins.id_formation = reins.id_formation
        INNER JOIN Formation f ON reins.id_formation = f.id_formation
        WHERE a.statut = 'actif' 
          AND reins.id_formation = $1
          AND reins.statut = 'validee'
          AND ins.id_inscription IS NOT NULL 
          AND reins.id_reinscription IS NOT NULL
        ORDER BY a.nom, a.prenom
      `;

      const result = await pool.query(query, [id_formation]);
      console.log(`👥 ${result.rows.length} apprentis actifs récupérés pour la formation ${id_formation}`);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getApprentisForFormation:", error);
      throw error;
    }
  }

  // Obtenir tous les apprentis avec leurs formations (pour compatibilité)
  async getApprentisForCours() {
    try {
      const query = `
        SELECT 
          a.id_apprenti,
          a.nom,
          a.prenom,
          a.email,
          a.telephone,
          a.statut,
          a.date_naissance,
          a.sexe,
          a.adresse,
          ins.id_inscription as num_inscription,
          reins.id_reinscription as num_reinscription,
          reins.id_formation,
          f.metier as formation_nom,
          f.type_formation
        FROM Apprenti a
        INNER JOIN Reinscription reins ON a.id_apprenti = reins.id_apprenti
        LEFT JOIN Inscription ins ON a.id_apprenti = ins.id_apprenti AND ins.id_formation = reins.id_formation
        INNER JOIN Formation f ON reins.id_formation = f.id_formation
        WHERE a.statut = 'actif'
          AND reins.statut = 'validee'
          AND ins.id_inscription IS NOT NULL 
          AND reins.id_reinscription IS NOT NULL
        ORDER BY f.metier, a.nom, a.prenom
      `;

      const result = await pool.query(query);
      console.log(`👥 ${result.rows.length} apprentis actifs récupérés`);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getApprentisForCours:", error);
      throw error;
    }
  }

  // Créer ou mettre à jour plusieurs présences avec vérification de formation
  async bulkUpsertPresences(presencesData) {
    const client = await pool.connect();
  
    try {
      await client.query("BEGIN");
  
      const results = [];
      
      // Obtenir le nombre actuel de présences pour générer les IDs
      const countResult = await client.query(
        "SELECT COUNT(*) as count FROM presence"
      );
      let nextNumber = parseInt(countResult.rows[0].count) + 1;
  
      for (const [index, presence] of presencesData.entries()) {
        const { 
          id_apprenti, 
          date_cours, 
          heure_debut, 
          heure_fin, 
          matiere, 
          statut, 
          remarque = "",
          id_formation 
        } = presence;
  
        if (!id_apprenti || !date_cours || !heure_debut || !heure_fin || !matiere || !statut || !id_formation) {
          throw new Error(
            `Données manquantes pour la présence à l'index ${index}`
          );
        }
  
        // Vérifier si l'apprenti est bien inscrit à cette formation
        const checkApprentiQuery = `
          SELECT reins.id_formation 
          FROM Reinscription reins
          WHERE reins.id_apprenti = $1 
            AND reins.id_formation = $2
            AND reins.statut = 'validee'
        `;
        const apprentiResult = await client.query(checkApprentiQuery, [id_apprenti, id_formation]);
        
        if (apprentiResult.rows.length === 0) {
          throw new Error(`L'apprenti ${id_apprenti} n'est pas inscrit à la formation ${id_formation} ou n'est pas validé`);
        }
  
        // Vérifier si la présence existe déjà
        const checkQuery = `
          SELECT id_presence FROM Presence 
          WHERE id_apprenti = $1 AND date_cours = $2 AND matiere = $3
        `;
        const checkResult = await client.query(checkQuery, [
          id_apprenti,
          date_cours,
          matiere
        ]);
  
        let result;
        if (checkResult.rows.length > 0) {
          // Mise à jour
          const updateQuery = `
            UPDATE Presence 
            SET heure_debut = $1, heure_fin = $2, statut = $3, remarque = $4
            WHERE id_apprenti = $5 AND date_cours = $6 AND matiere = $7
            RETURNING *
          `;
          result = await client.query(updateQuery, [
            heure_debut,
            heure_fin,
            statut,
            remarque,
            id_apprenti,
            date_cours,
            matiere
          ]);
          console.log(`📝 Présence mise à jour pour l'apprenti ${id_apprenti}`);
        } else {
          // Insertion avec nouvel ID formaté
          const id_presence = `PRES-${nextNumber.toString().padStart(3, '0')}`;
          nextNumber++;
          
          const insertQuery = `
            INSERT INTO Presence (
              id_presence, id_apprenti, date_cours, heure_debut, heure_fin, 
              matiere, statut, remarque
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
          `;
          result = await client.query(insertQuery, [
            id_presence,
            id_apprenti,
            date_cours,
            heure_debut,
            heure_fin,
            matiere,
            statut,
            remarque
          ]);
          console.log(`✅ Nouvelle présence créée: ${id_presence}`);
        }
  
        results.push(result.rows[0]);
      }
  
      await client.query("COMMIT");
      console.log(`💾 ${results.length} présences sauvegardées avec succès`);
      return results;
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("❌ Erreur bulkUpsertPresences:", error);
  
      if (error.code === "23505") {
        throw new Error(
          "Un ou plusieurs apprentis sont déjà enregistrés pour ce cours"
        );
      }
  
      throw new Error(
        `Erreur lors de la mise à jour groupée des présences: ${error.message}`
      );
    } finally {
      client.release();
    }
  }

  // Obtenir une présence par ID avec informations de formation
  async getPresenceById(id) {
    try {
      const query = `
        SELECT 
          p.*,
          a.nom as apprenti_nom,
          a.prenom as apprenti_prenom,
          a.email as apprenti_email,
          a.telephone,
          a.date_naissance,
          reins.id_formation,
          f.metier as formation_nom,
          f.type_formation,
          ins.id_inscription as num_inscription,
          reins.id_reinscription as num_reinscription
        FROM Presence p
        INNER JOIN Apprenti a ON p.id_apprenti = a.id_apprenti
        LEFT JOIN Reinscription reins ON a.id_apprenti = reins.id_apprenti
        LEFT JOIN Inscription ins ON a.id_apprenti = ins.id_apprenti AND ins.id_formation = reins.id_formation
        LEFT JOIN Formation f ON reins.id_formation = f.id_formation
        WHERE p.id_presence = $1
          AND reins.statut = 'validee'
      `;

      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        throw new Error("Présence non trouvée");
      }

      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur getPresenceById:", error);
      throw error;
    }
  }

  // Créer une présence avec vérification de formation
  async createPresence(presenceData) {
    try {
      const { 
        id_apprenti, 
        date_cours, 
        heure_debut, 
        heure_fin, 
        matiere, 
        statut, 
        remarque = "",
        id_formation 
      } = presenceData;
  
      if (!id_apprenti || !date_cours || !heure_debut || !heure_fin || !matiere || !statut || !id_formation) {
        throw new Error("Données manquantes pour la création de présence");
      }
  
      // Vérifier que l'apprenti est bien inscrit à cette formation
      const checkApprentiQuery = `
        SELECT reins.id_formation 
        FROM Reinscription reins
        WHERE reins.id_apprenti = $1 
          AND reins.id_formation = $2
          AND reins.statut = 'validee'
      `;
      const apprentiResult = await pool.query(checkApprentiQuery, [id_apprenti, id_formation]);
      
      if (apprentiResult.rows.length === 0) {
        throw new Error("L'apprenti n'est pas inscrit à cette formation ou n'est pas validé");
      }
  
      // Obtenir le prochain numéro de présence
      const countResult = await pool.query(
        "SELECT COUNT(*) as count FROM presence"
      );
      const nextNumber = parseInt(countResult.rows[0].count) + 1;
      const id_presence = `PRES-${nextNumber.toString().padStart(3, '0')}`;
  
      const query = `
        INSERT INTO Presence (
          id_presence, id_apprenti, date_cours, heure_debut, heure_fin, 
          matiere, statut, remarque
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;
  
      const result = await pool.query(query, [
        id_presence,
        id_apprenti,
        date_cours,
        heure_debut,
        heure_fin,
        matiere,
        statut,
        remarque,
      ]);
  
      console.log(`✅ Présence créée: ${id_presence}`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur createPresence:", error);
  
      if (error.code === "23505") {
        throw new Error("Cet apprenti est déjà enregistré pour ce cours");
      }
  
      throw error;
    }
  }
  // Modifier une présence avec vérification de formation
  async updatePresence(id, presenceData) {
    try {
      const { 
        id_apprenti, 
        date_cours, 
        heure_debut, 
        heure_fin, 
        matiere, 
        statut, 
        remarque = "",
        id_formation 
      } = presenceData;

      // Vérifier que l'apprenti est bien inscrit à cette formation
      const checkApprentiQuery = `
        SELECT reins.id_formation 
        FROM Reinscription reins
        WHERE reins.id_apprenti = $1 
          AND reins.id_formation = $2
          AND reins.statut = 'validee'
      `;
      const apprentiResult = await pool.query(checkApprentiQuery, [id_apprenti, id_formation]);
      
      if (apprentiResult.rows.length === 0) {
        throw new Error("L'apprenti n'est pas inscrit à cette formation ou n'est pas validé");
      }

      const query = `
        UPDATE Presence 
        SET 
          id_apprenti = $1, 
          date_cours = $2, 
          heure_debut = $3, 
          heure_fin = $4, 
          matiere = $5, 
          statut = $6, 
          remarque = $7
        WHERE id_presence = $8
        RETURNING *
      `;

      const result = await pool.query(query, [
        id_apprenti,
        date_cours,
        heure_debut,
        heure_fin,
        matiere,
        statut,
        remarque,
        id,
      ]);

      if (result.rows.length === 0) {
        throw new Error("Présence non trouvée");
      }

      console.log(`📝 Présence ${id} mise à jour`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur updatePresence:", error);
      throw error;
    }
  }

  // Supprimer une présence
  async deletePresence(id) {
    try {
      const query = "DELETE FROM Presence WHERE id_presence = $1 RETURNING *";
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        throw new Error("Présence non trouvée");
      }

      console.log(`🗑️ Présence ${id} supprimée`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur deletePresence:", error);
      throw error;
    }
  }

  // Obtenir les matières disponibles par formation
  async getMatieresByFormation(id_formation) {
    try {
      const query = `
        SELECT DISTINCT m.nom_matiere as matiere
        FROM Matiere m
        WHERE m.id_formation = $1
        ORDER BY m.nom_matiere
      `;

      const result = await pool.query(query, [id_formation]);
      return result.rows.map(row => row.matiere);
    } catch (error) {
      console.error("❌ Erreur getMatieresByFormation:", error);
      return [];
    }
  }

  // Obtenir toutes les matières (pour compatibilité)
  async getMatieres() {
    try {
      const query = `
        SELECT DISTINCT nom_matiere as matiere 
        FROM Matiere 
        WHERE nom_matiere IS NOT NULL AND nom_matiere != ''
        ORDER BY nom_matiere
      `;

      const result = await pool.query(query);
      return result.rows.map(row => row.matiere);
    } catch (error) {
      console.error("❌ Erreur getMatieres:", error);
      return [];
    }
  }

  // Obtenir les formations disponibles
  async getFormations() {
    try {
      const query = `
        SELECT 
          f.id_formation,
          f.metier as nom_formation,
          f.type_formation,
          f.date_debut,
          f.date_fin,
          COUNT(DISTINCT reins.id_apprenti) as nombre_apprentis
        FROM Formation f
        LEFT JOIN Reinscription reins ON f.id_formation = reins.id_formation AND reins.statut = 'validee'
        WHERE f.date_fin >= CURRENT_DATE
        GROUP BY f.id_formation, f.metier, f.type_formation, f.date_debut, f.date_fin
        ORDER BY f.date_debut DESC
      `;

      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getFormations:", error);
      return [];
    }
  }

  // Obtenir les statistiques des présences
  async getPresenceStats() {
    try {
      const query = `
        SELECT 
          statut,
          COUNT(*) as count
        FROM Presence 
        GROUP BY statut
      `;

      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getPresenceStats:", error);
      return [];
    }
  }

  // Vérifier si une présence existe déjà
  async checkPresenceExists(id_apprenti, date_cours, matiere) {
    try {
      const query = `
        SELECT id_presence 
        FROM Presence 
        WHERE id_apprenti = $1 AND date_cours = $2 AND matiere = $3
      `;

      const result = await pool.query(query, [id_apprenti, date_cours, matiere]);
      return result.rows.length > 0;
    } catch (error) {
      console.error("❌ Erreur checkPresenceExists:", error);
      return false;
    }
  }
}

module.exports = new Presence();