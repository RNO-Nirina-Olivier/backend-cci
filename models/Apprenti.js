const pool = require("../config/database");

class Apprenti {
  static async create(apprenti) {
    const {
      id_apprenti,
      nom,
      prenom,
      date_naissance,
      sexe,
      adresse,
      telephone,
      email,
      niveau_etude,
      situation_professionnelle,
    } = apprenti;

    const query = `
      INSERT INTO apprenti (
        id_apprenti, nom, prenom, date_naissance, sexe, adresse, 
        telephone, email, niveau_etude, situation_professionnelle
      ) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) 
      RETURNING *
    `;

    const values = [
      id_apprenti,
      nom,
      prenom,
      date_naissance,
      sexe,
      adresse,
      telephone,
      email,
      niveau_etude,
      situation_professionnelle,
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async findByEmail(email) {
    const query = "SELECT * FROM apprenti WHERE email = $1";
    const result = await pool.query(query, [email]);
    return result.rows[0];
  }

  static async findById(id) {
    const query = "SELECT * FROM apprenti WHERE id_apprenti = $1";
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findAll() {
    const query = `
      SELECT *, 
             EXTRACT(YEAR FROM AGE(CURRENT_DATE, date_naissance)) as age
      FROM apprenti 
      ORDER BY nom, prenom
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async update(id, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields
      .map((field, index) => `${field} = $${index + 1}`)
      .join(", ");

    const query = `
      UPDATE apprenti 
      SET ${setClause} 
      WHERE id_apprenti = $${fields.length + 1} 
      RETURNING *
    `;

    const result = await pool.query(query, [...values, id]);
    return result.rows[0];
  }

  static async delete(id) {
    const query = "DELETE FROM apprenti WHERE id_apprenti = $1";
    await pool.query(query, [id]);
  }

  static async countByStatut() {
    const query = `
      SELECT statut, COUNT(*) as count 
      FROM apprenti 
      GROUP BY statut
    `;
    const result = await pool.query(query);
    return result.rows;
  }

  static async findByStatut(statut) {
    const query =
      "SELECT * FROM apprenti WHERE statut = $1 ORDER BY nom, prenom";
    const result = await pool.query(query, [statut]);
    return result.rows;
  }

  static async searchApprentis(searchTerm) {
    const query = `
      SELECT * FROM apprenti 
      WHERE 
        nom ILIKE $1 OR 
        prenom ILIKE $1 OR 
        email ILIKE $1 OR 
        id_apprenti ILIKE $1
      ORDER BY nom, prenom
    `;
    const result = await pool.query(query, [`%${searchTerm}%`]);
    return result.rows;
  }
}

module.exports = Apprenti;
