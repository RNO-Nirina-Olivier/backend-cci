const express = require("express");
const router = express.Router();
const Reinscription = require("../models/Reinscription");

console.log("✅ Route /api/reinscriptions chargée avec succès");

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

// ==================== ROUTES PRINCIPALES ====================

// GET toutes les réinscriptions
router.get("/", async (req, res) => {
  try {
    console.log("📥 GET /api/reinscriptions appelé");
    const reinscriptions = await Reinscription.findAll();
    res.json(reinscriptions);
  } catch (error) {
    console.error("❌ Erreur GET /reinscriptions:", error);
    res.status(500).json({
      error: "Erreur lors de la récupération des réinscriptions",
      details: error.message,
    });
  }
});

// GET réinscription par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 GET /api/reinscriptions/${id} appelé`);

    const reinscription = await Reinscription.findById(id);

    if (!reinscription) {
      return res.status(404).json({
        error: "Réinscription non trouvée",
        id: id,
      });
    }

    res.json(reinscription);
  } catch (error) {
    console.error(`❌ Erreur GET /reinscriptions/${req.params.id}:`, error);
    res.status(500).json({
      error: "Erreur lors de la récupération de la réinscription",
      details: error.message,
    });
  }
});

// POST nouvelle réinscription
router.post("/", async (req, res) => {
  try {
    const { id_apprenti, id_formation, id_inscription_originale } = req.body;

    console.log("📥 POST /reinscriptions - Données reçues:", req.body);

    // Validation des données requises
    if (!id_apprenti || !id_formation || !id_inscription_originale) {
      return res.status(400).json({
        error: "Champs obligatoires manquants",
        required: ["id_apprenti", "id_formation", "id_inscription_originale"],
        received: req.body,
      });
    }

    // Vérifier si la réinscription est possible
    const canReinscrire = await Reinscription.canReinscrire(
      id_apprenti,
      id_formation,
      id_inscription_originale
    );

    if (!canReinscrire) {
      return res.status(409).json({
        error: "Réinscription impossible",
        details:
          "Soit l'apprenti est déjà réinscrit à cette formation, soit l'inscription originale n'est pas valide",
        id_apprenti: id_apprenti,
        id_formation: id_formation,
        id_inscription_originale: id_inscription_originale,
      });
    }

    const nouvelleReinscription = await Reinscription.create({
      id_apprenti,
      id_formation,
      id_inscription_originale,
      statut: "en_attente",
    });

    console.log(
      "✅ Réinscription créée avec succès:",
      nouvelleReinscription.id_reinscription
    );
    res.status(201).json(nouvelleReinscription);
  } catch (error) {
    console.error("❌ Erreur POST /reinscriptions:", error);
    res.status(500).json({
      error: "Erreur lors de la création de la réinscription",
      details: error.message,
    });
  }
});

// PUT valider une réinscription
router.put("/:id/valider", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 PUT /reinscriptions/${id}/valider appelé`);

    const reinscriptionValidee = await Reinscription.valider(id);

    if (!reinscriptionValidee) {
      return res.status(404).json({
        error: "Réinscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Réinscription ${id} validée`);
    res.json(reinscriptionValidee);
  } catch (error) {
    console.error(
      `❌ Erreur PUT /reinscriptions/${req.params.id}/valider:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors de la validation de la réinscription",
      details: error.message,
    });
  }
});

// PUT refuser une réinscription
router.put("/:id/refuser", async (req, res) => {
  try {
    const { id } = req.params;
    const { motif } = req.body;

    console.log(`📥 PUT /reinscriptions/${id}/refuser appelé`, { motif });

    // Pour refuser, on utilise le champ statut seulement
    const reinscriptionRefusee = await Reinscription.refuser(id);

    if (!reinscriptionRefusee) {
      return res.status(404).json({
        error: "Réinscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Réinscription ${id} refusée`);
    res.json(reinscriptionRefusee);
  } catch (error) {
    console.error(
      `❌ Erreur PUT /reinscriptions/${req.params.id}/refuser:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors du refus de la réinscription",
      details: error.message,
    });
  }
});

// PUT annuler une réinscription
router.put("/:id/annuler", async (req, res) => {
  try {
    const { id } = req.params;

    console.log(`📥 PUT /reinscriptions/${id}/annuler appelé`);

    const reinscriptionAnnulee = await Reinscription.annuler(id);

    if (!reinscriptionAnnulee) {
      return res.status(404).json({
        error: "Réinscription non trouvée",
        id: id,
      });
    }

    console.log(`✅ Réinscription ${id} annulée`);
    res.json(reinscriptionAnnulee);
  } catch (error) {
    console.error(
      `❌ Erreur PUT /reinscriptions/${req.params.id}/annuler:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors de l'annulation de la réinscription",
      details: error.message,
    });
  }
});

// DELETE réinscription
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 DELETE /reinscriptions/${id} appelé`);

    const reinscriptionExistant = await Reinscription.findById(id);
    if (!reinscriptionExistant) {
      return res.status(404).json({
        error: "Réinscription non trouvée",
        id: id,
      });
    }

    const deleted = await Reinscription.delete(id);
    if (!deleted) {
      return res.status(404).json({
        error: "Réinscription non trouvée pour suppression",
        id: id,
      });
    }

    console.log(`✅ Réinscription ${id} supprimée`);
    res.status(204).send();
  } catch (error) {
    console.error(`❌ Erreur DELETE /reinscriptions/${req.params.id}:`, error);
    res.status(500).json({
      error: "Erreur lors de la suppression de la réinscription",
      details: error.message,
    });
  }
});

// ==================== ROUTES SPÉCIALISÉES ====================

// RÉCUPÉRER LES INSCRIPTIONS D'UN APPRENTI
router.get("/apprenti/:id_apprenti/inscriptions", async (req, res) => {
  try {
    const { id_apprenti } = req.params;
    console.log(
      `📥 GET /reinscriptions/apprenti/${id_apprenti}/inscriptions appelé`
    );

    const inscriptions = await Reinscription.getInscriptionsOriginales(
      id_apprenti
    );

    console.log(
      `✅ ${inscriptions.length} inscriptions trouvées pour l'apprenti ${id_apprenti}`
    );
    res.json(inscriptions);
  } catch (error) {
    console.error("❌ Erreur récupération inscriptions originales:", error);
    res.status(500).json({
      error: "Erreur lors de la récupération des inscriptions originales",
      details: error.message,
    });
  }
});

// RECHERCHE de réinscriptions
router.get("/search", async (req, res) => {
  try {
    const { q } = req.query;
    console.log(`🔍 GET /reinscriptions/search?q=${q} appelé`);

    if (!q || q.trim() === "") {
      return res.status(400).json({
        error: "Le terme de recherche est requis",
        example: "/api/reinscriptions/search?q=Jean",
      });
    }

    const resultats = await Reinscription.search(q.trim());
    res.json(resultats);
  } catch (error) {
    console.error("❌ Erreur GET /reinscriptions/search:", error);
    res.status(500).json({
      error: "Erreur lors de la recherche",
      details: error.message,
    });
  }
});

// STATISTIQUES des réinscriptions
router.get("/stats/overview", async (req, res) => {
  try {
    console.log("📊 GET /reinscriptions/stats/overview appelé");
    const stats = await Reinscription.getStats();
    res.json(stats);
  } catch (error) {
    console.error("❌ Erreur GET /reinscriptions/stats:", error);
    res.status(500).json({
      error: "Erreur lors de la récupération des statistiques",
      details: error.message,
    });
  }
});

// RÉINSCRIPTIONS par statut
router.get("/statut/:statut", async (req, res) => {
  try {
    const { statut } = req.params;
    console.log(`📥 GET /reinscriptions/statut/${statut} appelé`);

    const statutsValides = ["en_attente", "validee", "refusee", "annulee"];
    if (!statutsValides.includes(statut)) {
      return res.status(400).json({
        error: "Statut invalide",
        statuts_valides: statutsValides,
      });
    }

    const reinscriptions = await Reinscription.findByStatut(statut);
    res.json(reinscriptions);
  } catch (error) {
    console.error(
      `❌ Erreur GET /reinscriptions/statut/${req.params.statut}:`,
      error
    );
    res.status(500).json({
      error: "Erreur lors de la récupération des réinscriptions",
      details: error.message,
    });
  }
});

// VÉRIFICATION réinscription possible
router.get("/check-eligibility", async (req, res) => {
  try {
    const { id_apprenti, id_formation, id_inscription_originale } = req.query;
    console.log(`🔍 GET /reinscriptions/check-eligibility appelé:`, {
      id_apprenti,
      id_formation,
      id_inscription_originale,
    });

    if (!id_apprenti || !id_formation || !id_inscription_originale) {
      return res.status(400).json({
        error: "Paramètres manquants",
        required: ["id_apprenti", "id_formation", "id_inscription_originale"],
        received: { id_apprenti, id_formation, id_inscription_originale },
      });
    }

    const canReinscrire = await Reinscription.canReinscrire(
      id_apprenti,
      id_formation,
      id_inscription_originale
    );

    console.log(`✅ Résultat éligibilité: ${canReinscrire}`);
    res.json({ canReinscrire });
  } catch (error) {
    console.error("❌ Erreur GET /reinscriptions/check-eligibility:", error);
    res.status(500).json({
      error: "Erreur lors de la vérification d'éligibilité",
      details: error.message,
    });
  }
});

// ==================== ROUTES TEST ET SANTÉ ====================

// Route de santé
router.get("/health", (req, res) => {
  console.log("❤️ GET /reinscriptions/health appelé");
  res.json({
    status: "OK",
    message: "Service réinscription opérationnel",
    timestamp: new Date().toISOString(),
  });
});

// Route test de connexion
router.get("/test/connection", async (req, res) => {
  try {
    const isConnected = await Reinscription.testConnection();
    res.json({
      message: "Route réinscriptions fonctionnelle!",
      table_accessible: isConnected,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      error: "Erreur connexion table",
      details: error.message,
    });
  }
});

// Route test complète
router.get("/test/complet", async (req, res) => {
  try {
    console.log("🧪 GET /reinscriptions/test/complet appelé");

    // Test connexion table
    const connexion = await Reinscription.testConnection();

    // Test récupération données
    const reinscriptions = await Reinscription.findAll();
    const stats = await Reinscription.getStats();

    res.json({
      test: "COMPLET",
      timestamp: new Date().toISOString(),
      connexion_table: connexion,
      nombre_reinscriptions: reinscriptions.length,
      statistiques: stats,
      statuts_valides: ["en_attente", "validee", "refusee", "annulee"],
      message: "Test complet réinscriptions réussi",
    });
  } catch (error) {
    console.error("❌ Erreur test complet:", error);
    res.status(500).json({
      test: "ECHEC",
      error: error.message,
      details: "Le service réinscription rencontre des problèmes",
    });
  }
});

module.exports = router;
