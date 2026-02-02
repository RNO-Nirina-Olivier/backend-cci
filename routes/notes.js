const express = require("express");
const router = express.Router();
const Note = require("../models/Note");
const PracticalNote = require("../models/PracticalNote");
const db = require("../config/database");

// === ROUTES POUR NOTES THÉORIQUES ===

// GET toutes les notes théoriques
router.get("/theoretical", async (req, res) => {
  try {
    const notes = await Note.findAll();
    res.json({ success: true, data: notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET notes théoriques par apprenti
router.get("/theoretical/apprentice/:id", async (req, res) => {
  try {
    const notes = await Note.findByApprentice(req.params.id);
    res.json({ success: true, data: notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET notes théoriques par matière
router.get("/theoretical/subject/:id", async (req, res) => {
  try {
    const notes = await Note.findBySubject(req.params.id);
    res.json({ success: true, data: notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST créer une note théorique
router.post("/theoretical", async (req, res) => {
  try {
    const note = await Note.create(req.body);
    res.status(201).json({ success: true, data: note });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// PUT mettre à jour une note théorique
router.put("/theoretical/:id", async (req, res) => {
  try {
    const note = await Note.update(req.params.id, req.body);
    if (!note) {
      return res.status(404).json({ success: false, error: "Note non trouvée" });
    }
    res.json({ success: true, data: note });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// DELETE supprimer une note théorique
router.delete("/theoretical/:id", async (req, res) => {
  try {
    const success = await Note.delete(req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: "Note non trouvée" });
    }
    res.json({ success: true, message: "Note supprimée" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// === ROUTES POUR NOTES PRATIQUES ===

// GET toutes les notes pratiques
router.get("/practical", async (req, res) => {
  try {
    console.log('🔍 Route /practical appelée');
    const notes = await PracticalNote.findAll();
    
    console.log('✅ Notes pratiques récupérées:', notes.length);
    if (notes.length > 0) {
      console.log('📝 Première note pratique:', notes[0]);
    }
    
    res.json({ 
      success: true, 
      data: notes,
      count: notes.length 
    });
  } catch (error) {
    console.error('❌ Erreur route /practical:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// GET notes pratiques par apprenti
router.get("/practical/apprentice/:id", async (req, res) => {
  try {
    const notes = await PracticalNote.findByApprentice(req.params.id);
    res.json({ success: true, data: notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET notes pratiques par formation
router.get("/practical/formation/:id", async (req, res) => {
  try {
    const notes = await PracticalNote.findByFormation(req.params.id);
    res.json({ success: true, data: notes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST créer une note pratique
router.post("/practical", async (req, res) => {
  try {
    console.log('🔍 Requête création note pratique:', req.body);
    
    // CORRECTION: Vérifier que id_formation est présent
    if (!req.body.id_formation) {
      return res.status(400).json({
        success: false,
        error: "L'ID de formation est requis pour une note pratique"
      });
    }
    
    const note = await PracticalNote.create(req.body);
    
    console.log('✅ Note pratique créée:', note);
    
    res.status(201).json({ 
      success: true, 
      data: note,
      message: "Note pratique créée avec succès" 
    });
  } catch (error) {
    console.error('❌ Erreur création note pratique:', error);
    res.status(400).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// PUT mettre à jour une note pratique
router.put("/practical/:id", async (req, res) => {
  try {
    const note = await PracticalNote.update(req.params.id, req.body);
    if (!note) {
      return res.status(404).json({ success: false, error: "Note non trouvée" });
    }
    res.json({ success: true, data: note });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// DELETE supprimer une note pratique
router.delete("/practical/:id", async (req, res) => {
  try {
    const success = await PracticalNote.delete(req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: "Note non trouvée" });
    }
    res.json({ success: true, message: "Note pratique supprimée" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// === ROUTES AUXILIAIRES ===

// Route pour récupérer les données des formulaires - CORRIGÉE
router.get("/form-data", async (req, res) => {
  try {
    console.log('🔍 Début de form-data avec les bons statuts...');

    // Apprentis avec statuts corrigés
    const apprentisQuery = `
      SELECT 
        a.id_apprenti as id_apprentice,
        a.prenom as first_name, 
        a.nom as last_name, 
        a.email,
        i.id_formation as id_training,
        f.metier as training_metier,
        f.type_formation as training_type,
        i.id_inscription,
        r.id_reinscription,
        i.statut as statut_inscription,
        r.statut as statut_reinscription
      FROM Apprenti a
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti
      JOIN Formation f ON i.id_formation = f.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE i.statut = 'admis' 
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY a.nom, a.prenom
    `;

    console.log('👥 Exécution requête apprentis avec statuts: admis + validee');
    const apprentisResult = await db.query(apprentisQuery);
    console.log('✅ Apprentis trouvés:', apprentisResult.rows.length);
    
    if (apprentisResult.rows.length > 0) {
      console.log('📝 Détails des premiers apprentis:', apprentisResult.rows.slice(0, 3));
    }

    // Formations
    const formationsQuery = `
      SELECT 
        id_formation as id_training, 
        metier as training_metier, 
        type_formation as training_type,
        description as training_description
      FROM Formation 
      ORDER BY metier
    `;
    const formationsResult = await db.query(formationsQuery);
    console.log('📚 Formations trouvées:', formationsResult.rows.length);

    // Matières
    const matieresQuery = `
      SELECT 
        m.id_matiere as id_subject, 
        m.nom_matiere as subject_name, 
        m.coefficient, 
        m.id_formation as id_training,
        m.description as subject_description,
        f.metier as training_metier
      FROM Matiere m
      JOIN Formation f ON m.id_formation = f.id_formation
      ORDER BY f.metier, m.nom_matiere
    `;
    const matieresResult = await db.query(matieresQuery);
    console.log('📖 Matières trouvées:', matieresResult.rows.length);

    const data = {
      apprentices: apprentisResult.rows,
      trainings: formationsResult.rows,
      subjects: matieresResult.rows
    };

    console.log('🚀 Données finales envoyées:', {
      apprenticesCount: data.apprentices.length,
      trainingsCount: data.trainings.length,
      subjectsCount: data.subjects.length
    });

    res.json({ 
      success: true, 
      data
    });
  } catch (error) {
    console.error("❌ Error in form-data:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message
    });
  }
});

// POST créer plusieurs notes théoriques
router.post("/theoretical/multiple", async (req, res) => {
  try {
    const { notes } = req.body;

    if (!Array.isArray(notes)) {
      return res.status(400).json({
        success: false,
        error: "Le corps de la requête doit contenir un tableau de notes"
      });
    }

    const results = [];
    for (const noteData of notes) {
      try {
        const note = await Note.create(noteData);
        results.push({ success: true, data: note });
      } catch (error) {
        results.push({ success: false, error: error.message });
      }
    }

    res.json({
      success: true,
      data: results,
      message: `${results.filter(r => r.success).length} notes créées sur ${notes.length}`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Vérifier si une formation peut avoir des notes pratiques
router.get("/can-have-practical/:formationId", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT type_formation FROM Formation WHERE id_formation = $1",
      [req.params.formationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: "Formation non trouvée" });
    }

    const canHavePractical = result.rows[0].type_formation === "professionnel_dual";

    res.json({
      success: true,
      data: { canHavePractical, type_formation: result.rows[0].type_formation }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET apprentis par formation - CORRIGÉ AVEC BONS STATUTS
router.get("/formation/:id/apprentis", async (req, res) => {
  try {
    const formationId = req.params.id;

    const query = `
      SELECT 
        a.id_apprenti as id_apprentice,
        a.prenom as first_name,
        a.nom as last_name,
        a.email,
        a.telephone,
        f.metier as training_metier,
        f.type_formation as training_type,
        i.id_inscription,
        r.id_reinscription,
        i.statut as statut_inscription,
        r.statut as statut_reinscription
      FROM Apprenti a
      JOIN Inscription i ON a.id_apprenti = i.id_apprenti
      JOIN Formation f ON i.id_formation = f.id_formation
      LEFT JOIN Reinscription r ON i.id_inscription = r.id_inscription_originale 
        AND r.id_apprenti = a.id_apprenti 
        AND r.id_formation = f.id_formation
      WHERE i.id_formation = $1 
        AND i.statut = 'admis'
        AND (r.statut = 'validee' OR r.statut IS NULL)
      ORDER BY a.nom, a.prenom
    `;

    const result = await db.query(query, [formationId]);
    
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching apprentices by formation:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET moyenne d'un apprenti
router.get("/apprentice/:id/moyenne", async (req, res) => {
  try {
    const moyenne = await Note.calculateAverage(req.params.id);
    res.json({ success: true, data: moyenne });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET vérifier si une note existe déjà
router.get("/theoretical/check", async (req, res) => {
  try {
    const { id_apprenti, id_matiere } = req.query;
    
    if (!id_apprenti || !id_matiere) {
      return res.status(400).json({
        success: false,
        error: "id_apprenti et id_matiere sont requis"
      });
    }

    const query = `
      SELECT id_note 
      FROM Note 
      WHERE id_apprenti = $1 AND id_matiere = $2
    `;
    const result = await db.query(query, [id_apprenti, id_matiere]);
    
    res.json({ 
      success: true, 
      data: { exists: result.rows.length > 0 } 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET vérifier si une note pratique existe déjà
router.get("/practical/check", async (req, res) => {
  try {
    const { id_apprenti, id_formation } = req.query;
    
    if (!id_apprenti || !id_formation) {
      return res.status(400).json({
        success: false,
        error: "id_apprenti et id_formation sont requis"
      });
    }

    const query = `
      SELECT np.* 
      FROM NotePratique np
      WHERE np.id_apprenti = $1 AND np.id_formation = $2
    `;
    
    const result = await db.query(query, [id_apprenti, id_formation]);
    
    res.json({ 
      success: true, 
      data: { 
        exists: result.rows.length > 0,
        note: result.rows.length > 0 ? result.rows[0] : null
      } 
    });
  } catch (error) {
    console.error("Error checking practical note:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;