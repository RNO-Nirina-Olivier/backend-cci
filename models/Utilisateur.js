const pool = require("../config/database");

class Utilisateur {
  static async create(utilisateur) {
    const { username, mot_de_passe, email, telephone } = utilisateur; // ❌ Nesorina 'role'
    const query = `
      INSERT INTO utilisateur (username, mot_de_passe, email, telephone) 
      VALUES ($1, $2, $3, $4) RETURNING *
    `;
    const values = [username, mot_de_passe, email, telephone]; // ❌ Nesorina 'role'
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async findByUsername(username) {
    const query = "SELECT * FROM utilisateur WHERE username = $1";
    const result = await pool.query(query, [username]);
    return result.rows[0];
  }

  static async findById(id) {
    const query = "SELECT * FROM utilisateur WHERE id_user = $1";
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async update(id, updates) {
    const fields = Object.keys(updates);
    const values = Object.values(updates);
    const setClause = fields
      .map((field, index) => `${field} = $${index + 1}`)
      .join(", ");

    const query = `UPDATE utilisateur SET ${setClause} WHERE id_user = $${
      fields.length + 1
    } RETURNING *`;
    const result = await pool.query(query, [...values, id]);
    return result.rows[0];
  }

  static async delete(id) {
    const query = "DELETE FROM utilisateur WHERE id_user = $1";
    await pool.query(query, [id]);
  }
}

module.exports = Utilisateur;
