const pool = require("../config/database");

class Formation {
  static async findAll() {
    try {
      const query = `
        SELECT 
          f.*,
          (f.date_fin - f.date_debut) as duree_totale
        FROM formation f
        ORDER BY f.date_debut DESC, f.metier
      `;
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      throw new Error(
        `Erreur lors de la récupération des formations: ${error.message}`
      );
    }
  }

  static async findById(id) {
    try {
      const query = `
        SELECT 
          f.*,
          (f.date_fin - f.date_debut) as duree_totale
        FROM formation f
        WHERE f.id_formation = $1
      `;
      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        return null;
      }
      return result.rows[0];
    } catch (error) {
      throw new Error(
        `Erreur lors de la récupération de la formation: ${error.message}`
      );
    }
  }

  static async create(formationData) {
    const {
      id_formation,
      metier,
      type_formation,
      description,
      date_debut,
      date_fin,
      lieu_theorique,
    } = formationData;

    try {
      const existingFormation = await pool.query(
        "SELECT id_formation FROM formation WHERE id_formation = $1",
        [id_formation]
      );

      if (existingFormation.rows.length > 0) {
        throw new Error("Une formation avec cet ID existe déjà");
      }

      const query = `
        INSERT INTO formation (
          id_formation, metier, type_formation, description, date_debut, date_fin,
          lieu_theorique
        ) 
        VALUES ($1, $2, $3, $4, $5, $6, $7) 
        RETURNING *
      `;

      const values = [
        id_formation,
        metier,
        type_formation,
        description,
        date_debut,
        date_fin,
        lieu_theorique,
      ];

      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      throw new Error(
        `Erreur lors de la création de la formation: ${error.message}`
      );
    }
  }

  static async update(id, updates) {
    try {
      const existingFormation = await pool.query(
        "SELECT * FROM formation WHERE id_formation = $1",
        [id]
      );

      if (existingFormation.rows.length === 0) {
        return null;
      }

      const setClauses = [];
      const values = [];
      let paramCount = 1;

      Object.keys(updates).forEach((key) => {
        if (
          key !== "id_formation" &&
          [
            "metier",
            "type_formation",
            "description",
            "date_debut",
            "date_fin",
            "lieu_theorique",
          ].includes(key)
        ) {
          setClauses.push(`${key} = $${paramCount}`);
          values.push(updates[key]);
          paramCount++;
        }
      });

      if (setClauses.length === 0) {
        throw new Error("Aucune donnée à mettre à jour");
      }

      values.push(id);

      const query = `
        UPDATE formation 
        SET ${setClauses.join(", ")} 
        WHERE id_formation = $${paramCount} 
        RETURNING *
      `;

      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error) {
      throw new Error(
        `Erreur lors de la mise à jour de la formation: ${error.message}`
      );
    }
  }

  static async delete(id) {
    try {
      const existingFormation = await pool.query(
        "SELECT * FROM formation WHERE id_formation = $1",
        [id]
      );

      if (existingFormation.rows.length === 0) {
        return null;
      }

      const result = await pool.query(
        "DELETE FROM formation WHERE id_formation = $1 RETURNING *",
        [id]
      );

      return result.rows[0];
    } catch (error) {
      throw new Error(
        `Erreur lors de la suppression de la formation: ${error.message}`
      );
    }
  }

  static async search(searchTerm, type, metier) {
    try {
      let query = `
        SELECT 
          f.*,
          (f.date_fin - f.date_debut) as duree_totale
        FROM formation f
        WHERE 1=1
      `;
      const values = [];
      let paramCount = 1;

      if (searchTerm) {
        query += ` AND (f.metier ILIKE $${paramCount} OR f.description ILIKE $${paramCount} OR f.lieu_theorique ILIKE $${paramCount})`;
        values.push(`%${searchTerm}%`);
        paramCount++;
      }

      if (type) {
        query += ` AND f.type_formation = $${paramCount}`;
        values.push(type);
        paramCount++;
      }

      if (metier) {
        query += ` AND f.metier ILIKE $${paramCount}`;
        values.push(`%${metier}%`);
        paramCount++;
      }

      query += ` ORDER BY f.date_debut DESC`;

      const result = await pool.query(query, values);
      return result.rows;
    } catch (error) {
      throw new Error(
        `Erreur lors de la recherche des formations: ${error.message}`
      );
    }
  }

  static async checkIdExists(id) {
    try {
      const result = await pool.query(
        "SELECT EXISTS(SELECT 1 FROM formation WHERE id_formation = $1) as exists",
        [id]
      );
      return result.rows[0].exists;
    } catch (error) {
      throw new Error(
        `Erreur lors de la vérification de l'ID: ${error.message}`
      );
    }
  }

  static async getStats() {
    try {
      const query = `
        SELECT 
          COUNT(*) as total_formations,
          COUNT(CASE WHEN date_debut > CURRENT_DATE THEN 1 END) as formations_futures,
          COUNT(CASE WHEN date_debut <= CURRENT_DATE AND date_fin >= CURRENT_DATE THEN 1 END) as formations_en_cours,
          COUNT(CASE WHEN date_fin < CURRENT_DATE THEN 1 END) as formations_terminees
        FROM formation
      `;
      const result = await pool.query(query);
      return result.rows[0];
    } catch (error) {
      throw new Error(
        `Erreur lors de la récupération des statistiques: ${error.message}`
      );
    }
  }
}

module.exports = Formation;
