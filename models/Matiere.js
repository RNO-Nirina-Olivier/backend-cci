const pool = require("../config/database");

class Matiere {
  static async create(matiere) {
    const {
      id_matiere,
      nom_matiere,
      coefficient,
      description,
      id_formation,
    } = matiere;

    let finalId = id_matiere;
    if (!finalId) {
      const lastMatiere = await pool.query(
        "SELECT id_matiere FROM matiere WHERE id_matiere LIKE 'MAT-%' ORDER BY id_matiere DESC LIMIT 1"
      );

      finalId = "MAT-001";
      if (lastMatiere.rows.length > 0) {
        const lastId = lastMatiere.rows[0].id_matiere;
        const lastNumber = parseInt(lastId.split("-")[1]) || 0;
        finalId = `MAT-${(lastNumber + 1).toString().padStart(3, "0")}`;
      }
    }

    const query = `
      INSERT INTO matiere (id_matiere, nom_matiere, coefficient, description, id_formation) 
      VALUES ($1, $2, $3, $4, $5) RETURNING *
    `;
    const values = [
      finalId,
      nom_matiere,
      coefficient,
      description,
      id_formation,
    ];

    console.log("✅ Création matière avec ID:", finalId);
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async findAll() {
    const query = `
      SELECT 
        m.*,
        f.metier as formation_metier,
        f.type_formation
        -- Supprimé: form.nom as formateur_nom, form.prenom as formateur_prenom, form.specialite as formateur_specialite
      FROM matiere m
      JOIN formation f ON m.id_formation = f.id_formation
      -- Supprimé: LEFT JOIN formateur form ON m.id_formateur = form.id_formateur
      ORDER BY m.nom_matiere
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async findById(id) {
    const query = `
      SELECT 
        m.*,
        f.metier as formation_metier,
        f.type_formation
        -- Supprimé: form.nom as formateur_nom, form.prenom as formateur_prenom, form.specialite as formateur_specialite
      FROM matiere m
      JOIN formation f ON m.id_formation = f.id_formation
      -- Supprimé: LEFT JOIN formateur form ON m.id_formateur = form.id_formateur
      WHERE m.id_matiere = $1
    `;
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findByFormation(id_formation) {
    const query = `
      SELECT 
        m.*
        -- Supprimé: form.nom as formateur_nom, form.prenom as formateur_prenom
      FROM matiere m
      -- Supprimé: LEFT JOIN formateur form ON m.id_formateur = form.id_formateur
      WHERE m.id_formation = $1
      ORDER BY m.coefficient DESC, m.nom_matiere
    `;
    const result = await pool.query(query, [id_formation]);
    return result.rows;
  }



  static async update(id, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);

    if (fields.length === 0) {
      throw new Error("Aucun champ à mettre à jour");
    }

    const setClause = fields
      .map((field, index) => `${field} = $${index + 1}`)
      .join(", ");

    const query = `UPDATE matiere SET ${setClause} WHERE id_matiere = $${
      fields.length + 1
    } RETURNING *`;
    const result = await pool.query(query, [...values, id]);
    return result.rows[0];
  }

  static async delete(id) {
    const query =
      "DELETE FROM matiere WHERE id_matiere = $1 RETURNING id_matiere";
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async getNotes(id_matiere) {
    const query = `
      SELECT 
        n.*,
        a.nom as apprenti_nom,
        a.prenom as apprenti_prenom
      FROM note n
      JOIN apprenti a ON n.id_apprenti = a.id_apprenti
      WHERE n.id_matiere = $1
      ORDER BY a.nom, a.prenom
    `;
    const result = await pool.query(query, [id_matiere]);
    return result.rows;
  }

  static async getStatistiquesNotes(id_matiere) {
    const query = `
      SELECT 
        COUNT(*) as total_notes,
        AVG(n.moyenne) as moyenne_generale,
        MIN(n.moyenne) as note_minimale,
        MAX(n.moyenne) as note_maximale,
        COUNT(CASE WHEN n.moyenne >= 10 THEN 1 END) as reussites,
        COUNT(CASE WHEN n.moyenne < 10 THEN 1 END) as echecs
      FROM note n
      WHERE n.id_matiere = $1 AND n.moyenne IS NOT NULL
    `;
    const result = await pool.query(query, [id_matiere]);
    return result.rows[0];
  }

  static async search(searchTerm) {
    const query = `
      SELECT 
        m.*,
        f.metier as formation_metier
        -- Supprimé: form.nom as formateur_nom, form.prenom as formateur_prenom
      FROM matiere m
      JOIN formation f ON m.id_formation = f.id_formation
      -- Supprimé: LEFT JOIN formateur form ON m.id_formateur = form.id_formateur
      WHERE m.nom_matiere ILIKE $1 
         OR f.metier ILIKE $1
         -- Supprimé: OR form.nom ILIKE $1 OR form.prenom ILIKE $1
      ORDER BY m.nom_matiere
    `;
    const result = await pool.query(query, [`%${searchTerm}%`]);
    return result.rows;
  }

  static async checkNomExists(nom_matiere, id_formation, excludeId = null) {
    let query =
      "SELECT id_matiere FROM matiere WHERE nom_matiere = $1 AND id_formation = $2";
    let params = [nom_matiere, id_formation];

    if (excludeId) {
      query += " AND id_matiere != $3";
      params.push(excludeId);
    }

    const result = await pool.query(query, params);
    return result.rows.length > 0;
  }
}

module.exports = Matiere;