const pool = require("../config/database");

class Reinscription {
  // Créer une réinscription
  static async create(reinscriptionData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
  
      const {
        id_apprenti,
        id_formation,
        id_inscription_originale = null,
        statut = "en_attente",
        motif_reinscription = "",
      } = reinscriptionData;
  
      // Validation des données requises
      if (!id_apprenti || !id_formation) {
        throw new Error("id_apprenti et id_formation sont obligatoires");
      }
  
      // Vérifier si l'inscription originale existe
      if (id_inscription_originale) {
        const checkInscription = await client.query(
          "SELECT id_inscription FROM inscription WHERE id_inscription = $1 AND id_apprenti = $2",
          [id_inscription_originale, id_apprenti]
        );
  
        if (checkInscription.rows.length === 0) {
          throw new Error(
            "L'inscription originale n'existe pas ou n'appartient pas à cet apprenti"
          );
        }
      }
  
      // Obtenir le prochain numéro de réinscription
      const countResult = await client.query(
        "SELECT COUNT(*) as count FROM reinscription"
      );
      const nextNumber = parseInt(countResult.rows[0].count) + 1;
      const id_reinscription = `REINSC-${nextNumber.toString().padStart(3, '0')}`;
  
      const query = `
        INSERT INTO reinscription (
          id_reinscription, id_apprenti, id_formation, id_inscription_originale,
          statut, date_reinscription
        ) VALUES ($1, $2, $3, $4, $5, CURRENT_DATE)
        RETURNING *
      `;
  
      const values = [
        id_reinscription,
        id_apprenti,
        id_formation,
        id_inscription_originale,
        statut,
      ];
  
      const result = await client.query(query, values);
      await client.query("COMMIT");
  
      console.log(`✅ Réinscription créée: ${id_reinscription}`);
      return result.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("❌ Erreur création réinscription:", error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Récupérer toutes les réinscriptions avec jointures
  static async findAll() {
    try {
      const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        a.email as apprenti_email,
        a.telephone as apprenti_telephone,
        f.metier as formation_metier,
        f.type_formation,
        f.date_debut as formation_date_debut,
        f.date_fin as formation_date_fin,
        i.id_inscription as inscription_originale_id,
        i.date_inscription as inscription_originale_date
      FROM reinscription r
      LEFT JOIN apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON r.id_formation = f.id_formation
      LEFT JOIN inscription i ON r.id_inscription_originale = i.id_inscription
      ORDER BY r.date_reinscription DESC
    `;
      const result = await pool.query(query);
      console.log(`✅ ${result.rows.length} réinscriptions trouvées`);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur récupération réinscriptions:", error);
      throw error;
    }
  }

  // Récupérer les inscriptions originales d'un apprenti
  static async getInscriptionsOriginales(id_apprenti) {
    try {
      const query = `
        SELECT 
          i.id_inscription,
          i.id_formation,
          i.date_inscription,
          f.metier as formation_metier,
          f.type_formation,
          f.date_debut,
          f.date_fin
        FROM inscription i
        LEFT JOIN formation f ON i.id_formation = f.id_formation
        WHERE i.id_apprenti = $1
        ORDER BY i.date_inscription DESC
      `;
      const result = await pool.query(query, [id_apprenti]);
      console.log(
        `📋 ${result.rows.length} inscriptions originales trouvées pour l'apprenti: ${id_apprenti}`
      );
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur récupération inscriptions originales:", error);
      throw error;
    }
  }

  // Vérifier si un apprenti peut se réinscrire à une formation
  static async canReinscrire(
    id_apprenti,
    id_formation,
    id_inscription_originale = null
  ) {
    try {
      // Vérifier s'il y a déjà une réinscription en cours pour cette formation
      const queryReinscription = `
        SELECT COUNT(*) as count
        FROM reinscription 
        WHERE id_apprenti = $1 AND id_formation = $2 
        AND statut IN ('en_attente', 'validee')
      `;
      const resultReinscription = await pool.query(queryReinscription, [
        id_apprenti,
        id_formation,
      ]);

      let hasValidInscription = true;

      // Vérifier si l'inscription originale existe et appartient à l'apprenti (si fournie)
      if (id_inscription_originale) {
        const queryInscription = `
          SELECT COUNT(*) as count
          FROM inscription 
          WHERE id_inscription = $1 AND id_apprenti = $2
        `;
        const resultInscription = await pool.query(queryInscription, [
          id_inscription_originale,
          id_apprenti,
        ]);
        hasValidInscription = parseInt(resultInscription.rows[0].count) > 0;
      }

      const hasPendingReinscription =
        parseInt(resultReinscription.rows[0].count) > 0;

      const canReinscrire = !hasPendingReinscription && hasValidInscription;

      console.log(
        `🔍 Vérification éligibilité: ${id_apprenti} -> ${id_formation} = ${canReinscrire}`
      );
      return canReinscrire;
    } catch (error) {
      console.error("❌ Erreur vérification réinscription:", error);
      throw error;
    }
  }

  // Trouver par ID
  static async findById(id) {
    try {
      const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        a.email as apprenti_email,
        a.telephone as apprenti_telephone,
        a.date_naissance,
        a.adresse,
        a.sexe,
        a.niveau_etude,
        a.situation_professionnelle,
        f.metier as formation_metier,
        f.type_formation,
        f.date_debut,
        f.date_fin,
        f.description as formation_description,
        f.lieu_theorique,
        i.date_inscription as inscription_originale_date
      FROM reinscription r
      LEFT JOIN apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON r.id_formation = f.id_formation
      LEFT JOIN inscription i ON r.id_inscription_originale = i.id_inscription
      WHERE r.id_reinscription = $1
    `;
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        return null;
      }

      return result.rows[0];
    } catch (error) {
      console.error(`❌ Erreur recherche réinscription ${id}:`, error);
      throw error;
    }
  }

  // Mettre à jour une réinscription
  static async update(id, updateData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const { statut, motif_reinscription } = updateData;

      const fields = [];
      const values = [];
      let paramCount = 1;

      if (statut !== undefined) {
        fields.push(`statut = $${paramCount}`);
        values.push(statut);
        paramCount++;
      }

      if (motif_reinscription !== undefined) {
        fields.push(`motif_reinscription = $${paramCount}`);
        values.push(motif_reinscription);
        paramCount++;
      }

      // Mettre à jour date_validation si statut devient "validee"
      if (statut === "validee") {
        fields.push(`date_validation = CURRENT_DATE`);
      }

      // Toujours mettre à jour updated_at
      fields.push(`updated_at = CURRENT_TIMESTAMP`);

      if (fields.length === 0) {
        throw new Error("Aucun champ à mettre à jour");
      }

      values.push(id);

      const query = `
        UPDATE reinscription 
        SET ${fields.join(", ")}
        WHERE id_reinscription = $${paramCount}
        RETURNING *
      `;

      const result = await client.query(query, values);
      await client.query("COMMIT");

      if (result.rows.length === 0) {
        return null;
      }

      console.log(`✅ Réinscription mise à jour: ${id}`);
      return result.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`❌ Erreur mise à jour réinscription ${id}:`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Valider une réinscription
  static async valider(id) {
    try {
      const updateData = {
        statut: "validee",
      };
      const result = await this.update(id, updateData);
      console.log(`✅ Réinscription validée: ${id}`);
      return result;
    } catch (error) {
      console.error(`❌ Erreur validation réinscription ${id}:`, error);
      throw error;
    }
  }

  // Refuser une réinscription
  static async refuser(id, motif) {
    try {
      const updateData = {
        statut: "refusee",
        motif_reinscription: motif,
      };
      const result = await this.update(id, updateData);
      console.log(`✅ Réinscription refusée: ${id}`);
      return result;
    } catch (error) {
      console.error(`❌ Erreur refus réinscription ${id}:`, error);
      throw error;
    }
  }

  // Annuler une réinscription
  static async annuler(id, motif = "") {
    try {
      const updateData = {
        statut: "annulee",
        motif_reinscription: motif,
      };
      const result = await this.update(id, updateData);
      console.log(`✅ Réinscription annulée: ${id}`);
      return result;
    } catch (error) {
      console.error(`❌ Erreur annulation réinscription ${id}:`, error);
      throw error;
    }
  }

  // Supprimer une réinscription
  static async delete(id) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const query = "DELETE FROM reinscription WHERE id_reinscription = $1";
      const result = await client.query(query, [id]);
      await client.query("COMMIT");
      console.log(`✅ Réinscription supprimée: ${id}`);
      return result.rowCount > 0;
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`❌ Erreur suppression réinscription ${id}:`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  // Rechercher des réinscriptions
  static async search(term) {
    try {
      const searchTerm = `%${term}%`;
      const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        f.type_formation
      FROM reinscription r
      LEFT JOIN apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON r.id_formation = f.id_formation
      WHERE 
        a.nom ILIKE $1 OR 
        a.prenom ILIKE $1 OR 
        f.metier ILIKE $1 OR
        r.id_reinscription ILIKE $1 OR
        r.statut ILIKE $1
      ORDER BY r.date_reinscription DESC
    `;
      const result = await pool.query(query, [searchTerm]);
      console.log(`🔍 ${result.rows.length} résultats pour "${term}"`);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur recherche réinscriptions:", error);
      throw error;
    }
  }

  // Statistiques des réinscriptions
  static async getStats() {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_reinscriptions,
          COUNT(CASE WHEN statut = 'validee' THEN 1 END) as validees,
          COUNT(CASE WHEN statut = 'en_attente' THEN 1 END) as en_attente,
          COUNT(CASE WHEN statut = 'refusee' THEN 1 END) as refusees,
          COUNT(CASE WHEN statut = 'annulee' THEN 1 END) as annulees,
          COUNT(DISTINCT id_apprenti) as apprentis_uniques,
          COUNT(DISTINCT id_formation) as formations_concernees,
          TO_CHAR(MIN(date_reinscription), 'DD/MM/YYYY') as premiere_reinscription,
          TO_CHAR(MAX(date_reinscription), 'DD/MM/YYYY') as derniere_reinscription,
          ROUND(AVG(CASE WHEN statut = 'validee' THEN 1 ELSE 0 END) * 100, 2) as taux_validation
        FROM reinscription
      `;
      const result = await pool.query(query);
      console.log("📊 Statistiques réinscriptions récupérées");
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur récupération stats réinscriptions:", error);
      throw error;
    }
  }

  // Obtenir les réinscriptions par statut
  static async findByStatut(statut) {
    try {
      const statutsValides = ["en_attente", "validee", "refusee", "annulee"];
      if (!statutsValides.includes(statut)) {
        throw new Error(`Statut invalide: ${statut}`);
      }
      const query = `
      SELECT 
        r.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        f.type_formation
      FROM reinscription r
      LEFT JOIN apprenti a ON r.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON r.id_formation = f.id_formation
      WHERE r.statut = $1
      ORDER BY r.date_reinscription DESC
    `;
      const result = await pool.query(query, [statut]);
      console.log(
        `📋 ${result.rows.length} réinscriptions avec statut: ${statut}`
      );
      return result.rows;
    } catch (error) {
      console.error(`❌ Erreur récupération réinscriptions ${statut}:`, error);
      throw error;
    }
  }

  // Tester la connexion à la table
  static async testConnection() {
    try {
      const query = "SELECT COUNT(*) as count FROM reinscription";
      const result = await pool.query(query);
      console.log("✅ Connexion table reinscription: OK");
      return {
        connected: true,
        count: parseInt(result.rows[0].count),
      };
    } catch (error) {
      console.error("❌ Connexion table reinscription: ERREUR", error);
      return {
        connected: false,
        error: error.message,
      };
    }
  }
}

module.exports = Reinscription;
