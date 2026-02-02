const express = require("express");
const Presence = require("../models/Presence");

const router = express.Router();

// Middleware de gestion d'erreurs
const handleErrors = (res, error, defaultMessage = "Erreur serveur") => {
  console.error(`❌ ${defaultMessage}:`, error);

  if (error.message.includes("non trouv")) {
    return res.status(404).json({
      success: false,
      error: error.message,
    });
  }

  if (error.message.includes("déjà enregistré") || error.code === "23505") {
    return res.status(409).json({
      success: false,
      error: error.message,
    });
  }

  if (error.message.includes("Données manquantes")) {
    return res.status(400).json({
      success: false,
      error: error.message,
    });
  }

  if (error.message.includes("n'est pas inscrit")) {
    return res.status(400).json({
      success: false,
      error: error.message,
    });
  }

  res.status(500).json({
    success: false,
    error: defaultMessage,
    details: process.env.NODE_ENV === "development" ? error.message : undefined,
  });
};

// GET /api/presences - Obtenir toutes les présences
router.get("/", async (req, res) => {
  try {
    console.log("📋 Route GET /api/presences appelée");
    const presences = await Presence.getAllPresences();

    res.json({
      success: true,
      data: presences,
      count: presences.length,
      message: "Présences récupérées avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des présences");
  }
});

// GET /api/presences/apprentis - Obtenir tous les apprentis
router.get("/apprentis", async (req, res) => {
  try {
    console.log("👥 Route GET /api/presences/apprentis appelée");
    const apprentis = await Presence.getApprentisForCours();

    res.json({
      success: true,
      data: apprentis,
      message: "Apprentis récupérés avec succès",
      count: apprentis.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des apprentis");
  }
});

// GET /api/presences/apprentis/:id_formation - Obtenir les apprentis par formation
router.get("/apprentis/:id_formation", async (req, res) => {
  try {
    const { id_formation } = req.params;
    console.log(`👥 Route GET /api/presences/apprentis/${id_formation} appelée`);

    const apprentis = await Presence.getApprentisForFormation(id_formation);

    res.json({
      success: true,
      data: apprentis,
      message: `Apprentis de la formation récupérés avec succès`,
      count: apprentis.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des apprentis");
  }
});

// GET /api/presences/cours/:date_cours/:matiere/:id_formation - Présences pour un cours spécifique
router.get("/cours/:date_cours/:matiere/:id_formation", async (req, res) => {
  try {
    const { date_cours, matiere, id_formation } = req.params;
    console.log(`📚 Route GET /api/presences/cours/${date_cours}/${matiere}/${id_formation} appelée`);

    const presences = await Presence.getPresencesForCours(date_cours, matiere, id_formation);

    res.json({
      success: true,
      data: presences,
      message: presences.length > 0 
        ? "Présences récupérées avec succès" 
        : "Aucune présence trouvée pour ce cours",
      count: presences.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des présences");
  }
});

// GET /api/presences/matieres - Obtenir toutes les matières
router.get("/matieres", async (req, res) => {
  try {
    console.log("📚 Route GET /api/presences/matieres appelée");
    const matieres = await Presence.getMatieres();

    res.json({
      success: true,
      data: matieres,
      message: "Matières récupérées avec succès",
      count: matieres.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des matières");
  }
});

// GET /api/presences/matieres/:id_formation - Obtenir les matières par formation
router.get("/matieres/:id_formation", async (req, res) => {
  try {
    const { id_formation } = req.params;
    console.log(`📚 Route GET /api/presences/matieres/${id_formation} appelée`);
    
    const matieres = await Presence.getMatieresByFormation(id_formation);

    res.json({
      success: true,
      data: matieres,
      message: `Matières de la formation récupérées avec succès`,
      count: matieres.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des matières");
  }
});

// GET /api/presences/formations - Obtenir les formations disponibles
router.get("/formations", async (req, res) => {
  try {
    console.log("🎓 Route GET /api/presences/formations appelée");
    const formations = await Presence.getFormations();

    res.json({
      success: true,
      data: formations,
      message: "Formations récupérées avec succès",
      count: formations.length,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des formations");
  }
});

// POST /api/presences/bulk - Saisie multiple des présences
router.post("/bulk", async (req, res) => {
  try {
    console.log("📝 Route POST /api/presences/bulk appelée");
    const { presences } = req.body;

    if (!presences || !Array.isArray(presences)) {
      return res.status(400).json({
        success: false,
        error: "Le format des données est invalide. 'presences' doit être un tableau",
      });
    }

    if (presences.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Aucune donnée de présence à enregistrer",
      });
    }

    console.log(`💾 Tentative d'enregistrement de ${presences.length} présences`);

    const result = await Presence.bulkUpsertPresences(presences);

    res.status(201).json({
      success: true,
      data: result,
      message: `${result.length} présence(s) enregistrée(s) avec succès`,
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la saisie multiple des présences");
  }
});

// POST /api/presences - Créer une présence
router.post("/", async (req, res) => {
  try {
    console.log("📝 Route POST /api/presences appelée");
    const presenceData = req.body;

    // Validation des données requises
    const requiredFields = ['id_apprenti', 'date_cours', 'heure_debut', 'heure_fin', 'matiere', 'statut', 'id_formation'];
    const missingFields = requiredFields.filter(field => !presenceData[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Données manquantes: ${missingFields.join(', ')} sont obligatoires`
      });
    }

    const presence = await Presence.createPresence(presenceData);

    res.status(201).json({
      success: true,
      data: presence,
      message: "Présence créée avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la création de la présence");
  }
});

// GET /api/presences/:id - Obtenir une présence par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📋 Route GET /api/presences/${id} appelée`);

    const presence = await Presence.getPresenceById(id);

    res.json({
      success: true,
      data: presence,
      message: "Présence récupérée avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération de la présence");
  }
});

// PUT /api/presences/:id - Modifier une présence
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📝 Route PUT /api/presences/${id} appelée`);

    const presenceData = req.body;

    // Validation des données requises
    const requiredFields = ['id_apprenti', 'date_cours', 'heure_debut', 'heure_fin', 'matiere', 'statut', 'id_formation'];
    const missingFields = requiredFields.filter(field => !presenceData[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Données manquantes: ${missingFields.join(', ')} sont obligatoires`
      });
    }

    const presence = await Presence.updatePresence(id, presenceData);

    res.json({
      success: true,
      data: presence,
      message: "Présence modifiée avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la modification de la présence");
  }
});

// DELETE /api/presences/:id - Supprimer une présence
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🗑️ Route DELETE /api/presences/${id} appelée`);

    const presence = await Presence.deletePresence(id);

    res.json({
      success: true,
      data: presence,
      message: "Présence supprimée avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la suppression de la présence");
  }
});

// GET /api/presences/stats/statistiques - Statistiques des présences
router.get("/stats/statistiques", async (req, res) => {
  try {
    console.log("📊 Route GET /api/presences/stats/statistiques appelée");
    const stats = await Presence.getPresenceStats();

    res.json({
      success: true,
      data: stats,
      message: "Statistiques récupérées avec succès",
    });
  } catch (error) {
    handleErrors(res, error, "Erreur lors de la récupération des statistiques");
  }
});

// Health check pour les présences
router.get("/health/check", async (req, res) => {
  try {
    const testQuery = await Presence.getApprentisForCours();
    
    res.json({
      success: true,
      message: "Service des présences opérationnel",
      timestamp: new Date().toISOString(),
      database: "Connecté",
      count_apprentis: testQuery.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Problème avec le service des présences",
      error: error.message
    });
  }
});

module.exports = router;