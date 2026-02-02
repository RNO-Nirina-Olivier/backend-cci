const express = require("express");
const router = express.Router();
const Formation = require("../models/Formation");

// GET toutes les formations
router.get("/", async (req, res) => {
  try {
    console.log("📋 Récupération de toutes les formations");
    const formations = await Formation.findAll();
    console.log(`${formations.length} formations trouvées`);
    res.json(formations);
  } catch (error) {
    console.error(" Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET une formation par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(` Recherche formation ID: ${id}`);

    const formation = await Formation.findById(id);
    if (!formation) {
      return res.status(404).json({ error: "Formation non trouvée" });
    }

    res.json(formation);
  } catch (error) {
    console.error(" Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST créer une formation
router.post("/", async (req, res) => {
  try {
    console.log(" Création nouvelle formation:", req.body);

    const requiredFields = [
      "id_formation",
      "metier",
      "type_formation",
      "date_debut",
      "date_fin",
      "lieu_theorique",
    ];
    const missingFields = requiredFields.filter((field) => !req.body[field]);

    if (missingFields.length > 0) {
      return res.status(400).json({
        error: `Champs manquants: ${missingFields.join(", ")}`,
      });
    }

    const dateDebut = new Date(req.body.date_debut);
    const dateFin = new Date(req.body.date_fin);

    if (dateDebut >= dateFin) {
      return res.status(400).json({
        error: "La date de fin doit être postérieure à la date de début",
      });
    }

    const nouvelleFormation = await Formation.create(req.body);
    console.log(
      "✅ Formation créée avec succès:",
      nouvelleFormation.id_formation
    );
    res.status(201).json(nouvelleFormation);
  } catch (error) {
    console.error("❌ Erreur:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// PUT modifier une formation
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`✏️ Modification formation ID: ${id}`, req.body);

    if (req.body.date_debut && req.body.date_fin) {
      const dateDebut = new Date(req.body.date_debut);
      const dateFin = new Date(req.body.date_fin);

      if (dateDebut >= dateFin) {
        return res.status(400).json({
          error: "La date de fin doit être postérieure à la date de début",
        });
      }
    }

    const formation = await Formation.update(id, req.body);
    if (!formation) {
      return res.status(404).json({ error: "Formation non trouvée" });
    }

    console.log(" Formation modifiée avec succès");
    res.json(formation);
  } catch (error) {
    console.error(" Erreur:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// DELETE supprimer une formation
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(` Suppression formation ID: ${id}`);

    const formation = await Formation.delete(id);
    if (!formation) {
      return res.status(404).json({ error: "Formation non trouvée" });
    }

    console.log("Formation supprimée avec succès");
    res.json({ message: "Formation supprimée avec succès", formation });
  } catch (error) {
    console.error(" Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET recherche formations
router.get("/search", async (req, res) => {
  try {
    const { search, type, metier } = req.query;
    console.log(` Recherche formations:`, { search, type, metier });

    const formations = await Formation.search(search, type, metier);
    console.log(` ${formations.length} formations trouvées`);
    res.json(formations);
  } catch (error) {
    console.error(" Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET vérifier ID
router.get("/check/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Vérification ID: ${id}`);

    const exists = await Formation.checkIdExists(id);
    res.json({ exists });
  } catch (error) {
    console.error("❌ Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET statistiques
router.get("/stats/general", async (req, res) => {
  try {
    console.log("📊 Récupération des statistiques des formations");

    const stats = await Formation.getStats();
    res.json(stats);
  } catch (error) {
    console.error("❌ Erreur:", error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
