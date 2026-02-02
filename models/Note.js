const db = require("../config/database");

const Note = {
  // Créer une note théorique
  create: async (noteData) => {
    const { id_note, id_apprenti, id_matiere, note_theorique } = noteData;
    
    // Validation de la note
    if (note_theorique !== null && (note_theorique < 0 || note_theorique > 20)) {
      throw new Error("La note théorique doit être entre 0 et 20");
    }

    // Vérifier que l'apprenti est inscrit (admis) et réinscrit (validee)
    const verificationQuery = `
      SELECT 
        i.id_inscription,
        r.id_reinscription,
        m.id_formation
      FROM Matiere m
      JOIN Inscription i ON m.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = i.id_apprenti 
        AND r.id_formation = i.id_formation
      WHERE m.id_matiere = $1 
        AND i.id_apprenti = $2 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;

    const verificationResult = await db.query(verificationQuery, [id_matiere, id_apprenti]);

    if (verificationResult.rows.length === 0) {
      throw new Error("L'apprenti n'est pas inscrit (admis) et réinscrit (validee) dans la formation de cette matière");
    }

    const query = `
      INSERT INTO Note (id_note, id_apprenti, id_matiere, note_theorique)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    const values = [id_note, id_apprenti, id_matiere, note_theorique];
    const result = await db.query(query, values);
    return result.rows[0];
  },

  // Récupérer toutes les notes théoriques
  findAll: async () => {
    const query = `
      SELECT 
        n.id_note,
        n.id_apprenti,
        n.id_matiere,
        n.note_theorique,
        n.moyenne,
        n.date_creation,
        a.prenom as apprentice_first_name, 
        a.nom as apprentice_last_name,
        a.email,
        m.nom_matiere as subject_name,
        m.coefficient,
        m.description as subject_description,
        f.id_formation as id_training,
        f.metier as training_metier,
        f.type_formation as training_type,
        i.id_inscription,
        r.id_reinscription
      FROM Note n
      JOIN Apprenti a ON n.id_apprenti = a.id_apprenti
      JOIN Matiere m ON n.id_matiere = m.id_matiere
      JOIN Formation f ON m.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE i.statut = 'admis' 
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY a.nom, a.prenom, m.nom_matiere
    `;
    const result = await db.query(query);
    return result.rows;
  },

  // Récupérer les notes théoriques par apprenti
  findByApprentice: async (id_apprenti) => {
    const query = `
      SELECT 
        n.id_note,
        n.id_apprenti,
        n.id_matiere,
        n.note_theorique,
        n.moyenne,
        n.date_creation,
        a.prenom as apprentice_first_name,
        a.nom as apprentice_last_name,
        m.nom_matiere as subject_name,
        m.coefficient,
        m.description as subject_description,
        f.type_formation as training_type,
        i.id_inscription,
        r.id_reinscription
      FROM Note n
      JOIN Apprenti a ON n.id_apprenti = a.id_apprenti
      JOIN Matiere m ON n.id_matiere = m.id_matiere
      JOIN Formation f ON m.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE n.id_apprenti = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;
    const result = await db.query(query, [id_apprenti]);
    return result.rows;
  },

  // Récupérer les notes théoriques par matière
  findBySubject: async (id_matiere) => {
    const query = `
      SELECT 
        n.*, 
        a.prenom as apprentice_first_name,
        a.nom as apprentice_last_name,
        a.email,
        m.nom_matiere,
        m.coefficient,
        f.metier as formation_metier,
        i.id_inscription,
        r.id_reinscription
      FROM Note n
      JOIN Apprenti a ON n.id_apprenti = a.id_apprenti
      JOIN Matiere m ON n.id_matiere = m.id_matiere
      JOIN Formation f ON m.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE n.id_matiere = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;
    const result = await db.query(query, [id_matiere]);
    return result.rows;
  },

  // Récupérer une note spécifique par ID
  findById: async (id_note) => {
    const query = `
      SELECT 
        n.*,
        a.prenom as apprentice_first_name,
        a.nom as apprentice_last_name,
        a.email,
        m.nom_matiere,
        m.coefficient,
        f.metier as formation_metier,
        f.type_formation,
        i.id_inscription,
        r.id_reinscription
      FROM Note n
      JOIN Apprenti a ON n.id_apprenti = a.id_apprenti
      JOIN Matiere m ON n.id_matiere = m.id_matiere
      JOIN Formation f ON m.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE n.id_note = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;
    const result = await db.query(query, [id_note]);
    return result.rows[0];
  },

  // Mettre à jour une note théorique
  update: async (id, noteData) => {
    const { note_theorique } = noteData;
    
    if (note_theorique !== null && (note_theorique < 0 || note_theorique > 20)) {
      throw new Error("La note théorique doit être entre 0 et 20");
    }

    const query = `
      UPDATE Note 
      SET note_theorique = $1
      WHERE id_note = $2
      RETURNING *
    `;
    const values = [note_theorique, id];
    const result = await db.query(query, values);
    return result.rows[0];
  },

  // Supprimer une note théorique
  delete: async (id) => {
    const query = "DELETE FROM Note WHERE id_note = $1";
    const result = await db.query(query, [id]);
    return result.rowCount > 0;
  },

  // Calculer la moyenne d'un apprenti
  calculateAverage: async (id_apprenti) => {
    const query = `
      SELECT 
        AVG(n.note_theorique * m.coefficient) / AVG(m.coefficient) as moyenne_generale,
        COUNT(n.id_note) as nombre_notes
      FROM Note n
      JOIN Matiere m ON n.id_matiere = m.id_matiere
      JOIN Formation f ON m.id_formation = f.id_formation
      JOIN Inscription i ON n.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = i.id_apprenti 
        AND r.id_formation = i.id_formation
      WHERE n.id_apprenti = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;
    const result = await db.query(query, [id_apprenti]);
    return result.rows[0];
  }
};

module.exports = Note;