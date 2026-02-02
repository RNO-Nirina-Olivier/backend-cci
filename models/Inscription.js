const pool = require("../config/database");

class Inscription {
  // ✅ CRÉER une nouvelle inscription
  static async create(inscriptionData) {
    try {
      const {
        id_apprenti,
        id_formation,
        date_inscription = new Date(),
        statut = "en_attente",
      } = inscriptionData;

      console.log(
        "📝 Données reçues pour création inscription:",
        inscriptionData
      );

      // Validation des champs obligatoires
      if (!id_apprenti || !id_formation) {
        throw new Error("id_apprenti et id_formation sont obligatoires");
      }

      // Générer le prochain ID au format INSC-001
      const nextId = await this.getNextInscriptionId();

      const query = `
        INSERT INTO inscription (id_inscription, id_apprenti, id_formation, date_inscription, statut) 
        VALUES ($1, $2, $3, $4, $5) 
        RETURNING *
      `;

      const values = [
        nextId,
        id_apprenti,
        id_formation,
        date_inscription,
        statut,
      ];

      console.log("📝 Exécution query:", query);
      console.log("📝 Valeurs:", values);

      const result = await pool.query(query, values);
      console.log("✅ Inscription créée avec succès:", result.rows[0]);

      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Inscription.create:", error);
      throw error;
    }
  }

  // ✅ MÉTHODE POUR GÉNÉRER L'ID SUIVANT
  static async getNextInscriptionId() {
    try {
      // Récupérer le dernier ID d'inscription
      const query = `
        SELECT id_inscription FROM inscription 
        WHERE id_inscription LIKE 'INSC-%'
        ORDER BY id_inscription DESC 
        LIMIT 1
      `;

      const result = await pool.query(query);

      if (result.rows.length === 0) {
        // Première inscription
        return "INSC-001";
      }

      // Extraire le numéro du dernier ID
      const lastId = result.rows[0].id_inscription;
      const lastNumber = parseInt(lastId.split("-")[1]) || 0;

      // Générer le prochain numéro
      const nextNumber = lastNumber + 1;
      const nextId = `INSC-${nextNumber.toString().padStart(3, "0")}`;

      console.log(`🔢 Génération ID: ${lastId} -> ${nextId}`);

      return nextId;
    } catch (error) {
      console.error("❌ Erreur génération ID inscription:", error);
      // Fallback en cas d'erreur
      return `INSC-${Date.now().toString().slice(-3)}`;
    }
  }

  static async findAll() {
    try {
      const query = `
        SELECT 
          i.*, 
          a.nom, 
          a.prenom, 
          a.email,
          f.metier as nom_formation,
          f.type_formation,
          f.date_debut,
          f.date_fin
        FROM inscription i
        JOIN apprenti a ON i.id_apprenti = a.id_apprenti
        JOIN formation f ON i.id_formation = f.id_formation
        ORDER BY i.date_inscription ASC
      `;

      const result = await pool.query(query);
      console.log(`✅ ${result.rows.length} inscriptions trouvées`);

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.findAll:", error);
      throw error;
    }
  }

  // ✅ RÉCUPÉRER une inscription par ID
  static async findById(id) {
    try {
      const query = `
        SELECT 
          i.*, 
          a.nom, 
          a.prenom, 
          a.email,
          a.telephone,
          a.date_naissance,
          f.metier as nom_formation,
          f.type_formation,
          f.date_debut,
          f.date_fin,
          f.description,
          f.lieu_theorique
        FROM inscription i
        JOIN apprenti a ON i.id_apprenti = a.id_apprenti
        JOIN formation f ON i.id_formation = f.id_formation
        WHERE i.id_inscription = $1
      `;

      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        console.log(`⚠️ Aucune inscription trouvée avec l'ID: ${id}`);
        return null;
      }

      console.log(`✅ Inscription trouvée: ${id}`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Inscription.findById:", error);
      throw error;
    }
  }

  // ✅ RÉCUPÉRER les inscriptions d'un apprenti
  static async findByApprenti(id_apprenti) {
    try {
      const query = `
        SELECT 
          i.*, 
          f.metier as nom_formation,
          f.type_formation,
          f.date_debut,
          f.date_fin,
          f.lieu_theorique
        FROM inscription i
        JOIN formation f ON i.id_formation = f.id_formation
        WHERE i.id_apprenti = $1
        ORDER BY i.date_inscription DESC
      `;

      const result = await pool.query(query, [id_apprenti]);
      console.log(
        `✅ ${result.rows.length} inscriptions trouvées pour l'apprenti ${id_apprenti}`
      );

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.findByApprenti:", error);
      throw error;
    }
  }

  // ✅ RÉCUPÉRER les inscriptions par formation
  static async findByFormation(id_formation) {
    try {
      const query = `
        SELECT 
          i.*, 
          a.nom, 
          a.prenom, 
          a.email,
          a.telephone
        FROM inscription i
        JOIN apprenti a ON i.id_apprenti = a.id_apprenti
        WHERE i.id_formation = $1
        ORDER BY i.date_inscription DESC
      `;

      const result = await pool.query(query, [id_formation]);
      console.log(
        `✅ ${result.rows.length} inscriptions trouvées pour la formation ${id_formation}`
      );

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.findByFormation:", error);
      throw error;
    }
  }

  // ✅ METTRE À JOUR le statut d'une inscription
  static async updateStatut(id, statut) {
    try {
      const statutsValides = ["en_attente", "admis", "refuse", "liste_attente"];

      if (!statutsValides.includes(statut)) {
        throw new Error(
          `Statut invalide. Statuts valides: ${statutsValides.join(", ")}`
        );
      }

      const query = `
        UPDATE inscription 
        SET statut = $1 
        WHERE id_inscription = $2 
        RETURNING *
      `;

      const result = await pool.query(query, [statut, id]);

      if (result.rows.length === 0) {
        console.log(`⚠️ Aucune inscription trouvée avec l'ID: ${id}`);
        return null;
      }

      console.log(`✅ Statut de l'inscription ${id} mis à jour: ${statut}`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Inscription.updateStatut:", error);
      throw error;
    }
  }

  // ✅ METTRE À JOUR une inscription complète
  static async update(id, updates) {
    try {
      const { id_apprenti, id_formation, date_inscription, statut } = updates;

      const query = `
        UPDATE inscription 
        SET id_apprenti = $1, id_formation = $2, date_inscription = $3, statut = $4
        WHERE id_inscription = $5 
        RETURNING *
      `;

      const result = await pool.query(query, [
        id_apprenti,
        id_formation,
        date_inscription,
        statut,
        id,
      ]);

      if (result.rows.length === 0) {
        console.log(`⚠️ Aucune inscription trouvée avec l'ID: ${id}`);
        return null;
      }

      console.log(`✅ Inscription ${id} mise à jour`);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Inscription.update:", error);
      throw error;
    }
  }

  // ✅ SUPPRIMER une inscription
  static async delete(id) {
    try {
      const query =
        "DELETE FROM inscription WHERE id_inscription = $1 RETURNING *";
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        console.log(`⚠️ Aucune inscription trouvée avec l'ID: ${id}`);
        return false;
      }

      console.log(`✅ Inscription ${id} supprimée`);
      return true;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.delete:", error);
      throw error;
    }
  }

  // ✅ VÉRIFIER si un apprenti est déjà inscrit à une formation
  static async checkExistingInscription(id_apprenti, id_formation) {
    try {
      const query = `
        SELECT * FROM inscription 
        WHERE id_apprenti = $1 AND id_formation = $2
      `;

      const result = await pool.query(query, [id_apprenti, id_formation]);
      return result.rows.length > 0;
    } catch (error) {
      console.error(
        "❌ Erreur dans Inscription.checkExistingInscription:",
        error
      );
      throw error;
    }
  }

  // ✅ RECHERCHER des inscriptions
  static async search(term) {
    try {
      const query = `
        SELECT 
          i.*, 
          a.nom, 
          a.prenom, 
          a.email,
          f.metier as nom_formation
        FROM inscription i
        JOIN apprenti a ON i.id_apprenti = a.id_apprenti
        JOIN formation f ON i.id_formation = f.id_formation
        WHERE 
          a.nom ILIKE $1 OR 
          a.prenom ILIKE $1 OR 
          a.email ILIKE $1 OR
          f.metier ILIKE $1 OR
          i.id_inscription ILIKE $1
        ORDER BY i.date_inscription DESC
      `;

      const result = await pool.query(query, [`%${term}%`]);
      console.log(`🔍 ${result.rows.length} résultats trouvés pour: ${term}`);

      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.search:", error);
      throw error;
    }
  }

  // ✅ STATISTIQUES des inscriptions
  static async getStats() {
    try {
      const query = `
        SELECT 
          statut,
          COUNT(*) as count,
          ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM inscription), 2) as percentage
        FROM inscription 
        GROUP BY statut
        ORDER BY count DESC
      `;

      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Inscription.getStats:", error);
      throw error;
    }
  }

  // ✅ TEST de connexion
  static async testConnection() {
    try {
      const result = await pool.query("SELECT 1 as test");
      return true;
    } catch (error) {
      console.error("❌ Erreur test connexion inscription:", error);
      return false;
    }
  }
}

module.exports = Inscription;
