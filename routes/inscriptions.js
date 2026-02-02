const express = require("express");
const router = express.Router();
const Inscription = require("../models/Inscription");

console.log("✅ Route /api/inscriptions chargée avec succès");

// Middleware CORS
router.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "http://localhost:4200");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Accept"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  next();
});

// ✅ GET - Récupérer toutes les inscriptions
router.get("/", async (req, res) => {
  try {
    console.log("📥 GET /api/inscriptions appelé");

    const inscriptions = await Inscription.findAll();

    res.json({
      success: true,
      count: inscriptions.length,
      data: inscriptions,
    });
  } catch (error) {
    console.error("❌ Erreur GET /inscriptions:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des inscriptions",
      details: error.message,
    });
  }
});

// ✅ GET - Récupérer une inscription par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 GET /api/inscriptions/${id} appelé`);

    const inscription = await Inscription.findById(id);

    if (!inscription) {
      return res.status(404).json({
        success: false,
        error: "Inscription non trouvée",
        id: id,
      });
    }

    res.json({
      success: true,
      data: inscription,
    });
  } catch (error) {
    console.error(`❌ Erreur GET /inscriptions/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération de l'inscription",
      details: error.message,
    });
  }
});

// ✅ GET - Récupérer les inscriptions d'un apprenti
router.get("/apprenti/:id_apprenti", async (req, res) => {
  try {
    const { id_apprenti } = req.params;
    console.log(`📥 GET /api/inscriptions/apprenti/${id_apprenti} appelé`);

    const inscriptions = await Inscription.findByApprenti(id_apprenti);

    res.json({
      success: true,
      count: inscriptions.length,
      data: inscriptions,
    });
  } catch (error) {
    console.error(
      `❌ Erreur GET /inscriptions/apprenti/${req.params.id_apprenti}:`,
      error
    );
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des inscriptions de l'apprenti",
      details: error.message,
    });
  }
});

// ✅ GET - Récupérer les inscriptions d'une formation
router.get("/formation/:id_formation", async (req, res) => {
  try {
    const { id_formation } = req.params;
    console.log(`📥 GET /api/inscriptions/formation/${id_formation} appelé`);

    const inscriptions = await Inscription.findByFormation(id_formation);

    res.json({
      success: true,
      count: inscriptions.length,
      data: inscriptions,
    });
  } catch (error) {
    console.error(
      `❌ Erreur GET /inscriptions/formation/${req.params.id_formation}:`,
      error
    );
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des inscriptions de la formation",
      details: error.message,
    });
  }
});

// ✅ POST - Créer une nouvelle inscription
router.post("/", async (req, res) => {
  try {
    const { id_apprenti, id_formation, date_inscription, statut } = req.body;

    console.log("📥 POST /inscriptions - Données reçues:", req.body);

    // Validation des données requises
    if (!id_apprenti || !id_formation) {
      return res.status(400).json({
        success: false,
        error: "Champs obligatoires manquants",
        required: ["id_apprenti", "id_formation"],
        received: req.body,
      });
    }

    // Vérifier si l'inscription existe déjà
    const inscriptionExistante = await Inscription.checkExistingInscription(
      id_apprenti,
      id_formation
    );

    if (inscriptionExistante) {
      return res.status(409).json({
        success: false,
        error: "L'apprenti est déjà inscrit à cette formation",
        id_apprenti: id_apprenti,
        id_formation: id_formation,
      });
    }

    const nouvelleInscription = await Inscription.create({
      id_apprenti,
      id_formation,
      date_inscription,
      statut,
    });

    console.log(
      "✅ Inscription créée avec succès:",
      nouvelleInscription.id_inscription
    );

    res.status(201).json({
      success: true,
      message: "Inscription créée avec succès",
      data: nouvelleInscription,
    });
  } catch (error) {
    console.error("❌ Erreur POST /inscriptions:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la création de l'inscription",
      details: error.message,
    });
  }
});

// ✅ PUT - Mettre à jour le statut d'une inscription
router.put("/:id/statut", async (req, res) => {
  try {
    const { id } = req.params;
    const { statut } = req.body;

    console.log(`📥 PUT /inscriptions/${id}/statut appelé`, { statut });

    if (!statut) {
      return res.status(400).json({
        success: false,
        error: "Le statut est requis",
      });
    }

    const inscriptionModifiee = await Inscription.updateStatut(id, statut);

    if (!inscriptionModifiee) {
      return res.status(404).json({
        success: false,
        error: "Inscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Statut de l'inscription ${id} mis à jour: ${statut}`);

    res.json({
      success: true,
      message: "Statut mis à jour avec succès",
      data: inscriptionModifiee,
    });
  } catch (error) {
    console.error(
      `❌ Erreur PUT /inscriptions/${req.params.id}/statut:`,
      error
    );
    res.status(500).json({
      success: false,
      error: "Erreur lors de la mise à jour du statut",
      details: error.message,
    });
  }
});

// ✅ PUT - Mettre à jour une inscription complète
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    console.log(`📥 PUT /inscriptions/${id} appelé`, updates);

    const inscriptionModifiee = await Inscription.update(id, updates);

    if (!inscriptionModifiee) {
      return res.status(404).json({
        success: false,
        error: "Inscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Inscription ${id} mise à jour`);

    res.json({
      success: true,
      message: "Inscription mise à jour avec succès",
      data: inscriptionModifiee,
    });
  } catch (error) {
    console.error(`❌ Erreur PUT /inscriptions/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la mise à jour de l'inscription",
      details: error.message,
    });
  }
});

// ✅ DELETE - Supprimer une inscription
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 DELETE /inscriptions/${id} appelé`);

    const deleted = await Inscription.delete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: "Inscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Inscription ${id} supprimée`);

    res.status(200).json({
      success: true,
      message: "Inscription supprimée avec succès",
    });
  } catch (error) {
    console.error(`❌ Erreur DELETE /inscriptions/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la suppression de l'inscription",
      details: error.message,
    });
  }
});

// ✅ GET - Rechercher des inscriptions
router.get("/search", async (req, res) => {
  try {
    const { q } = req.query;
    console.log(`🔍 GET /inscriptions/search?q=${q} appelé`);

    if (!q || q.trim() === "") {
      return res.status(400).json({
        success: false,
        error: "Le terme de recherche est requis",
        example: "/api/inscriptions/search?q=Jean",
      });
    }

    const resultats = await Inscription.search(q.trim());

    res.json({
      success: true,
      count: resultats.length,
      data: resultats,
    });
  } catch (error) {
    console.error("❌ Erreur GET /inscriptions/search:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la recherche",
      details: error.message,
    });
  }
});

// ✅ GET - Statistiques des inscriptions
router.get("/stats/overview", async (req, res) => {
  try {
    console.log("📊 GET /inscriptions/stats/overview appelé");

    const stats = await Inscription.getStats();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("❌ Erreur GET /inscriptions/stats:", error);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la récupération des statistiques",
      details: error.message,
    });
  }
});

// ✅ GET - Vérifier la santé de l'API
router.get("/health", (req, res) => {
  console.log("❤️ GET /inscriptions/health appelé");

  res.json({
    success: true,
    status: "OK",
    message: "Service inscription opérationnel",
    timestamp: new Date().toISOString(),
  });
});

// ✅ GET - Test de connexion à la base de données
router.get("/test/connection", async (req, res) => {
  try {
    const isConnected = await Inscription.testConnection();

    res.json({
      success: true,
      message: "Route inscriptions fonctionnelle!",
      database_connected: isConnected,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Erreur connexion base de données",
      details: error.message,
    });
  }
});

module.exports = router;
