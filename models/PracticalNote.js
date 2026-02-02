const db = require("../config/database");

const PracticalNote = {
  create: async (noteData) => {
    const {
      id_note_pratique,
      id_apprenti,
      id_formation,
      note_pratique,
      type_note = "Stage"
    } = noteData;
  
    console.log('🔍 Création note pratique avec données:', noteData);
    
    // CORRECTION: Vérifier que id_formation est bien présent
    if (!id_formation) {
      throw new Error("L'ID de formation est requis pour une note pratique");
    }

    try {
      // Validation 1: Vérifier que la formation existe et est de type professionnel_dual
      const formationCheck = await db.query(
        "SELECT type_formation FROM Formation WHERE id_formation = $1",
        [id_formation]
      );

      if (formationCheck.rows.length === 0) {
        throw new Error(`Formation non trouvée: ${id_formation}`);
      }

      const formationType = formationCheck.rows[0].type_formation;
      if (formationType !== "professionnel_dual") {
        throw new Error(
          `Les notes pratiques ne sont autorisées que pour les formations professionnel_dual. Type actuel: ${formationType}`
        );
      }

      // Validation 2: Vérifier l'inscription (admis) ET la réinscription (validee)
      const inscriptionCheck = await db.query(
        `SELECT 
          i.id_inscription,
          r.id_reinscription
        FROM Inscription i 
        LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
          AND r.id_apprenti = i.id_apprenti 
          AND r.id_formation = i.id_formation
        WHERE i.id_apprenti = $1 
          AND i.id_formation = $2 
          AND i.statut = 'admis'
          AND (r.statut = 'validee' OR r.statut IS NULL)`,
        [id_apprenti, id_formation]
      );

      if (inscriptionCheck.rows.length === 0) {
        throw new Error(
          `Aucune inscription (admis) et réinscription (validee) trouvée pour l'apprenti ${id_apprenti} dans la formation ${id_formation}`
        );
      }

      // Validation 3: Vérifier la plage de la note
      if (note_pratique !== null && (note_pratique < 0 || note_pratique > 20)) {
        throw new Error("La note pratique doit être entre 0 et 20");
      }

      // VÉRIFIER SI UNE NOTE EXISTE DÉJÀ
      const existingNoteCheck = await db.query(
        "SELECT id_note_pratique FROM NotePratique WHERE id_apprenti = $1 AND id_formation = $2",
        [id_apprenti, id_formation]
      );

      let result;
      
      if (existingNoteCheck.rows.length > 0) {
        // METTRE À JOUR la note existante
        const existingId = existingNoteCheck.rows[0].id_note_pratique;
        const updateQuery = `
          UPDATE NotePratique 
          SET note_pratique = $1, type_note = $2, date_creation = CURRENT_TIMESTAMP
          WHERE id_note_pratique = $3
          RETURNING *
        `;
        result = await db.query(updateQuery, [note_pratique, type_note, existingId]);
      } else {
        // CRÉER une nouvelle note
        const finalId = id_note_pratique || `PRATIQUE-${Date.now()}`;
        const insertQuery = `
          INSERT INTO NotePratique (id_note_pratique, id_apprenti, id_formation, note_pratique, type_note)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `;
        result = await db.query(insertQuery, [finalId, id_apprenti, id_formation, note_pratique, type_note]);
      }

      console.log('✅ Note pratique créée/mise à jour:', result.rows[0]);
      return result.rows[0];
    } catch (error) {
      console.error("Error in PracticalNote.create:", error.message);
      throw error;
    }
  },

  // Récupérer toutes les notes pratiques - CORRIGÉE
  findAll: async () => {
    const query = `
      SELECT 
        np.id_note_pratique,
        np.id_apprenti,
        np.id_formation as id_formation,  -- CORRECTION: Garder le même nom
        np.note_pratique as note_pratique,
        np.type_note,
        np.date_creation,
        a.prenom as apprenti_prenom, 
        a.nom as apprenti_nom,
        a.email,
        f.metier as formation_metier,
        f.type_formation as type_formation,
        f.description as formation_description,
        i.id_inscription,
        r.id_reinscription
      FROM NotePratique np
      JOIN Apprenti a ON np.id_apprenti = a.id_apprenti
      JOIN Formation f ON np.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE i.statut = 'admis' 
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY a.nom, a.prenom, f.metier
    `;
    
    console.log('🔍 Exécution requête findAll PracticalNote');
    const result = await db.query(query);
    console.log('✅ Résultat findAll:', result.rows.length, 'notes trouvées');
    return result.rows;
  },

  // Récupérer les notes pratiques par apprenti
  findByApprentice: async (id_apprenti) => {
    const query = `
      SELECT 
        np.*,
        a.prenom as apprenti_prenom,
        a.nom as apprenti_nom,
        a.email,
        f.metier as formation_metier,
        f.type_formation as type_formation,
        f.description as formation_description,
        i.id_inscription,
        r.id_reinscription
      FROM NotePratique np
      JOIN Apprenti a ON np.id_apprenti = a.id_apprenti
      JOIN Formation f ON np.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE np.id_apprenti = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY f.metier, np.date_creation DESC
    `;
    const result = await db.query(query, [id_apprenti]);
    return result.rows;
  },

  // Récupérer les notes pratiques par formation
  findByFormation: async (id_formation) => {
    const query = `
      SELECT 
        np.*,
        a.prenom as apprenti_prenom,
        a.nom as apprenti_nom,
        a.email,
        a.telephone,
        f.metier as formation_metier,
        f.type_formation as type_formation,
        i.id_inscription,
        r.id_reinscription
      FROM NotePratique np
      JOIN Apprenti a ON np.id_apprenti = a.id_apprenti
      JOIN Formation f ON np.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE np.id_formation = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY a.nom, a.prenom
    `;
    const result = await db.query(query, [id_formation]);
    return result.rows;
  },

  // Récupérer une note pratique spécifique par ID
  findById: async (id_note_pratique) => {
    const query = `
      SELECT 
        np.*,
        a.prenom as apprenti_prenom,
        a.nom as apprenti_nom,
        a.email,
        a.telephone,
        a.date_naissance,
        f.metier as formation_metier,
        f.type_formation as type_formation,
        f.description as formation_description,
        i.id_inscription,
        r.id_reinscription
      FROM NotePratique np
      JOIN Apprenti a ON np.id_apprenti = a.id_apprenti
      JOIN Formation f ON np.id_formation = f.id_formation
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti AND f.id_formation = i.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE np.id_note_pratique = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
    `;
    const result = await db.query(query, [id_note_pratique]);
    return result.rows[0];
  },

  // Mettre à jour une note pratique
  update: async (id, noteData) => {
    const { note_pratique, type_note } = noteData;
    
    if (note_pratique !== null && (note_pratique < 0 || note_pratique > 20)) {
      throw new Error("La note pratique doit être entre 0 et 20");
    }

    const query = `
      UPDATE NotePratique 
      SET note_pratique = $1, type_note = $2
      WHERE id_note_pratique = $3
      RETURNING *
    `;
    const values = [note_pratique, type_note, id];
    const result = await db.query(query, values);
    return result.rows[0];
  },

  // Supprimer une note pratique
  delete: async (id) => {
    const query = "DELETE FROM NotePratique WHERE id_note_pratique = $1";
    const result = await db.query(query, [id]);
    return result.rowCount > 0;
  },

  // Vérifier si une note pratique existe déjà pour un apprenti dans une formation
  exists: async (id_apprenti, id_formation) => {
    const query = `
      SELECT id_note_pratique 
      FROM NotePratique 
      WHERE id_apprenti = $1 AND id_formation = $2
    `;
    const result = await db.query(query, [id_apprenti, id_formation]);
    return result.rows.length > 0;
  },

  // Calculer la moyenne des notes pratiques pour une formation
  getAverageByFormation: async (id_formation) => {
    const query = `
      SELECT 
        AVG(note_pratique) as moyenne_pratique,
        COUNT(*) as nombre_notes
      FROM NotePratique 
      WHERE id_formation = $1 AND note_pratique IS NOT NULL
    `;
    const result = await db.query(query, [id_formation]);
    return result.rows[0];
  }
};

module.exports = PracticalNote;